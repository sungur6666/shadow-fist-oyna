// Oyun durumu ve oda geometrisi. Koordinatlar web oyunuyla aynıdır: piksel, y aşağı doğru artar.
using System;
using System.Collections.Generic;

namespace ShadowFist.Core
{
    public enum Btn { L, R, U, D, Jump, Run, Light, Heavy, Kick, Spec, Block, Dodge, Heal, Use, Count }

    public class Box { public double x1, y1, x2, y2; }
    public class Edge { public double x, y; public int side; }

    /// Mantığın görüntü katmanına bildirdiği olay (ses, kıvılcım, yazı...).
    public struct Ev { public string kind, name; public double x, y, v; }

    public class Arena { public ArenaData d; public string st = "idle"; public int w, t; public bool mbS; }

    public class Buffered { public Btn k; public bool u, d; public int t, age; }

    public partial class Sim
    {
        public const int TS = 16;
        public readonly GameData Data;
        public readonly Dictionary<string, RoomData> Rooms = new Dictionary<string, RoomData>();
        public readonly Dictionary<string, MoveData> Moves = new Dictionary<string, MoveData>();
        public readonly Dictionary<string, EnemyData> EnemyTypes = new Dictionary<string, EnemyData>();

        public readonly bool[] Held = new bool[(int)Btn.Count], Pressed = new bool[(int)Btn.Count];
        public Func<double> Random;

        public RoomData Room;
        public Player P;
        public List<Enemy> E = new List<Enemy>();
        public List<Shot> Shots = new List<Shot>();
        public List<Arena> Arenas = new List<Arena>();
        public readonly List<Ev> Events = new List<Ev>();
        public readonly HashSet<string> Done = new HashSet<string>(), Skills = new HashSet<string>(), Visited = new HashSet<string>();
        public readonly Dictionary<string, HashSet<int>> Slain = new Dictionary<string, HashSet<int>>();

        public List<Box> Rects = new List<Box>();
        List<Edge> edges = new List<Edge>();

        public int T, HitStop, Slow, DoorCd, Mastery, Hearts, Altars;
        public double Shake;
        public string TransTo, TransDoor; public int TransT;
        public string CpRoom; public double CpX, CpY;
        public string Hint = "", Toast = "", Reading = ""; public int ToastT, CardT;

        // tabandaki kapıdan çıkınca deliğe geri düşmeyi önler
        DoorData popDoor; int popT; double popL, popR, popTL, popTR;

        public Sim(GameData data, int seed = 1)
        {
            Data = data;
            foreach (var r in data.rooms) Rooms[r.id] = r;
            foreach (var m in data.moves) Moves[m.id] = m;
            foreach (var e in data.enemies) EnemyTypes[e.id] = e;
            var rng = new Random(seed); Random = rng.NextDouble;
            NewGame();
        }

        public int MaxHp => 100 + Hearts * 20;
        public int MaxQi => 100 + Altars * 10;
        public const int MaxPot = 3;
        public bool Has(string skill) => Skills.Contains(skill);
        public bool IsHeld(Btn b) => Held[(int)b];
        public bool IsPressed(Btn b) => Pressed[(int)b];
        int Axis => (IsHeld(Btn.R) ? 1 : 0) - (IsHeld(Btn.L) ? 1 : 0);

        public void NewGame()
        {
            Done.Clear(); Slain.Clear(); Visited.Clear(); Mastery = Hearts = Altars = 0; CpRoom = null;
            P = new Player { hp = MaxHp, pot = MaxPot }; ResetCombo();
            Enter(Data.start, null);
        }

        // ---------------- olaylar ----------------
        public void Sfx(string n, double v = 1) => Events.Add(new Ev { kind = "sfx", name = n, v = v });
        public void Fx(string kind, double x, double y, string name = "", double v = 0) => Events.Add(new Ev { kind = kind, name = name, x = x, y = y, v = v });
        void Popup(string s, double x, double y) => Fx("popup", x, y, s);
        void DoShake(double v) { Shake = Math.Max(Shake, v); }
        void Say(string s) { Toast = s; ToastT = 220; }

        // ---------------- geometri ----------------
        public static double Clamp(double v, double a, double b) => v < a ? a : v > b ? b : v;
        public static int Sign(double v) => v > 0 ? 1 : v < 0 ? -1 : 0;
        /// JavaScript yuvarlaması: yarımlar yukarı (C# en yakın çifte yuvarlar).
        public static int JsRound(double v) => (int)Math.Floor(v + .5);

