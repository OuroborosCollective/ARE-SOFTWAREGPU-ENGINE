using System;
using UnityEngine;

namespace SoftwareGpu.WorldForge
{
    [DisallowMultipleComponent]
    public sealed class WorldForgeAnalysis : MonoBehaviour
    {
        [Serializable]
        public sealed class TileInfo
        {
            public int[] tile;
            public int vertices;
            public int triangles;
            public bool ringFastPath;
        }

        public string schema;
        public string sourceAsset;
        public bool ringDetected;
        public bool mirrorSymmetric;
        public int layerCount;
        public bool[] layerRingFlags;
        public string remapStrategy;
        public TileInfo[] tiles;
    }
}
