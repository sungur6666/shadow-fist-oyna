// Dövüş: hamle seçimi, iptaller, isabet, blok/savuş, kombo. Başlangıç stili (Temel Duruş) kuralları.
using System;
using System.Collections.Generic;

namespace ShadowFist.Core
{
    public class Shot { public double x, y, vx, vy, g, dmg, h = 4; public int life, cd; public string type; public bool mine; public HashSet<Enemy> hit = new HashSet<Enemy>(); }

    public partial class Sim
    {
        public int ComboHits, ComboT, ComboShow; bool instNew, finUsed; readonly Dictionary<string, int> cnt = new Dictionary<string, int>(); readonly List<string> hist = new List<string>();
        int exposed; string lastTag;

        void ResetCombo() { ComboHits = 0; ComboT = 0; instNew = false; finUsed = false; cnt.Clear(); hist.Clear(); }
        void EndCombo() { ComboHits = 0; ComboT = 0; }
        void TickCombo() { if (ComboHits > 0 && --ComboT <= 0) EndCombo(); }
        void ComboEnv(string kind) { if (ComboHits == 0) return; ComboHits++; ComboT = 95; int n; cnt.TryGetValue(kind, out n); cnt[kind] = n + 1; }
        void Register(MoveData m, bool proj, bool first)
        {
            if (ComboHits == 0) { bool inst0 = instNew; ResetCombo(); instNew = inst0; }
            ComboHits++; ComboT = 95; ComboShow = ComboHits; bool inst = proj ? first : instNew; if (!inst) return; if (!proj) instNew = false;
            hist.Add(m.id); int n; cnt.TryGetValue(m.id, out n); cnt[m.id] = n + 1; if (m.tag == "fin") finUsed = true;
        }
        double ComboScale(MoveData m)
        {
            if (m.tag == "fin") return 1; int n; if (!cnt.TryGetValue(m.id, out n)) n = 1;
            return Math.Max(.45, 1 - .05 * Math.Max(0, ComboHits - 4)) * (n > 2 ? Math.Pow(.75, n - 2) : 1);
        }

        static readonly Btn[] BufKeys = { Btn.Light, Btn.Heavy, Btn.Kick, Btn.Spec, Btn.Dodge, Btn.Heal, Btn.Jump };
        void Capture()
        {
            foreach (var k in BufKeys) if (IsPressed(k)) P.buf = new Buffered { k = k, u = IsHeld(Btn.U), d = IsHeld(Btn.D), t = 10 };
            if (IsPressed(Btn.Block)) P.blockQ = 8;
        }

        bool BranchReady()
        {
            var p = P; int n = hist.Count;
            return p.on && p.counter <= 0 && ComboHits > 0 && p.hitOK && (p.st == "atk" || p.chainT > 0) && p.lastMv == "l2_20" && n >= 2 && hist[n - 1] == "l2_20" && hist[n - 2] == "l1_20";
        }

        string PickMove(Buffered b)
        {
            var p = P; bool air = !p.on, u = b.u || IsHeld(Btn.U), d = b.d || IsHeld(Btn.D), chain = p.st == "atk" || p.chainT > 0;
            if (BranchReady()) { if (b.k == Btn.Kick && u) return "risingKnee"; if (b.k == Btn.Heavy && d) return "breakingPalm"; }
            if ((b.k == Btn.Light || b.k == Btn.Heavy || b.k == Btn.Kick) && p.counter > 0 && !air) return "counter20";
            switch (b.k)
            {
                case Btn.Light:
                    if (air) { if (u && !p.airUsed.Contains("a_up")) return "a_up"; return p.airChain >= 3 ? null : new[] { "a_l1", "a_l2", "a_l3" }[p.airChain]; }
                    if (!chain && p.running) return "run_p"; if (!chain && p.sinceDodge < 14) return "knee";
                    if (chain && p.lastMv == "l1_20") return "l2_20"; if (chain && p.lastMv == "l2_20") return "l3_20"; return "l1_20";
                case Btn.Heavy:
                    if (air) { string id = d ? "slam" : "a_hv"; return p.airUsed.Contains(id) ? null : id; }
                    if (ComboHits >= 5 && !finUsed) return "fin_20"; if (d) return "slam"; if (u) return "up_20"; if (chain && p.lastMv == "hv_20") return "hv2_20"; return "hv_20";
                case Btn.Kick:
                    if (air && p.runJump && !p.airUsed.Contains("a_fly")) return "a_fly"; if (air) return p.airUsed.Contains("a_kk") ? null : "a_kk";
                    if (p.running && !chain) return "slide"; if (u) return "hk"; if (d) return "low"; return chain && p.lastMv == "tm_k1" ? "tm_k2" : "tm_k1";
                case Btn.Spec: return air ? "ki" : "sp_20";
            }
            return null;
        }