        public bool SolidAt(double x, double y)
        {
            if (x <= 0 || x >= Room.w) return true;
            foreach (var r in Rects) if (x > r.x1 && x < r.x2 && y > r.y1 && y < r.y2) return true;
            return false;
        }
        public bool SupportAt(double x, double y)
        {
            foreach (var r in Rects) if (x >= r.x1 && x <= r.x2 && Math.Abs(r.y1 - y) <= 4) return true;
            foreach (var q in Room.plats) if (x >= q.x && x <= q.x + q.w && Math.Abs(q.y - y) <= 4) return true;
            return false;
        }
        bool WallAt(double x, double y) => SolidAt(x, y - 4) || SolidAt(x, y - 30);
        public double FloorBelow(double x, double y)
        {
            double b = y + 400;
            foreach (var r in Rects) if (x >= r.x1 && x <= r.x2 && r.y1 >= y - 1 && r.y1 < b) b = r.y1;
            foreach (var q in Room.plats) if (x >= q.x && x <= q.x + q.w && q.y >= y - 1 && q.y < b) b = q.y;
            return b > y + 300 ? y + 999 : b;
        }

        void Land(Body o)
        {
            o.on = false; if (o.vy < 0) return; double py = o.y - o.vy;
            foreach (var r in Rects) if (o.x > r.x1 - 2 && o.x < r.x2 + 2 && py <= r.y1 + 1 && o.y >= r.y1) { o.y = r.y1; o.vy = 0; o.on = true; return; }
            if (o.drop > 0) return;
            foreach (var q in Room.plats) if (o.x >= q.x - 2 && o.x <= q.x + q.w + 2 && py <= q.y + 1 && o.y >= q.y) { o.y = q.y; o.vy = 0; o.on = true; return; }
            if (o == P && P.st != "ladder") foreach (var l in Room.ladders) if (l.rope == 0 && Math.Abs(o.x - l.x) < 8 && py <= l.y1 + 1 && o.y >= l.y1) { o.y = l.y1; o.vy = 0; o.on = true; return; }
        }

        static bool IsSolidBlock(BlockData b) => b.type != "fake";

        void Rebuild()
        {
            Rects = new List<Box>();
            foreach (var r in Room.rects) Rects.Add(new Box { x1 = r.x1, y1 = r.y1, x2 = r.x2, y2 = r.y2 });
            foreach (var b in Room.blocks) if (IsSolidBlock(b) && !Done.Contains(b.id)) Rects.Add(new Box { x1 = b.x1, y1 = b.y1, x2 = b.x2, y2 = b.y2 });
            foreach (var a in Arenas) if (a.st == "fight")
                {
                    Rects.Add(new Box { x1 = a.d.x1 - TS, x2 = a.d.x1, y1 = a.d.y1 - TS, y2 = a.d.y2 });
                    Rects.Add(new Box { x1 = a.d.x2, x2 = a.d.x2 + TS, y1 = a.d.y1 - TS, y2 = a.d.y2 });
                }
            // tutunulabilir kenarlar
            edges = new List<Edge>();
            foreach (var r in Rects) for (int side = -1; side <= 1; side += 2)
                {
                    double x = side < 0 ? r.x1 : r.x2;
                    if (SolidAt(x + side * 4, r.y1 + 4) || SolidAt(x - side * 4, r.y1 - 4)) continue;
                    edges.Add(new Edge { x = x, y = r.y1, side = side });
                }
            foreach (var q in Room.plats) { edges.Add(new Edge { x = q.x, y = q.y, side = -1 }); edges.Add(new Edge { x = q.x + q.w, y = q.y, side = 1 }); }
        }

        bool InWater(Player p) { foreach (var q in Room.water) if (p.x > q.x1 && p.x < q.x2 && p.y > q.y1 + 4 && p.y - 10 < q.y2) return true; return false; }
        bool OnPlatOnly(Player p) { foreach (var r in Rects) if (p.x >= r.x1 - 2 && p.x <= r.x2 + 2 && Math.Abs(r.y1 - p.y) <= 2) return false; return true; }
        LadderData LadderAt(Player p, bool down)
        {
            foreach (var l in Room.ladders)
            {
                if (Math.Abs(p.x - l.x) > 9) continue;
                if (down ? Math.Abs(p.y - l.y1) <= 3 : (p.y > l.y1 + 2 && p.y - 24 < l.y2)) return l;
            }
            return null;
        }

