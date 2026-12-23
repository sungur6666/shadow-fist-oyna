// Oyun durumundan çizim listesi üretir. Unity bu listeyi ekrana basar; mantık burada olduğu için Unity olmadan da denetlenebilir.
using System;
using System.Collections.Generic;

namespace ShadowFist.Core
{
    /// x,y dünya pikselidir (y aşağı). tex: "Sprites/kai" gibi kaynak yolu ya da "#px" / "#ring".
    /// frame -1 ise dokunun tamamı. sx,sy yalnızca # dokularda piksel boyutudur.
    public struct DrawItem { public string tex; public int frame, layer; public double x, y, sx, sy; public bool flip; public uint rgba; }
    public class Label { public string text; public double x, y; public int life, max; public bool small; }

    public class SceneView
    {
        public const int W = 640, H = 360, LW = 160, LH = 90; // görünen alan ve ışık ızgarası
        public const int Pad = 48; // oda resminin dört yanındaki taş dolgu payı (Tools/export.js PD ile aynı)
        public readonly List<DrawItem> Items = new List<DrawItem>();
        public readonly List<Label> Labels = new List<Label>();
        public readonly byte[] Dark = new byte[LW * LH]; // karanlık örtünün saydamlığı, üst satırdan başlar
        public double CamX, CamY, Flash;

        class Part { public double x, y, vx, vy, g, size; public int life, max; public uint col; public bool ring; public double r; }
        readonly List<Part> parts = new List<Part>();
        readonly Dictionary<string, SheetData> sheets; readonly Dictionary<string, Dictionary<string, ClipData>> clips = new Dictionary<string, Dictionary<string, ClipData>>();
        readonly Random rnd = new Random(5);
        double walkPh, runPh, crawl, lastX; readonly Dictionary<Enemy, double[]> foeWalk = new Dictionary<Enemy, double[]>();

        public SceneView(Dictionary<string, SheetData> sheets)
        {
            this.sheets = sheets;
            foreach (var kv in sheets) { var d = new Dictionary<string, ClipData>(); foreach (var c in kv.Value.clips) d[c.name] = c; clips[kv.Key] = d; }
        }

        int FrameOf(string sheet, string clip, double key)
        {
            ClipData c; if (!clips[sheet].TryGetValue(clip, out c)) c = clips[sheet]["idle"]; int n = c.keys.Length; if (n < 2) return c.frames[0];
            if (c.loop > 0) { double len = c.keys[n - 1] + (c.keys[n - 1] - c.keys[n - 2]); key = ((key - c.keys[0]) % len + len) % len + c.keys[0]; }
            int i = 0; while (i + 1 < n && c.keys[i + 1] <= key + 1e-4) i++; return c.frames[i];
        }

        // ---------------- animasyon seçimi ----------------
        public void PlayerClip(Sim s, out string clip, out double key)
        {
            var p = s.P;
            switch (p.st)
            {
                case "dead": clip = p.stT < 14 ? "hurt" : "dead"; key = p.stT; return;
                case "hurt": clip = "hurt"; key = 16 - p.stT; return;
                case "dodge": clip = p.dk == "roll" ? "roll" : "dodge"; key = p.dur - p.stT; return;
                case "slide": clip = "slide"; key = 24 - p.stT; return;
                case "ledge": clip = "ledge"; key = p.stT; return;
                case "climb": clip = "climb"; key = p.cK; return;
                case "vault": clip = "vault"; key = p.cK; return;
                case "ladder": clip = p.lsl ? "ladderslide" : "ladder"; key = p.lsl ? s.T : p.y; return;
                case "dstun": clip = p.dk == "gbreak" ? "gbreak" : "pfail"; key = clip == "gbreak" ? 50 - p.stT : 18 - p.stT; return;
                case "heal": clip = "heal"; key = 40 - p.stT; return;
                case "charge": clip = p.chK == Btn.Kick ? "charge_kick" : "charge_heavy"; key = p.chT; return;
                case "block": if (p.parryAnim > 0) { clip = "parry"; key = 14 - p.parryAnim; } else if (p.blockHit > 0) { clip = "blockhit"; key = 10 - p.blockHit; } else { clip = "block"; key = p.blockT; } return;
                case "atk": { var m = s.Moves[p.mv]; clip = "atk_" + p.mv; key = p.stT < p.su ? Math.Floor(p.stT * (double)m.su / p.su) : m.su + p.stT - p.su; return; }
            }
            if (p.parryAnim > 0) { clip = "parry"; key = 14 - p.parryAnim; return; }
            if (!p.on) { clip = p.wallSl ? "wall" : "jump"; key = p.wallSl ? s.T : p.vy; return; }
            bool moving = Math.Abs(p.x - lastX) > .2;
            if (p.crouch) { clip = moving ? "cwalk" : "crouch"; key = moving ? crawl : s.T; return; }
            if (moving) { clip = p.running ? "run" : "walk"; key = p.running ? runPh : walkPh; return; }
            if (p.land > 0) { clip = "land"; key = 8 - p.land; return; }
            clip = "idle"; key = s.T;
        }