        bool StartMove(string id)
        {
            var p = P; var m = Moves[id];
            if (m.cost > 0) { if (p.qi < m.cost) { Popup("İç enerji yetersiz: " + (int)p.qi + "/" + (int)m.cost, p.x, p.y - 50); p.buf = null; return false; } p.qi -= m.cost; }
            int ax = Axis; if (ax != 0) p.face = ax;
            p.st = "atk"; p.mv = id; p.stT = 0; p.hits = new HashSet<Enemy>(); p.hitOK = false; p.buf = null; p.su = m.su; p.fired = false; p.sub = 0; p.lastMv = id; p.chainT = 0; p.slamLanded = false; p.pendJump = 0;
            if (m.air > 0) { if (m.tag == "light" && id != "a_up") p.airChain++; else p.airUsed.Add(id); }
            if (id != "run_p") p.running = false;
            if (m.slam > 0 && p.on) { p.vy = -7.6; p.on = false; p.y -= 1; p.su = m.su + 5; }
            if (m.tag == "counter") p.counter = 0; if (m.charged > 0) DoShake(2 + p.chP * 3);
            instNew = true; Sfx("swing"); Fx("swing", p.x, p.y, id);
            foreach (var e in E) if (e.d.guard > 0 && e.st != "dead" && !e.air && !(e.down > 0) && e.stun <= 0 && Math.Abs(e.x - p.x) < 80 && Random() < .5) e.grd = 30;
            return true;
        }

        enum Act { Atk, Dodge, Block, Jump }
        static bool RowHas(string tag, string phase, Act a)
        {
            if (phase == "su" || phase == "ac") return false; bool hit = phase == "hit";
            switch (tag)
            {
                case "heavy": return hit ? a != Act.Block : a == Act.Dodge || a == Act.Block;
                case "counter": return hit ? a == Act.Atk || a == Act.Dodge : a != Act.Jump;
                case "spec": return hit ? a == Act.Dodge : a == Act.Dodge || a == Act.Block;
                case "fin": return !hit && a == Act.Dodge;
                default: return hit ? a != Act.Block : true; // light, kick
            }
        }
        bool Allowed(Player p, MoveData m, Act a)
        {
            if (m.slam > 0 && a != Act.Dodge) return false; string ph = p.stT < p.su ? "su" : p.stT < p.su + m.ac ? "ac" : "rc";
            return (p.hitOK && RowHas(m.tag, "hit", a)) || RowHas(m.tag, ph, a);
        }