        // ---------------- oda geçişleri ----------------
        public void Enter(string id, string via)
        {
            var p = P; Room = Rooms[id];
            Arenas = new List<Arena>(); foreach (var a in Room.arenas) Arenas.Add(new Arena { d = a, st = Done.Contains(a.id) ? "done" : "idle" });
            Rebuild();
            p.inv = Math.Max(p.inv, 40); Visited.Add(id); DoorCd = 20; Shots.Clear(); popDoor = null;
            if (via != null)
            {
                DoorData d = null; foreach (var q in Room.doors) if (q.id == via) d = q;
                double cx = (d.x1 + d.x2) / 2;
                if (d.side == "L") { p.x = d.x2 + 14; p.y = d.y2; p.vy = 0; }
                else if (d.side == "R") { p.x = d.x1 - 14; p.y = d.y2; p.vy = 0; }
                else
                {
                    LadderData l = null; foreach (var q in Room.ladders) if (l == null && q.x >= d.x1 && q.x <= d.x2) l = q;
                    if (l != null) { p.x = l.x; p.y = d.side == "T" ? d.y2 + 56 : d.y1 - 4; p.st = "ladder"; p.lad = l; }
                    else if (d.side == "T") { p.x = cx; p.y = d.y2 + 44; p.vy = 2; p.st = "free"; }
                    else { p.x = cx; p.y = d.y1 - 8; p.vy = -9; p.st = "free"; }
                }
                if (p.st != "ladder" && p.st != "free" && p.st != "dead") { p.st = "free"; p.mv = null; }
                if (d.side == "B" && p.x >= d.x1 - 2 && p.x <= d.x2 + 2 && Math.Abs(p.y - d.y1) < 40)
                {
                    popDoor = d; popT = 60; popL = d.x1 - 12; popR = d.x2 + 12; popTL = PitTop(popL, d.y1); popTR = PitTop(popR, d.y1);
                }
            }
            else
            {
                bool found = false;
                foreach (var o in Room.objs) if (o.k == "P" && !found) { p.x = o.x; p.y = o.y; found = true; }
                if (!found && Room.doors.Length > 0) { string dv = null; foreach (var d in Room.doors) if (dv == null && (d.side == "L" || d.side == "R")) dv = d.id; Enter(id, dv ?? Room.doors[0].id); return; }
            }
            p.safeX = p.x; p.safeY = p.y; p.prevY = p.y; p.prevHead = p.y - 38; p.cy = p.y; CardT = 150;
            SpawnRoom(); Fx("room", 0, 0, id);
        }
        double PitTop(double x, double y) { while (y > Room.top && SolidAt(x, y - 1)) y -= 1; return y; }

        void SpawnRoom()
        {
            E = new List<Enemy>(); HashSet<int> dead; Slain.TryGetValue(Room.id, out dead);
            for (int i = 0; i < Room.spawns.Length; i++)
            {
                var s = Room.spawns[i]; if (dead != null && dead.Contains(i)) continue;
                if (EnemyTypes.ContainsKey(s.type)) E.Add(MakeEnemy(s.type, s.x, s.y, i));
            }
        }

        void CheckDoors()
        {
            if (TransTo != null || DoorCd > 0) return; var p = P;
            foreach (var d in Room.doors)
            {
                double ty = d.side == "T" ? p.y - 30 : p.y - 10;
                if (!(p.x >= d.x1 - 6 && p.x <= d.x2 + 6 && ty >= d.y1 - 6 && ty <= d.y2 + (d.side == "B" ? 40 : 6))) continue;
                bool locked = !string.IsNullOrEmpty(d.need) && !Done.Contains(d.need), missing = string.IsNullOrEmpty(d.to);
                if (locked || missing)
                {
                    if (d.side == "T") p.y = Math.Max(p.y, d.y2 + 46); else if (d.side == "L") p.x = Math.Max(p.x, d.x2 + 10); else if (d.side == "R") p.x = Math.Min(p.x, d.x1 - 10);
                    else { p.x = p.safeX; p.y = p.safeY; p.vy = 0; p.st = "free"; p.lad = null; }
                    if (ToastT <= 0) Say(locked ? "Kapak öbür taraftan kilitli." : "Bu bölge Unity sürümüne henüz aktarılmadı.");
                    return;
                }
                TransTo = d.to; TransDoor = d.toDoor; TransT = 0; Sfx("door"); return;
            }
        }