        public static void EnemyClip(Enemy e, int t, double walk, out string clip, out double key)
        {
            var d = e.d;
            if (e.st == "dead") { clip = "dead"; key = e.dt; } else if (e.down > 0) { clip = "down"; key = 0; }
            else if (e.air) { clip = "air"; key = (e.vy + 5) / .34; } else if (e.stun > 0) { clip = "stun"; key = Math.Max(0, 20 - e.stun); }
            else if (e.st == "tele") { clip = "tele"; key = 1 - e.tele / (double)Math.Max(1, e.teleMax); } else if (e.st == "act") { clip = "act"; key = 1 - e.stT / (double)Math.Max(1, d.act); }
            else if (e.st == "rec") { clip = "rec"; key = 1 - e.stT / (double)Math.Max(1, d.rec); } else if (e.grd > 0) { clip = "block"; key = 6; }
            else if (e.walking) { clip = "walk"; key = walk; } else { clip = "idle"; key = t; }
        }

        // ---------------- her mantık adımından sonra ----------------
        public void Tick(Sim s, Action<string, double> sound)
        {
            var p = s.P; double d = p.x - lastX, ad = Math.Abs(d); if (ad < 30) { double sg = Sim.Sign(d) == p.face ? 1 : -1; walkPh += sg * ad / 26; runPh += sg * ad / 48; crawl += sg * ad; }
            string clip; double key; PlayerClip(s, out clip, out key); playerClip = clip; playerFrame = FrameOf("kai", clip, key); lastX = p.x;
            foreach (var ev in s.Events) { if (ev.kind == "sfx") sound(ev.name, ev.v); else Effect(s, ev); }
            s.Events.Clear();
            for (int i = parts.Count - 1; i >= 0; i--) { var q = parts[i]; q.x += q.vx; q.y += q.vy; q.vy += q.g; if (--q.life <= 0) parts.RemoveAt(i); }
            for (int i = Labels.Count - 1; i >= 0; i--) { var l = Labels[i]; l.y -= .45; if (--l.life <= 0) Labels.RemoveAt(i); }
            double tx = s.Room.w <= W ? -(W - s.Room.w) / 2.0 : Sim.Clamp(p.x - W / 2 + p.face * 30, 0, s.Room.w - W), h = s.Room.bottom - s.Room.top;
            double ty = h <= H ? s.Room.top - (H - h) / 2 : Sim.Clamp(p.cy - H * .6, s.Room.top, s.Room.bottom - H);
            if (snap) { CamX = tx; CamY = ty; snap = false; } else { CamX += (tx - CamX) * .12; CamY += (ty - CamY) * .1; }
        }
        bool snap = true; string playerClip = "idle"; int playerFrame;
        public string PlayerClipName => playerClip;

