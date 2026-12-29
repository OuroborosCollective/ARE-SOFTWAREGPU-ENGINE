using UnityEngine;

namespace SoftwareGpu.WorldForge
{
    [CreateAssetMenu(
        fileName = "WorldForgeImportSettings",
        menuName = "WorldForge/Import Settings")]
    public sealed class WorldForgeImportSettings : ScriptableObject
    {
        [Tooltip("Only enabled settings participate in automatic FBX imports.")]
        public bool enabled;

        [Tooltip("Use a sidecar JSON next to the FBX when false.")]
        public bool runPythonAnalyzer;

        [Tooltip("Python executable used by the optional analyzer bridge.")]
        public string pythonExecutable = "python3";

        [Tooltip("Project-relative analyzer script. It must accept --fbx and --output.")]
        public string analyzerScript = "";

        [Tooltip("Project-relative folder for generated prefabs.")]
        public string prefabOutputFolder = "Assets/WorldForgeGenerated/Prefabs";

        [Min(1)]
        public int analyzerTimeoutSeconds = 120;

        [Tooltip("Keep an existing prefab when JSON validation or analysis fails.")]
        public bool failClosed = true;
    }
}