        // ---------------- toplama / etkileşim ----------------
        void Collect()
        {
            var p = P;
            foreach (var o in Room.objs)
            {
                if (Done.Contains(o.id) || Math.Abs(p.x - o.x) > 16 || Math.Abs(p.y - 20 - (o.y - 10)) > 26) continue;
                if ((o.k == "Y" || o.k == "J") && Math.Abs(p.y - o.y) > 12) continue;
                if (o.k == "S") { Done.Add(o.id); Mastery += 2; Reading = o.text == "" ? "Eski bir parşömen." : o.text; Sfx("ui"); }
                else if (o.k == "Y") { Done.Add(o.id); Hearts++; p.hp = MaxHp; Sfx("heart"); Fx("ring", o.x, o.y - 12, "#ff5060", 24); Popup("KI KALBİ: +20 azami can", o.x, o.y - 24); }
                else if (o.k == "J" || o.k == "O") { Done.Add(o.id); Mastery += o.mp; Sfx("bell"); Fx("ring", o.x, o.y - 10, "#ffd860", 18); Popup("+" + o.mp + " Ustalık", o.x, o.y - 24); }
            }
        }

        void Interact()
        {
            var p = P; Hint = ""; if (!p.on || p.st != "free") return;
            bool use = IsPressed(Btn.Use) || IsPressed(Btn.U);
            foreach (var o in Room.objs)
            {
                if (Math.Abs(p.x - o.x) > 26 || Math.Abs(p.y - o.y) > 30) continue;
                if (o.k == "K")
                {
                    foreach (var e in E) if (e.st == "tele" || e.st == "act") return;
                    Hint = "[E] Dinlen";
                    if (use) { CpRoom = Room.id; CpX = o.x + 18; CpY = o.y; p.hp = MaxHp; p.qi = Math.Max(p.qi, 50); p.pot = MaxPot; Slain.Clear(); SpawnRoom(); Sfx("bell"); Say("Dinlendin. Can ve iksirler yenilendi."); Fx("save", 0, 0); }
                    return;
                }
                if (o.k == "C" && !Done.Contains(o.id))
                {
                    Hint = "[E] Sandığı aç";
                    if (use) { Done.Add(o.id); Mastery += o.mp; p.pot = MaxPot; Sfx("heart"); Fx("ring", o.x, o.y - 8, "#ffd860", 26); Popup("+" + o.mp + " Ustalık", o.x, o.y - 30); }
                    return;
                }
                if (o.k == "T") { Hint = "[E] Yazıtı oku"; if (use) { if (Done.Add(o.id)) Mastery++; Reading = o.text == "" ? "Yazı silinmiş..." : o.text; Sfx("ui"); } return; }
                if (o.k == "A")
                {
                    Hint = "[E] Sunakta meditasyon yap";
                    if (use) { if (Done.Add(o.id)) { Altars++; Popup("SUNAK: +10 azami iç enerji", o.x, o.y - 44); } p.hp = MaxHp; p.qi = MaxQi; p.pot = MaxPot; Sfx("veil"); Fx("ring", o.x, o.y - 14, "#80c0ff", 30); }
                    return;
                }
                if (o.k == "M") { Hint = "Bu usta Unity sürümünde henüz ders vermiyor"; return; }
                if (o.k == "V")
                {
                    BlockData gate = null; foreach (var b in Room.blocks) if (b.type == "gate" && !Done.Contains(b.id)) gate = b;
                    if (gate == null) return; Hint = "[E] Şalteri çek";
                    if (use) { Done.Add(gate.id); Rebuild(); Sfx("gbreak"); DoShake(6); Popup("KAPI AÇILDI", (gate.x1 + gate.x2) / 2, gate.y1 - 8); }
                    return;
                }
            }
            if (LadderAt(p, false) != null || LadderAt(p, true) != null) Hint = "[W/S] tırman";
        }