        // ---------------- efektler ----------------
        static uint Hex(string c) { try { return (Convert.ToUInt32(c.Substring(1), 16) << 8) | 0xff; } catch { return 0xffffffff; } }
        void Burst(double x, double y, uint col, int n, double sp, double dir = 0, double g = .14)
        {
            for (int i = 0; i < n; i++) { double a = rnd.NextDouble() * Math.PI * 2, v = sp * (.3 + rnd.NextDouble()); parts.Add(new Part { x = x, y = y, vx = Math.Cos(a) * v + dir * sp * .7, vy = Math.Sin(a) * v - .4, g = g, size = 1 + rnd.Next(3), life = 10 + rnd.Next(14), max = 24, col = col }); }
        }
        void Ring(double x, double y, uint col, double r, int life = 16) { parts.Add(new Part { ring = true, x = x, y = y, r = r, life = life, max = life, col = col }); }
        void Text(string t, double x, double y, bool small) { if (Labels.Count > 24) Labels.RemoveAt(0); Labels.Add(new Label { text = t, x = x, y = y, life = small ? 32 : 58, max = small ? 32 : 58, small = small }); }
        void Effect(Sim s, Ev e)
        {
            switch (e.kind)
            {
                case "room": parts.Clear(); Labels.Clear(); foeWalk.Clear(); snap = true; lastX = s.P.x; break;
                case "popup": Text(e.name, e.x, e.y, false); break;
                case "num": Text(e.name, e.x + rnd.Next(-6, 7), e.y, true); break;
                case "ring": Ring(e.x, e.y, Hex(e.name), e.v); break;
                case "sparks": Burst(e.x, e.y, Hex(e.name), (int)e.v, 2.4); break;
                case "dust": Burst(e.x, e.y - 1, 0xb0a890a0, (int)e.v, .9, 0, .02); break;
                case "hit": Burst(e.x, e.y, 0xffe0a0ff, 7, 2.2, e.v); Ring(e.x, e.y, 0xfff0d0ff, 10, 7); break;
                case "hitbig": Burst(e.x, e.y, 0xffd070ff, 14, 3.2, e.v); Burst(e.x, e.y, 0xff7040ff, 6, 2.4, e.v); Ring(e.x, e.y, 0xffffffff, 20, 9); break;
                case "guard": Burst(e.x, e.y, 0xc0d8ffff, 8, 1.8); break;
                case "parry": Burst(e.x, e.y, 0xffffc0ff, 16, 3); Ring(e.x, e.y, 0xfff0a0ff, 34, 14); break;
                case "kill": Burst(e.x, e.y, 0xd8a060ff, 16, 2.8); break;
                case "alert": Text("!", e.x, e.y, false); break;
                case "unb": Ring(e.x, e.y, 0xff3020ff, 14, 20); break;
            }
        }

        // ---------------- çizim listesi ----------------
        void Add(string tex, int frame, double x, double y, int layer, bool flip = false, uint rgba = 0xffffffff, double sx = 1, double sy = 1) { Items.Add(new DrawItem { tex = tex, frame = frame, x = x, y = y, layer = layer, flip = flip, rgba = rgba, sx = sx, sy = sy }); }
        void Quad(double x, double y, double w, double h, int layer, uint c) => Add("#px", -1, x, y, layer, false, c, w, h);