        void AttackTick(Player p, int ax)
        {
            var m = Moves[p.mv]; var b = p.buf;
            if (b != null && b.k == Btn.Dodge)
            {
                if (Allowed(p, m, Act.Dodge)) { if (p.dodgeCd <= 0) { p.buf = null; StartDodge(ax); return; } }
                else { p.buf = null; AttackCore(p, m, ax); if (p.buf == null && p.st == "atk") p.buf = b; return; }
            }
            if (p.blockQ > 0 && p.on)
            {
                if (Allowed(p, m, Act.Block)) { p.blockQ = 0; p.st = "free"; p.mv = null; p.chainT = 14; return; }
                int q = p.blockQ; p.blockQ = 0; AttackCore(p, m, ax); if (p.st == "atk") p.blockQ = q; return;
            }
            AttackCore(p, m, ax);
        }
        void AttackCore(Player p, MoveData m, int ax)
        {
            p.stT++; int a0 = p.su, a1 = a0 + m.ac, end = a1 + m.rc;
            if (m.air > 0 && m.slam == 0 && p.on) { p.st = "free"; p.mv = null; p.chainT = 10; return; }
            if (m.slam > 0 && !p.slamLanded)
            {
                if (p.stT < a0) { if (p.vy > -.5) p.vy = -.5; } else if (p.on) { p.slamLanded = true; p.stT = a0; }
                else { p.vy = 11; p.stT = a0; foreach (var e in E) if (e.air && e.st != "dead" && Math.Abs(e.x - p.x) < 48 && e.y > p.y - 60 && e.y < p.y + 40) { e.vy = Math.Max(e.vy, 12); e.vx = (p.x + p.face * 14 - e.x) * .2; } }
            }
            if (m.mv != 0 && p.stT >= a0 - 2 && p.stT < a1) p.x += p.face * m.mv;
            else if (m.mv == 0 && p.on && p.stT <= a0 && m.rng > 0)
            {
                double gap = 1e9; foreach (var e in E) { if (e.st == "dead") continue; double dx = (e.x - p.x) * p.face; if (dx > 0 && dx < gap) gap = dx; }
                if (gap > m.rng - 10 && gap < m.rng + 30) p.x += p.face * Math.Min(2.4, gap - (m.rng - 10));
            }
            if (!p.on && m.slam == 0) p.x += ax * .9;
            if (p.stT >= a0 && p.stT < a1 && (m.slam == 0 || p.slamLanded))
            {
                if (m.proj > 0) { if (!p.fired) { p.fired = true; Shots.Add(new Shot { x = p.x + p.face * 16, y = p.y - 26, vx = p.face * 4.5, dmg = 26, mine = true, life = 70, type = "ki", h = 14 }); DoShake(4); } }
                else
                {
                    if (m.multi > 0) { int seg = Math.Min(m.multi - 1, (int)Math.Floor((p.stT - a0) / ((double)m.ac / m.multi))); if (seg != p.sub) { p.sub = seg; p.hits = new HashSet<Enemy>(); Sfx("swing"); } }
                    if (!p.fired) { p.fired = true; if (m.slam > 0) { Fx("ring", p.x, p.y - 2, "#ddccbb", m.aoe); Fx("dust", p.x, p.y, "", 12); DoShake(10); HitStop = Math.Max(HitStop, 6); Sfx("boom"); } }
                    var bx = HitBox(p, m);
                    foreach (var e in Scan(p, bx)) { p.hits.Add(e); Hit(e, m, m.multi == 0 || p.sub == m.multi - 1); }
                    if (p.stT == a0) HitBreak(bx, m);
                }
            }
            if (p.pendJump > 0 && --p.pendJump <= 0 && p.on) { Jump(p, -8.8); return; }
            var b = p.buf; bool recov = p.stT >= a1;
            if (p.blockQ > 0 && p.on && recov && m.slam == 0) { p.blockQ = 0; p.st = "free"; p.mv = null; p.chainT = 14; return; }
            if (b != null)
            {
                if (b.k == Btn.Dodge) { if (p.dodgeCd <= 0 && (recov || p.hitOK)) { p.buf = null; StartDodge(ax); return; } }
                else if (b.k == Btn.Jump)
                {
                    if (p.hitOK && (recov || m.launch > 0))
                    {
                        if (p.on) { p.buf = null; Jump(p, m.launch > 0 ? -8.8 : -8.4); return; }
                        if (p.dj && Has("g_dj")) { p.buf = null; p.dj = false; p.airChain = 0; p.airUsed.Clear(); Jump(p, -7.2); return; }
                    }
                }
                else if (b.k != Btn.Heal)
                {
                    bool busy = m.multi > 0 && !recov, atkKey = b.k == Btn.Light || b.k == Btn.Heavy || b.k == Btn.Kick;
                    bool noChain = p.mv.StartsWith("l3") || p.mv.StartsWith("hv2") || p.mv == "low" || p.mv == "slide" || p.mv == "a_l4";
                    bool can = !busy && (p.hitOK || (recov && atkKey && !noChain));
                    if (can && TryCharge(b)) return;
                    if (can) { string nx = PickMove(b); if (nx != null && nx != p.mv) { StartMove(nx); return; } }
                }
            }
            if (p.stT >= end) { p.st = "free"; p.mv = null; p.chainT = 14; }
        }