        void Hazards(Player p)
        {
            if (p.st == "dead") return;
            foreach (var b in Room.blocks) if (b.type == "fake" && !Done.Contains(b.id) && p.x + 6 > b.x1 && p.x - 6 < b.x2 && p.y > b.y1 + 4 && p.y - 30 < b.y2) { Done.Add(b.id); Sfx("veil"); Popup("GİZLİ GEÇİT!", (b.x1 + b.x2) / 2, b.y1 - 6); }
            foreach (var s in Room.spikes) if (p.x > s.x1 - 2 && p.x < s.x2 + 2 && p.y > s.y1 && p.y - 38 < s.y2 && p.inv <= 0 && p.dodgeI <= 0) HurtPlayer(10, p.x - p.face, 3, null);
            if (p.y > Room.bottom + 40)
            {
                p.hp -= 15; EndCombo(); if (p.hp <= 0) { KillPlayer(); return; }
                p.x = p.safeX; p.y = p.safeY; p.vy = 0; p.inv = 60; p.st = "free"; p.mv = null; Sfx("hurt");
            }
        }

        void HitBreak(Box b, MoveData m)
        {
            foreach (var w in Room.blocks)
            {
                if (w.type != "brk" || Done.Contains(w.id) || b.x2 < w.x1 || b.x1 > w.x2 || b.y2 < w.y1 || b.y1 > w.y2) continue;
                bool iron = w.kind.StartsWith("i"), floor = w.kind == "floor" || w.kind == "ifloor";
                if (iron) { Sfx("block"); Say("Demir mühür. Bunu kırmak için kadim bir teknik gerek."); continue; }
                bool ok = m.slam > 0 || (!floor && (m.tag == "heavy" || m.tag == "fin" || m.tag == "switch" || m.tag == "spec" || m.tag == "counter"));
                if (!ok) { Sfx("block"); Say(floor ? "Çatlak zemin: Aşağı + Ağır ile yukarıdan yere yumruk vur" : "Çatlak duvar: ağır bir saldırıyla kır"); continue; }
                Done.Add(w.id); Rebuild(); Sfx("boom"); DoShake(8); HitStop = Math.Max(HitStop, 6); Fx("sparks", (w.x1 + w.x2) / 2, (w.y1 + w.y2) / 2, "#6a5a5a", 20); Popup("KIRILDI!", (w.x1 + w.x2) / 2, w.y1 - 6);
            }
        }

        // ---------------- arenalar ----------------
        void TickArenas()
        {
            var p = P; if (p.st == "dead") return;
            foreach (var a in Arenas)
            {
                if (a.st == "idle") { if (p.on && p.x > a.d.x1 + 28 && p.x < a.d.x2 - 28 && p.y <= a.d.y2 + 2 && p.y > a.d.y1) { a.st = "fight"; a.w = 0; a.t = 45; Rebuild(); DoShake(6); Sfx("boom"); Popup("ARENA!", p.x, p.y - 72); } continue; }
                if (a.st != "fight") continue;
                bool boss = !string.IsNullOrEmpty(a.d.mb);
                if (a.t > 0) { if (--a.t == 0) { if (a.w >= a.d.waves.Length && boss) SpawnMiniBoss(a); else SpawnWave(a); } continue; }
                bool alive = false; foreach (var e in E) if (e.arena == a.d.id && e.st != "dead") alive = true; if (alive) continue;
                if (a.w >= a.d.waves.Length && (!boss || a.mbS))
                {
                    a.st = "done"; Done.Add(a.d.id); Rebuild(); Mastery += 4 + a.d.waves.Length + (boss ? 6 : 0); p.hp = Math.Min(MaxHp, p.hp + MaxHp * .3); p.pot = Math.Min(MaxPot, p.pot + 1);
                    Popup("ARENA TEMİZLENDİ", p.x, p.y - 72); Sfx("bell"); DoShake(4); Fx("save", 0, 0);
                }
                else a.t = a.w >= a.d.waves.Length ? 70 : 50;
            }
        }
        void SpawnMiniBoss(Arena a)
        {
            a.mbS = true; var d = EnemyTypes[a.d.mb]; double x = Clamp(P.x < (a.d.x1 + a.d.x2) / 2 ? a.d.x2 - 60 : a.d.x1 + 60, a.d.x1 + 20, a.d.x2 - 20);
            AddArenaFoe(a, a.d.mb, x, d.fly > 0 ? a.d.y2 - 60 : a.d.y2, 70); DoShake(8); Sfx("boom"); Popup(d.name, x, a.d.y2 - 80);
        }
        void SpawnWave(Arena a)
        {
            var w = a.d.waves[a.w++].types; int n = w.Length;
            for (int k = 0; k < n; k++)
            {
                double x = a.d.x1 + 40 + (a.d.x2 - a.d.x1 - 80) * (n > 1 ? (double)k / (n - 1) : .5); if (Math.Abs(x - P.x) < 44) x += x < P.x ? -44 : 44; x = Clamp(x, a.d.x1 + 20, a.d.x2 - 20);
                AddArenaFoe(a, w[k], x, EnemyTypes[w[k]].fly > 0 ? a.d.y2 - 60 : a.d.y2, 30 + k * 14);
            }
            Popup("DALGA " + a.w + " / " + a.d.waves.Length, P.x, P.y - 62); Sfx("unb");
        }
        void AddArenaFoe(Arena a, string type, double x, double y, int cd)
        {
            var e = MakeEnemy(type, x, y, -1); e.arena = a.d.id; e.st = "chase"; e.cd = cd; e.face = Sign(P.x - x) == 0 ? 1 : Sign(P.x - x); E.Add(e); Fx("ring", x, y - 20, "#ff4030", 22);
        }