        public void Build(Sim s)
        {
            Items.Clear(); var r = s.Room; string rt = "Rooms/" + r.id; Add(rt + "_bg", -1, CamX, CamY, 0); Add(rt, -1, -Pad, r.top - Pad, 1);
            foreach (var o in r.objs) { bool done = s.Done.Contains(o.id); if (done && (o.k == "S" || o.k == "Y" || o.k == "J" || o.k == "O")) continue; int f = done ? o.frameDone : o.frame; if (f >= 0) Add(rt + "_x", f, o.x, o.y, 2); }
            foreach (var a in s.Arenas) if (a.st == "fight") for (int k = 0; k < 2; k++) { double x = k == 0 ? a.d.x1 - 16 : a.d.x2; for (double y = a.d.y1; y < a.d.y2; y += 8) Quad(x + 2 + 2 * Math.Sin(s.T * .1 + y), y, 12, 5, 4, 0xc0302090); }
            foreach (var e in s.E)
            {
                if (e.st == "dead" && e.dt > 70) continue; double[] w; if (!foeWalk.TryGetValue(e, out w)) foeWalk[e] = w = new[] { e.x, 0.0 }; double dx = e.x - w[0]; if (Math.Abs(dx) < 20) w[1] += dx * e.face; w[0] = e.x;
                string clip; double key; EnemyClip(e, s.T, w[1], out clip, out key); double jx = e.hitT > 0 && e.st != "dead" ? (s.T % 2 == 0 ? .8 : -.8) : 0;
                uint a = (uint)(e.st == "dead" && e.dt > 40 ? 255 * (70 - e.dt) / 30 : 255), col = e.flash > 0 ? 0xff9080u : e.vuln > 0 ? 0xffe0b0u : 0xffffffu;
                Add("Sprites/" + e.type, FrameOf(e.type, clip, key), e.x + jx, e.y + e.stepV, 5, e.face < 0, (col << 8) | a);
                if (e.st != "dead" && e.hp < e.d.hp && e.d.mb == 0) { double bw = 24, by = e.y - 54 * e.d.s; Quad(e.x - bw / 2 - 1, by - 1, bw + 2, 4, 6, 0x100c14c0); Quad(e.x - bw / 2, by, bw * Math.Max(0, e.hp / e.d.hp), 2, 7, 0xd84838ff); }
                if (e.st == "tele") Quad(e.x - 1, e.y - 62 * e.d.s, 3, 5, 7, e.unb ? 0xff2010ffu : 0xffd040ffu);
            }
            var p = s.P; bool blink = p.inv > 0 && p.st != "dead" && p.st != "hurt" && s.T % 8 < 3 && s.CardT < 110;
            Add("Sprites/kai", playerFrame, p.x, p.y + p.stepV, 8, p.face < 0, blink ? 0xffffff80u : 0xffffffff);
            foreach (var b in r.blocks) if (!s.Done.Contains(b.id) && b.frame >= 0) Add(rt + "_x", b.frame, 0, r.top, b.type == "fake" ? 9 : 3);
            foreach (var q in s.Shots)
            {
                if (q.type == "arrow") { Quad(q.x - 7, q.y, 14, 1.5, 9, 0xd8c8a0ff); Quad(q.vx > 0 ? q.x + 5 : q.x - 7, q.y - 1, 3, 3.5, 9, 0xf0f0ffff); }
                else if (q.type == "ki") { Add("#ring", -1, q.x, q.y, 9, false, 0xa0d8ffff, 26, 26); Quad(q.x - 5, q.y - 5, 10, 10, 9, 0xe0f4ffff); }
                else if (q.type == "wave") Quad(q.x - 6, q.y - 8, 12, 14, 9, 0xe0b070c0);
                else if (q.type == "pot") Quad(q.x - 3, q.y - 3, 6, 6, 9, 0xe07030ff);
                else for (int i = 0; i < 5; i++) { double h = 5 + 5 * Math.Abs(Math.Sin(s.T * .2 + i * 1.7)); Quad(q.x - 16 + i * 7, q.y - h, 5, h, 9, i % 2 == 0 ? 0xff8030d0u : 0xffc040d0u); }
            }
            foreach (var q in parts) { double k = q.life / (double)q.max; uint a = (uint)(Math.Min(1, k * 1.6) * (q.col & 0xff)), c = (q.col & 0xffffff00) | a; if (q.ring) { double z = 2 * q.r * (1.15 - k); Add("#ring", -1, q.x, q.y, 10, false, c, z, z); } else Quad(q.x, q.y, q.size, q.size, 10, c); }
            for (int i = 0; i < 16; i++) { double t = s.T * (.25 + i % 5 * .06) + i * 211, ex = (i * 149 + Math.Sin(t * .03 + i) * 22 + t * .15) % (W + 20) - 10, ey = H - t % (H + 20); Quad(CamX + ex, CamY + ey, 1.5, 1, 10, 0xff9040a0); }
            Light(s);
        }

        readonly float[] lit = new float[LW * LH];
        void Glow(double x, double y, double r, double v)
        {
            double cx = (x - CamX) * LW / W, cy = (y - CamY) * LH / H, rr = r * LW / W; int x0 = Math.Max(0, (int)(cx - rr)), x1 = Math.Min(LW - 1, (int)(cx + rr)), y0 = Math.Max(0, (int)(cy - rr)), y1 = Math.Min(LH - 1, (int)(cy + rr));
            for (int j = y0; j <= y1; j++) for (int i = x0; i <= x1; i++) { double q = ((i + .5 - cx) * (i + .5 - cx) + (j + .5 - cy) * (j + .5 - cy)) / (rr * rr); if (q < 1) lit[j * LW + i] += (float)(v * (1 - q) * (1 - q)); }
        }
        void Light(Sim s)
        {
            Array.Clear(lit, 0, lit.Length); Glow(s.P.x, s.P.y - 24, 130, .75);
            foreach (var o in s.Room.objs) if (o.k == "L") Glow(o.x, o.y - 30, 110, 1 + .06 * Math.Sin(s.T * .13 + o.x)); else if (o.k == "K" || o.k == "A") Glow(o.x, o.y - 20, 70, .7);
            foreach (var e in s.E) if (e.type == "lanternghoul" && e.st != "dead") Glow(e.x, e.y - 22, 60, .8);
            foreach (var q in s.Shots) if (q.type != "arrow") Glow(q.x, q.y, 60, .8);
            double d = s.Room.dark * 255; for (int i = 0; i < Dark.Length; i++) Dark[i] = (byte)(d * (1 - Math.Min(1f, lit[i])));
        }
    }
}