        void Consume(int ax)
        {
            var p = P; var b = p.buf; if (b == null) return;
            if (b.k == Btn.Jump)
            {
                if ((b.d || IsHeld(Btn.D)) && p.on && OnPlatOnly(p) && LadderAt(p, true) == null) { p.drop = 14; p.y += 2; p.on = false; p.buf = null; }
                else if (CanWallRun(p)) { p.buf = null; Jump(p, MV.WallRunVy); p.wallRunT = MV.WallRunFrames; p.airSpd = 0; }
                else if (p.on || p.coy > 0) { p.buf = null; Jump(p, MV.Jump); }
                else if (p.wallT > 0) { p.buf = null; WallJump(p); }
                else if (p.dj && Has("g_dj")) { p.buf = null; p.dj = false; p.airChain = 0; p.airUsed.Clear(); Fx("ring", p.x, p.y, "#b8b0a0", 12); Jump(p, -7.2); }
                return;
            }
            if (b.k == Btn.Dodge) { if (p.dodgeCd <= 0) { p.buf = null; StartDodge(ax); } return; }
            if (b.k == Btn.Heal) { p.buf = null; if (p.pot > 0 && p.hp < MaxHp && p.on) { p.st = "heal"; p.stT = 40; Sfx("heal"); } return; }
            if (TryCharge(b)) return;
            string id = PickMove(b); p.buf = null; if (id != null) StartMove(id);
        }

        bool TryCharge(Buffered b)
        {
            var p = P; bool ok = (b.k == Btn.Heavy || b.k == Btn.Kick) && p.on && !b.u && !b.d && !IsHeld(Btn.U) && !IsHeld(Btn.D) && IsHeld(b.k) && !(p.counter > 0) && !p.running && !p.crouch && !(p.sinceDodge < 14);
            if (!ok) return false; if (p.st == "atk") { p.mv = null; p.chainT = 14; }
            p.buf = null; p.st = "charge"; p.chK = b.k; p.chT = 0; p.chB = b; p.chP = 0; return true;
        }
        void ChargeTick(Player p, int ax)
        {
            const int CMin = 10, CFull = 30, CMax = 70; p.chT++; if (p.chainT > 0) p.chainT++; if (ComboHits > 0) ComboT++; if (ax != 0) p.face = ax;
            if (p.buf != null && (p.buf.k == Btn.Dodge || p.buf.k == Btn.Jump)) { p.st = "free"; return; }
            if (p.chT == CFull) { Fx("ring", p.x, p.y - 22, "#ffd27a", 20); Sfx("bell"); DoShake(2); }
            if (IsHeld(p.chK) && p.chT < CMax) return;
            if (p.chT < CMin) { p.st = "free"; string id = PickMove(p.chB); if (id != null && StartMove(id)) p.su = Math.Max(2, p.su - p.chT); }
            else { p.chP = Math.Min(1, (p.chT - CMin) / (double)(CFull - CMin)); StartMove(p.chK == Btn.Heavy ? "hpunch" : "hkick"); }
        }

        // ---------------- isabet ----------------
        public static Box HurtBox(Enemy e) { double s = e.d.s; return e.down > 0 || e.st == "dead" ? new Box { x1 = e.x - 14 * s, x2 = e.x + 14 * s, y1 = e.y - 12, y2 = e.y } : new Box { x1 = e.x - 8 * s, x2 = e.x + 8 * s, y1 = e.y - 40 * s, y2 = e.y }; }
        static Box HitBox(Player p, MoveData m)
        {
            if (m.aoe > 0) return new Box { x1 = p.x - m.aoe, x2 = p.x + m.aoe, y1 = p.y - (m.slam > 0 ? 66 : m.aoe * .8), y2 = p.y + 8 };
            double a = m.both > 0 ? p.x - p.face * m.rng * .8 : p.x - p.face * 6, b = p.x + p.face * m.rng; return new Box { x1 = Math.Min(a, b), x2 = Math.Max(a, b), y1 = p.y + m.y1, y2 = p.y + m.y2 };
        }
        List<Enemy> Scan(Player p, Box b) { var o = new List<Enemy>(); foreach (var e in E) { if (e.st == "dead" || p.hits.Contains(e)) continue; var h = HurtBox(e); if (!(h.x2 < b.x1 || h.x1 > b.x2 || h.y2 < b.y1 || h.y1 > b.y2)) o.Add(e); } return o; }