        // ---------------- ana adım (60 Hz) ----------------
        public void Step()
        {
            T++; Play();
            if (popDoor != null)
            {
                if (popT-- > 0)
                {
                    if (P.x > popDoor.x1 - 7 && P.x < popDoor.x2 + 7)
                    {
                        bool goL = !SolidAt(popL, popTL - 4) && (Math.Abs(P.x - popL) <= Math.Abs(P.x - popR) || SolidAt(popR, popTR - 4));
                        double tx = goL ? popL : popR, ty = goL ? popTL : popTR; if (P.y < ty - 2) { P.x = tx; popDoor = null; }
                    }
                }
                else popDoor = null;
            }
            foreach (var e in E) if (!e.logged && e.index >= 0 && (e.hp <= 0 || e.st == "dead")) { e.logged = true; HashSet<int> s; if (!Slain.TryGetValue(Room.id, out s)) Slain[Room.id] = s = new HashSet<int>(); s.Add(e.index); }
            Array.Clear(Pressed, 0, Pressed.Length);
        }

        void Play()
        {
            if (Reading != "") { if (IsPressed(Btn.Use) || IsPressed(Btn.Jump) || IsPressed(Btn.Light)) Reading = ""; return; }
            if (TransTo != null) { TransT++; if (TransT == 10) { Enter(TransTo, TransDoor); } if (TransT >= 20) TransTo = null; return; }
            Capture();
            if (HitStop > 0) { HitStop--; return; }
            if (Slow > 0) { Slow--; if (Slow % 2 == 1) return; }
            if (ToastT > 0) ToastT--;
            UpdatePlayer();
            for (int i = 0; i < E.Count; i++) UpdateEnemy(E[i]);
            UpdateShots(); TickCombo();
            if (Shake > 0) Shake *= .82; if (DoorCd > 0) DoorCd--; if (CardT > 0) CardT--;
            Interact(); Collect(); CheckDoors(); TickArenas(); CamFollowY();
            if (HitStop <= 0) foreach (var e in E) if (e.turnT > 0 && --e.turnT == 0 && e.st != "dead") { int s = Sign(P.x - e.x); if (s != 0) e.face = s; }
        }

        void CamFollowY()
        {
            var p = P; bool gr = p.on || p.st == "ladder" || p.st == "climb" || p.st == "ledge" || p.st == "vault";
            if (gr || p.y > p.cy) p.cy = p.y; else if (p.cy - p.y > 80) p.cy = p.y + 80;
        }

        public void Respawn()
        {
            P = new Player { hp = MaxHp, pot = MaxPot }; ResetCombo(); HitStop = Slow = 0; TransTo = null; Slain.Clear();
            Enter(CpRoom ?? Data.start, null);
            if (CpRoom != null) { P.x = P.safeX = CpX; P.y = P.safeY = P.prevY = P.cy = CpY; P.prevHead = CpY - 38; }
        }
    }
}
