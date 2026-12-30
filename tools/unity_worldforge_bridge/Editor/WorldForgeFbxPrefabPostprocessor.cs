using System;
using System.Diagnostics;
using System.IO;
using UnityEditor;
using UnityEngine;
using Debug = UnityEngine.Debug;

namespace SoftwareGpu.WorldForge
{
    [Serializable]
    internal sealed class WorldForgeAnalysisJson
    {
        public string schema;
        public string asset;
        public bool analyticalOnly;
        public string sourceSha256;
        public bool ringDetected;
        public bool mirrorSymmetric;
        public int layerCount;
        public bool[] layerRingFlags;
        public string remapStrategy;
        public WorldForgeAnalysis.TileInfo[] tiles;
    }

    /// <summary>
    /// Optional FBX bridge. It is inactive until an enabled settings asset exists.
    /// The Python analyzer contract is: --fbx <absolute path> --output <absolute path>.
    /// </summary>
    public sealed class WorldForgeFbxPrefabPostprocessor : AssetPostprocessor
    {
        private const string JsonSuffix = ".worldforge.json";
        private const string ExpectedSchema = "worldforge.fbx-analysis.v1";

        private static void OnPostprocessAllAssets(
            string[] importedAssets,
            string[] deletedAssets,
            string[] movedAssets,
            string[] movedFromAssetPaths)
        {
            var settings = FindSettings();
            if (settings == null || !settings.enabled)
                return;

            foreach (var assetPath in importedAssets)
            {
                if (assetPath.EndsWith(".fbx", StringComparison.OrdinalIgnoreCase))
                {
                    var capturedPath = assetPath;
                    EditorApplication.delayCall += () =>
                        ProcessImportedFbx(capturedPath, settings);
                }
            }
        }

        private static WorldForgeImportSettings FindSettings()
        {
            var guids = AssetDatabase.FindAssets("t:WorldForgeImportSettings");
            foreach (var guid in guids)
            {
                var path = AssetDatabase.GUIDToAssetPath(guid);
                var settings = AssetDatabase.LoadAssetAtPath<WorldForgeImportSettings>(path);
                if (settings != null && settings.enabled)
                    return settings;
            }
            return null;
        }

        private static void ProcessImportedFbx(
            string assetPath,
            WorldForgeImportSettings settings)
        {
            try
            {
                var jsonPath = Path.ChangeExtension(assetPath, JsonSuffix.TrimStart('.'));
                if (settings.runPythonAnalyzer)
                    RunPythonAnalyzer(assetPath, jsonPath, settings);

                if (!File.Exists(ToAbsoluteProjectPath(jsonPath)))
                {
                    Debug.Log($"WorldForge bridge skipped {assetPath}: no JSON sidecar.");
                    return;
                }

                var analysis = ReadAndValidate(jsonPath, assetPath);
                GeneratePrefab(assetPath, analysis, settings);
            }
            catch (Exception exception)
            {
                var message = $"WorldForge FBX bridge failed for {assetPath}: {exception.Message}";
                if (settings.failClosed)
                    Debug.LogError(message);
                else
                    Debug.LogWarning(message);
            }
        }

        private static void RunPythonAnalyzer(
            string assetPath,
            string jsonPath,
            WorldForgeImportSettings settings)
        {
            if (string.IsNullOrWhiteSpace(settings.pythonExecutable))
                throw new InvalidOperationException("Python executable is empty.");
            if (string.IsNullOrWhiteSpace(settings.analyzerScript))
                throw new InvalidOperationException("Analyzer script is empty.");

            var scriptPath = ToAbsoluteProjectPath(settings.analyzerScript);
            if (!File.Exists(scriptPath))
                throw new FileNotFoundException("Analyzer script not found.", scriptPath);

            var startInfo = new ProcessStartInfo
            {
                FileName = settings.pythonExecutable,
                Arguments = string.Join(" ", new[]
                {
                    Quote(scriptPath),
                    "--fbx", Quote(ToAbsoluteProjectPath(assetPath)),
                    "--output", Quote(ToAbsoluteProjectPath(jsonPath)),
                }),
                WorkingDirectory = Directory.GetParent(Application.dataPath).FullName,
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
            };

            using (var process = Process.Start(startInfo))
            {
                if (process == null)
                    throw new InvalidOperationException("Could not start Python analyzer.");
                if (!process.WaitForExit(Mathf.Max(1, settings.analyzerTimeoutSeconds) * 1000))
                {
                    try { process.Kill(); } catch (InvalidOperationException) { }
                    throw new TimeoutException("Python analyzer timed out.");
                }

                var stdout = process.StandardOutput.ReadToEnd();
                var stderr = process.StandardError.ReadToEnd();
                if (process.ExitCode != 0)
                    throw new InvalidOperationException(
                        $"Analyzer exit code {process.ExitCode}: {stderr}\n{stdout}");
            }
        }