        bool Hit(Enemy e, MoveData m, bool last, Shot shot = null)
        {
            if (e.poiseMax < 0) e.poise = e.poiseMax = e.d.mb > 0 ? 40 : e.type == "brute" || e.type == "shield" ? 26 : 0;
            bool busy = (e.st == "tele" || e.st == "act") && e.poise > 0 && (m.tag == "light" || m.tag == "kick") && m.charged == 0;
            string st = e.st; int tele = e.tele, stT = e.stT, face = e.face; double x = e.x, vx = e.vx; bool hit = e.hit, unb = e.unb;
            if (!HitCore(e, m, last, shot)) return false; if (!busy || e.st == "dead" || e.hp <= 0) return true;
            e.poise -= Math.Max(4, m.dmg); e.poiseT = 180;
            if (e.poise > 0) { e.st = st; e.tele = tele; e.stT = stT; e.face = face; e.x = x; e.vx = vx; e.hit = hit; e.unb = unb; e.stun = 0; e.down = 0; e.air = false; e.on = true; Popup("DAYANDI", e.x, e.y - 60); }
            else { e.poise = 0; e.st = "chase"; e.tele = 0; e.stun = Math.Max(e.stun, 55); e.vuln = 55; Popup("DENGE BOZULDU", e.x, e.y - 64); Sfx("gbreak"); DoShake(5); }
            return true;
        }

