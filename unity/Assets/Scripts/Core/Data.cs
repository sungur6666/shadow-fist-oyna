// Web oyunundan aktarılan veri (Resources/Data/*.json). Alan adları JSON ile birebir aynıdır.
using System;

namespace ShadowFist.Core
{
    [Serializable] public class GameData { public string start; public RoomData[] rooms; public MoveData[] moves; public EnemyData[] enemies; }

    [Serializable] public class RectData { public float x1, y1, x2, y2; }
    [Serializable] public class PlatData { public float x, y, w; }
    [Serializable] public class LadderData { public float x, y1, y2; public int rope; }
    [Serializable] public class DoorData { public string id, side, to, toDoor, need; public float x1, y1, x2, y2; }
    [Serializable] public class ObjData { public string id, k, text; public int i, frame, frameDone, mp; public float x, y; }
    [Serializable] public class BlockData { public string id, type, kind; public float x1, y1, x2, y2; public int frame; }
    [Serializable] public class SpawnData { public string type; public float x, y; }
    [Serializable] public class WaveData { public string[] types; }
    [Serializable] public class ArenaData { public string id, mb; public float x1, x2, y1, y2; public WaveData[] waves; }
    [Serializable] public class FrameData { public int x, y, w, h; public float ax, ay; }

    [Serializable] public class RoomData
    {
        public string id, name, theme, tint;
        public float w, top, bottom, dark;
        public RectData[] rects, spikes, water;
        public PlatData[] plats;
        public LadderData[] ladders;
        public DoorData[] doors;
        public ObjData[] objs;
        public BlockData[] blocks;
        public SpawnData[] spawns;
        public ArenaData[] arenas;
        public FrameData[] sheet;
    }

    [Serializable] public class MoveData
    {
        public string id, name, tag, kind, sfx;
        public double y1, y2, dmg, rng, kb, lift, stun, qi, mv, aoe, cost, lastKb, lastLift;
        public int su, ac, rc, hs, multi, wall, gb, ab, trip, spike, launch, slam, air, otg, both, charged, proj, kick;
    }

    [Serializable] public class EnemyData
    {
        public string id, name, pr, projKind;
        public double s, hp, spd, rng, hitR, dmg, unb, lunge;
        public int tele, act, rec, cd, mp, armor, retreat, ranged, guard, shield, wave, fly, dummy, mb;
    }

    [Serializable] public class ClipData { public string name; public int loop; public int[] frames; public float[] keys; }
    [Serializable] public class SheetData { public int width, height; public FrameData[] frames; public ClipData[] clips; }
}
