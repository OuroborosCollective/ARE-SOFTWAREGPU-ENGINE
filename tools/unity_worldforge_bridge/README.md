# WorldForge Unity FBX/Prefab Bridge

> **Status:** The automatic FBX postprocessor below is a prototype. Its `--fbx` analyzer is not supplied by ARE 1.2.89. For the bounded, separately invoked and tested mesh-snapshot adapter, see [OFFLINE_SNAPSHOT.md](OFFLINE_SNAPSHOT.md). The contracts are incompatible; do not wire the new adapter into the old automatic postprocessor.

Diese optionale Unity-Editor-Brücke verbindet FBX-Imports mit der WorldForge-Geometrieanalyse.

## Einrichtung

1. `Runtime/WorldForgeAnalysis.cs` und den Inhalt von `Editor/` in ein Unity-Projekt kopieren.
2. In Unity `Assets > Create > WorldForge > Import Settings` auswählen.
3. Das erzeugte `WorldForgeImportSettings`-Asset aktivieren.
4. `prefabOutputFolder` auf den gewünschten `Assets/...`-Pfad setzen.
5. Optional `runPythonAnalyzer` aktivieren und `analyzerScript` konfigurieren.

Ohne ein aktiviertes Settings-Asset bleibt der `AssetPostprocessor` vollständig inaktiv.

## Optionaler Python-Bridge-Vertrag

Der konfigurierte Analyzer wird nach folgendem Muster aufgerufen:

```text
python3 <analyzerScript> --fbx <absolute-fbx-path> --output <absolute-json-path>
```

Der Analyzer muss mit Exit-Code 0 enden und eine JSON-Datei schreiben. Wenn `runPythonAnalyzer` deaktiviert ist, wird ausschließlich das Sidecar neben dem FBX verwendet:

```text
Assets/Models/RingWorld.fbx
Assets/Models/RingWorld.worldforge.json
```

## JSON-Minimalformat

```json
{
  "schema": "worldforge.fbx-analysis.v1",
  "asset": "RingWorld.fbx",
  "ringDetected": true,
  "mirrorSymmetric": true,
  "layerCount": 3,
  "layerRingFlags": [true, true, true],
  "remapStrategy": "searchsorted",
  "tiles": []
}
```

Die Brücke validiert das Schema, die Layer-Anzahl und die Anzahl der Layer-Flags. Bei aktivem `failClosed` wird bei einem fehlerhaften Analyzer oder JSON kein neues Prefab geschrieben.

## Ablauf

```text
FBX importiert
  -> AssetPostprocessor erkennt .fbx
  -> optionaler Python-Analyzer erzeugt .worldforge.json
  -> JSON wird validiert
  -> importiertes FBX wird instanziiert
  -> WorldForgeAnalysis-Komponente wird gesetzt
  -> Prefab wird unter prefabOutputFolder gespeichert
```

Die Python-/Numba-Analyse ist damit optional und bleibt vom Unity-Runtime-Code getrennt. Für Runtime-Verarbeitung sollten Unity Jobs/Burst oder ein natives Backend verwendet werden.