        bool HitCore(Enemy e, MoveData m, bool last, Shot shot)
        {
            var p = P; var d = e.d; int dir = shot != null ? Sign(shot.vx) : Sign(e.x - p.x) != 0 ? Sign(e.x - p.x) : p.face; bool grounded = !e.air && !(e.down > 0);
            bool strong = m.gb > 0 || m.tag == "heavy" || m.tag == "fin" || m.tag == "counter" || m.tag == "spec" || m.charged > 0 || m.slam > 0;
            // art arda dürtülen düşman hafif vuruşu karşılar
            if (e.tguard > 0 && e.stun <= 0 && !e.air && ComboHits == 0 && e.st != "dead" && e.st != "act" && !strong)
            {
                e.tguard = 0; e.face = -dir; Sfx("block"); HitStop = Math.Max(HitStop, 4); Fx("guard", e.x - dir * 8, e.y - 26); Popup("KARŞILADI", e.x, e.y - 52); if (TokenFree()) { e.st = "tele"; e.tele = 10; e.rip = true; e.hit = false; } return false;
            }
            bool counter = (e.st == "act" || e.st == "tele") && m.tag != "counter", free = e.stun <= 0 && !e.air && ComboHits == 0; int hs0 = HitStop;
            if (d.shield > 0 && grounded && e.stun <= 0 && e.st != "act" && e.face == -dir && !(m.gb > 0 || m.ab > 0 || m.slam > 0 || m.spike > 0 || m.charged > 0 || m.tag == "fin" || m.tag == "counter")) { Sfx("clang"); HitStop = Math.Max(HitStop, 4); Popup("KALKAN!", e.x, e.y - 52); p.x -= dir * 3; return false; }
            if (d.guard > 0 && e.grd > 0 && grounded && e.stun <= 0)
            {
                if (m.gb > 0 || m.tag == "fin" || m.tag == "counter") { e.grd = 0; Popup("SAVUNMA KIRILDI", e.x, e.y - 58); Sfx("parry"); }
                else { Sfx("block"); HitStop = 5; Fx("guard", e.x - dir * 8, e.y - 26); Popup("Karşılandı!", e.x, e.y - 52); e.grd = 0; e.face = -dir; e.st = "tele"; e.tele = 9; e.rip = true; e.hit = false; return false; }
            }
            double mul = counter ? 1.15 : 1; bool stag = true;
            if (e.armor > 0) { if (m.ab > 0) { e.armor = 0; Popup("ZIRH KIRILDI", e.x, e.y - 58); Sfx("boom"); } else { mul *= .4; stag = false; } }
            if (e.vuln > 0) mul *= 1.5;
            Register(m, shot != null, shot != null && shot.hit.Count == 1);
            double dmg = (shot != null ? shot.dmg : m.dmg) * (m.charged > 0 ? 1 + p.chP * .6 : 1) * mul * ComboScale(m);
            e.hp -= dmg; e.flash = 2;
            if (d.mb > 0)
            {
                if (!e.air) { e.mbp -= Math.Max(6, dmg); if (e.mbp > 0) stag = false; else { e.mbp = 70; Popup("SENDELEDİ!", e.x, e.y - 70); } }
                if (!e.rage && e.hp > 0 && e.hp < d.hp / 2) { e.rage = true; e.cdMax = JsRound(d.cd * .6); e.spd = d.spd * 1.2; e.teleMax = JsRound(d.tele * .8); Popup("ÖFKELENDİ!", e.x, e.y - 80); DoShake(6); Sfx("boom"); }
            }
            double dec = Math.Max(.45, 1 - .07 * e.jug), kb = last && m.lastKb != 0 ? m.lastKb : m.kb, lift = last && m.lastLift != 0 ? m.lastLift : m.lift, stun = m.stun > 0 ? m.stun : 16;
            if (stag)
            {
                e.st = "chase"; e.tele = 0; e.rip = false; e.grd = 0; e.wallOk = m.wall > 0 || e.air || lift > 0;
                if (m.spike > 0 && e.air) { e.vy = 9.5; e.vx = dir; e.spiked = true; e.jug++; }
                else if (lift > 0) { e.air = true; e.down = 0; e.vy = -lift * dec; e.vx = dir * (kb != 0 ? kb : .5) * (m.aoe > 0 ? .35 : 1); e.jug++; e.on = false; e.y -= 1; }
                else if (e.air) { e.vy = Math.Min(e.vy, -2.9 * dec); e.vx = dir * Math.Min(.7, kb * .22); e.jug++; }
                else if (m.trip > 0 && grounded) { e.air = true; e.vy = -3.2; e.vx = dir * .8; e.jug++; e.on = false; e.y -= 1; }
                else if (e.down > 0) e.down = Math.Max(e.down, 20);
                else { e.stun = Math.Max(e.stun, stun * Math.Max(.5, 1 - .035 * ComboHits)); e.vx = dir * kb; }
                if (d.fly > 0) { e.air = false; e.vy = lift > 0 ? -lift * .6 : 0; e.stun = Math.Max(e.stun, stun * .8); e.vx = dir * Math.Max(Math.Abs(kb), 1.5); }
            }
            int mhs = m.hs > 0 ? m.hs : 3; bool fin = m.tag == "fin" || m.charged > 0 || m.slam > 0, heavy = m.tag == "heavy" || m.tag == "counter" || mhs >= 7; int cap = fin ? 11 : heavy ? 8 : 4;
            HitStop = Math.Max(hs0, Math.Min(mhs, cap)); DoShake(mhs > 5 ? 5 : 2); Sfx(m.sfx == "boom" ? "heavy" : m.sfx);
            Fx(heavy || fin ? "hitbig" : "hit", e.x - dir * 6, e.y - 24 * d.s, "", dir); Fx("num", e.x, e.y - 44 * d.s, JsRound(dmg).ToString());
            p.qi = Math.Min(MaxQi, p.qi + m.qi); p.hitOK = true; if (!p.on && p.st == "atk" && m.slam == 0) p.vy = Math.Min(p.vy, -1.6);
            if (free && m.tag == "light" && (e.type == "grunt" || e.type == "spear" || e.type == "counter" || e.type == "shield")) { if (++e.tpoke >= 2) { e.tguard = 90; e.tpoke = 0; } }
            bool killed = e.hp <= 0; if (killed) KillEnemy(e);
            // vuruş donması kademesi
            double tk; int ths = m.multi > 0 && !fin0(m) ? 2 : fin0(m) ? 12 : m.tag == "counter" ? 10 : m.slam > 0 || m.spike > 0 ? 9 : m.launch > 0 || m.lift > 5 ? 7 : m.tag == "heavy" || mhs >= 7 ? 8 : m.tag == "kick" ? 5 : 4;
            tk = m.multi > 0 && !fin0(m) ? .5 : fin0(m) ? 1.5 : m.tag == "counter" || m.slam > 0 || m.spike > 0 ? 1.3 : m.launch > 0 || m.lift > 5 ? 1.1 : m.tag == "heavy" || mhs >= 7 ? 1.2 : m.tag == "kick" ? .8 : .6;
            if (counter) { ths += 3; Popup("KARŞI VURUŞ!", e.x, e.y - 70); } if (killed) ths += 4; if (d.mb > 0) ths = Math.Min(ths, 9); HitStop = Math.Max(HitStop, ths);
            e.hitT = JsRound(8 + 6 * tk); e.hitDir = dir; if (e.face == dir) e.turnT = 10;
            lastTag = m.tag; return true;
        }
        static bool fin0(MoveData m) => m.tag == "fin" || m.charged > 0;

        // ---------------- savunma ----------------
        bool PlayerOpen() { var p = P; if (p.st == "dead") return false; if (exposed > 0 || p.st == "dstun" || p.st == "heal") return true; if (p.st == "atk") { var m = Moves[p.mv]; return !p.hitOK && p.stT >= p.su + m.ac + 2; } return false; }