        private static WorldForgeAnalysisJson ReadAndValidate(
            string jsonPath,
            string assetPath)
        {
            var absolutePath = ToAbsoluteProjectPath(jsonPath);
            var json = File.ReadAllText(absolutePath);
            var analysis = JsonUtility.FromJson<WorldForgeAnalysisJson>(json);
            if (analysis == null || analysis.schema != ExpectedSchema)
                throw new InvalidDataException("Invalid WorldForge analysis schema.");
            // The separately invoked snapshot adapter deliberately emits analysis-only
            // reports. Never use those as legacy prefab-generation sidecars, even
            // though the schema identifier is shared. Old sidecars omit both fields.
            if (analysis.analyticalOnly || !string.IsNullOrEmpty(analysis.sourceSha256))
                throw new InvalidDataException("A mesh snapshot analysis cannot generate a legacy prefab.");
            if (analysis.layerCount < 0)
                throw new InvalidDataException("Negative layer count.");
            if (analysis.layerRingFlags == null ||
                analysis.layerRingFlags.Length != analysis.layerCount)
                throw new InvalidDataException("Layer flags do not match layer count.");
            if (!string.IsNullOrEmpty(analysis.asset) &&
                !Path.GetFileName(analysis.asset).Equals(
                    Path.GetFileName(assetPath), StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("Analysis asset does not match FBX.");
            return analysis;
        }

        private static void GeneratePrefab(
            string assetPath,
            WorldForgeAnalysisJson analysis,
            WorldForgeImportSettings settings)
        {
            var model = AssetDatabase.LoadAssetAtPath<GameObject>(assetPath);
            if (model == null)
                throw new InvalidDataException("Imported FBX model is unavailable.");

            var instance = UnityEngine.Object.Instantiate(model);
            instance.name = model.name;
            try
            {
                var component = instance.GetComponent<WorldForgeAnalysis>() ??
                    instance.AddComponent<WorldForgeAnalysis>();
                component.schema = analysis.schema;
                component.sourceAsset = assetPath;
                component.ringDetected = analysis.ringDetected;
                component.mirrorSymmetric = analysis.mirrorSymmetric;
                component.layerCount = analysis.layerCount;
                component.layerRingFlags = analysis.layerRingFlags;
                component.remapStrategy = analysis.remapStrategy;
                component.tiles = analysis.tiles;

                var prefabFolder = settings.prefabOutputFolder.TrimEnd('/', '\\');
                EnsureAssetFolder(prefabFolder);
                var prefabPath = $"{prefabFolder}/{model.name}.prefab";
                PrefabUtility.SaveAsPrefabAsset(instance, prefabPath);
                Debug.Log($"WorldForge prefab generated: {prefabPath}");
            }
            finally
            {
                UnityEngine.Object.DestroyImmediate(instance);
            }
        }

        private static void EnsureAssetFolder(string assetFolder)
        {
            var parts = assetFolder.Split('/');
            var current = parts[0];
            for (var index = 1; index < parts.Length; index++)
            {
                var next = $"{current}/{parts[index]}";
                if (!AssetDatabase.IsValidFolder(next))
                    AssetDatabase.CreateFolder(current, parts[index]);
                current = next;
            }
        }

        private static string ToAbsoluteProjectPath(string projectPath)
        {
            var projectRoot = Directory.GetParent(Application.dataPath).FullName;
            return Path.GetFullPath(Path.Combine(projectRoot, projectPath));
        }

        private static string Quote(string value)
        {
            return "\"" + value.Replace("\\", "\\\\").Replace("\"", "\\\"") + "\"";
        }
    }
}