        void BlockTick(Player p, int ax, double sp, bool atkBuf)
        {
            bool want = IsHeld(Btn.Block) && p.on && p.blockCd <= 0 && !atkBuf;
            if (want)
            {
                if (p.st != "block")
                {
                    p.st = "block"; p.blockT = 0; p.blockAt = T; p.pHist.RemoveAll(t => T - t >= 45); p.pHist.Add(T); if (p.pHist.Count >= 3 && p.pTired <= 0) { p.pTired = 40; p.pHist.Clear(); }
                }
                else p.blockT++;
                if (ax != 0) p.x += ax * sp * .35; return;
            }
            if (p.st == "block") p.blockCd = atkBuf ? 0 : 4; p.st = "free"; p.blockT = 99;
        }

        /// "" = isabet yok; aksi halde hit / block / parry / fail / reflect
        string HurtPlayer(double dmg, double fx, double kb, Enemy src, bool unb = false, Shot proj = null)
        {
            var p = P; if (p.st == "dead") return ""; int sg = Sign(fx - p.x);
            if (p.dodgeI > 0) { if (src != null && p.st == "dodge" && !p.pdUsed && p.dur - p.stT <= 7) { p.pdUsed = true; Slow = 28; p.counter = Math.Max(p.counter, 50); p.qi = Math.Min(MaxQi, p.qi + 10); Popup("KUSURSUZ KAÇIŞ", p.x, p.y - 56); Fx("ring", p.x, p.y - 20, "#bbddff", 26); Sfx("pdodge"); } return ""; }
            if (p.inv > 0) return ""; bool front = sg == p.face || Math.Abs(fx - p.x) < 4; int dir = sg != 0 ? sg : p.face;
            if (p.st == "block" && front)
            {
                if (unb) { Popup("BLOKLANAMAZ!", p.x, p.y - 62); p.guard = Math.Max(0, p.guard - 40); p.guardT = T; }
                else
                {
                    bool late = src != null && src.st == "act" && src.actAt >= 0 && p.blockAt > src.actAt; int w = p.pTired > 0 ? 0 : 6;
                    if (!late && p.blockT < w) return ParryOk(p, src, dir, proj);
                    if (late || p.blockT < w + 6)
                    {
                        p.hp -= dmg * .6; p.guard = Math.Max(0, p.guard - 30); p.guardT = T; p.st = "dstun"; p.dk = "pfail"; p.stT = 18; p.vx = -dir * 2.2; p.mv = null; exposed = 26; Sfx("pfail"); HitStop = Math.Max(HitStop, 5); DoShake(5);
                        Popup(late ? "GEÇ!" : p.pTired > 0 ? "YORGUN!" : "ERKEN!", p.x, p.y - 56); EndCombo(); if (p.hp <= 0) KillPlayer(); return "fail";
                    }
                    p.hp -= dmg * .25; p.guard -= 12 + dmg * 1.2; p.guardT = T; p.x -= dir * kb * .8; if (src != null) src.vx = dir * 1.2; p.blockHit = 10; HitStop = Math.Max(HitStop, 4); DoShake(2); Sfx("block"); Fx("guard", p.x + dir * 10, p.y - 26);
                    if (p.hp <= 0) { KillPlayer(); return "block"; }
                    if (p.guard <= 0) { p.guard = 0; p.guardT = T + 50; p.st = "dstun"; p.dk = "gbreak"; p.stT = 50; p.vx = -dir * 2; p.mv = null; exposed = 50; Sfx("gbreak"); DoShake(7); HitStop = Math.Max(HitStop, 8); Popup("SAVUNMA KIRILDI", p.x, p.y - 60); EndCombo(); }
                    return "block";
                }
            }
            p.hp -= dmg; Sfx("hurt"); HitStop = Math.Max(HitStop, 5); DoShake(6); p.st = "hurt"; p.mv = null; p.stT = 16; p.vx = -(sg != 0 ? sg : 1) * kb; p.vy = -2; p.on = false; p.inv = 40; p.pendJump = 0; Fx("sparks", p.x, p.y - 26, "#cc2222", 10); EndCombo();
            if (p.hp <= 0) KillPlayer(); return "hit";
        }

        string ParryOk(Player p, Enemy e, int dir, Shot proj)
        {
            p.face = dir; Sfx("parry"); HitStop = Math.Max(HitStop, 10); DoShake(4); Fx("parry", p.x + dir * 12, p.y - 26); p.qi = Math.Min(MaxQi, p.qi + 15); p.counter = 80; p.blockCd = 0; p.parryAnim = 14; p.guard = Math.Min(100, p.guard + 25); p.pHist.Clear();
            if (ComboHits > 0) ComboT = Math.Min(95, ComboT + 45); if (proj != null) { Popup("YANSITILDI!", p.x, p.y - 50); Sfx("reflect"); return "reflect"; }
            Popup("KUSURSUZ SAVUŞ!", p.x, p.y - 50); if (e == null) return "parry";
            e.st = "chase"; e.tele = 0; e.rip = false; e.unb = false; e.cd = Math.Max(e.cd, 20);
            switch (e.d.pr)
            {
                case "trip": e.air = true; e.on = false; e.y -= 1; e.vy = -3.6; e.vx = e.face * 1.8; e.jug++; e.vuln = 60; Popup("DEVRİLDİ", e.x, e.y - 64); break;
                case "disarm": e.stun = 75; e.vx = -e.face * 1.5; e.vuln = 75; e.disarm = 240; Popup("SİLAHSIZ!", e.x, e.y - 64); break;
                case "crack": e.stun = 45; e.vx = -e.face; e.vuln = 45; e.armor = 0; Popup("ZIRH ÇATLADI", e.x, e.y - 64); break;
                default: e.stun = 55; e.vx = -e.face * 2.5; e.vuln = 55; Popup("GERİ SEKTİ", e.x, e.y - 64); break;
            }
            return "parry";
        }

        void KillPlayer() { P.hp = 0; P.st = "dead"; P.stT = 0; Sfx("die"); HitStop = 14; }

        // ---------------- mermiler ----------------
        void UpdateShots()
        {
            var p = P;
            for (int i = 0; i < Shots.Count; i++)
            {
                var q = Shots[i]; q.life--;
                if (q.type == "pot")
                {
                    q.x += q.vx; q.vy += q.g; q.y += q.vy;
                    if (!(SolidAt(q.x, q.y) || (q.vy > 0 && SupportAt(q.x, q.y)) || (Math.Abs(q.x - p.x) < 9 && Math.Abs(q.y - (p.y - 18)) < 20) || q.y > Room.bottom)) continue;
                    q.life = 0; DoShake(4); Sfx("boom"); Fx("ring", q.x, q.y - 4, "#ff8030", 26); if (Math.Abs(p.x - q.x) < 30 && Math.Abs(p.y - 18 - q.y) < 32) HurtPlayer(q.dmg, q.x, 4, null);
                    double gy = FloorBelow(q.x, q.y - 8); if (gy < q.y + 30) Shots.Add(new Shot { type = "fire", x = q.x, y = gy, life = 110, dmg = 6 }); continue;
                }
                if (q.type == "fire") { if (q.cd > 0) q.cd--; if (q.cd <= 0 && p.on && Math.Abs(p.x - q.x) < 20 && Math.Abs(p.y - q.y) < 6) { HurtPlayer(q.dmg, q.x, 1.5, null); q.cd = 40; } continue; }
                q.x += q.vx;
                if (!q.mine)
                {
                    bool ok = q.type == "wave" ? p.y > q.y - 10 : Math.Abs(q.y - (p.y - (p.st == "slide" ? 6 : p.crouch ? 13 : 22))) < q.h + (p.st == "slide" ? 6 : p.crouch ? 10 : 16);
                    if (Math.Abs(q.x - p.x) < 8 && ok) { string r = HurtPlayer(q.dmg, q.x - Sign(q.vx) * 2, 3, null, q.type == "wave", q); if (r == "reflect") { q.mine = true; q.vx *= -1.5; q.dmg *= 1.5; q.life = 90; } else if (r != "") q.life = 0; }
                }
                else foreach (var e in E) { if (e.st == "dead" || q.hit.Contains(e)) continue; if (Math.Abs(q.x - e.x) < 14 * e.d.s && Math.Abs(q.y - (e.y - 22 * e.d.s)) < 32) { q.hit.Add(e); Hit(e, KiHit, true, q); } }
            }
            Shots.RemoveAll(q => !(q.life > 0 && q.x > 0 && q.x < Room.w));
        }
        static readonly MoveData KiHit = new MoveData { id = "ki_hit", name = "Ki Dalgası", tag = "spec", kind = "palm", sfx = "heavy", kb = 5, stun = 26, hs = 6 };
    }
}
