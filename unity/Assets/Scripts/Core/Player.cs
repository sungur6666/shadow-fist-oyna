// Kai'nin hareketi. Değerler ve işlem sırası web oyunundaki MV / Move / updPlayer ile aynıdır.
using System;
using System.Collections.Generic;

namespace ShadowFist.Core
{
    public class Body { public double x, y, vx, vy; public bool on = true; public int face = 1, drop; }

    public class Player : Body
    {
        public string st = "free", mv, lastMv, dk = "step"; public int stT;
        public double hp, qi, guard = 100, cy, cK, chP; public int pot;
        public LadderData lad; public Edge edge;
        public HashSet<Enemy> hits = new HashSet<Enemy>(); public bool hitOK, fired, slamLanded;
        public Buffered buf; public int blockQ, chainT, su, sub, pendJump, airChain; public HashSet<string> airUsed = new HashSet<string>();
        public int blockT = 99, blockCd, guardT = -999, pTired, blockAt = -99, parryAnim, blockHit; public List<int> pHist = new List<int>();
        public bool airDash, dj = true, running, runJump, jumpCut, jumpSeen, crouch, wet, wallSl, pdUsed, lsl;
        public int wall, lastWall, wallT, wallRunT, wjLock, ledgeCd, walkOff, skid, coy, land, ladderExit, inv, counter, sinceDodge = 99, t;
        public int dur = 13, dodgeI, dodgeCd, dodgeDir = 1; public double dspd = 5.2;
        public double rs = 2, airSpd, sv, stepV, safeX, safeY, prevY, prevHead, lsv, climbT;
        public int cT, cDur, vT, vDur, uH, dH; public double c0x, c0y, c1x, c1y, v0x, v0y, v1x, v1y, vTop;
        public Btn chK; public int chT; public Buffered chB;
    }

    public partial class Sim
    {
        static class MV
        {
            public const double Walk = 2, Run = 3.3, RunAcc = .28, RunDec = .35, Jump = -8.4, JumpCut = .5, ApexBand = 1.3, ApexGrav = .55, Grav = .5, FallGrav = .58, MaxFall = 11,
                WallSlide = 1.3, WallJumpVy = -8.2, WallJumpVx = 4.4, AirDrag = .9, LadderUp = 1.7, LadderDown = 2.4, LadderSnap = .35, WaterSpd = .6, WaterGrav = .55, WaterFall = 3,
                SlideSpd = 1.35, SlideDecay = .95, SlideMin = 1.4, Mantle = 17, Corner = 5, StandH = 38, SlideH = 16, CrouchH = 28, CrouchSpd = .45,
                ReachX = 7, ReachUp = 6, ReachDown = 9, HangY = 36, BackVy = -7.6, BackVx = 4, VaultMaxH = 50, VaultReach = 12, VaultArc = 12, WallRunVy = -10.4, WallRunMin = 56;
            public const int Skid = 8, Coyote = 6, WallCoyote = 8, WallLock = 10, SlideDur = 24, Climb = 17, ClimbFast = 11, DropCd = 16, VaultDur = 16, WallRunFrames = 14;
        }

        void UpdatePlayer()
        {
            var p = P; p.t++; if (p.ladderExit > 0) p.ladderExit--;
            if (p.st != "block" && T - p.guardT > 50) p.guard = Math.Min(100, p.guard + .6);
            Dec(ref p.pTired); Dec(ref p.parryAnim); Dec(ref p.blockHit); if (exposed > 0) exposed--;
            Dec(ref p.inv); Dec(ref p.dodgeI); Dec(ref p.dodgeCd); Dec(ref p.blockCd); Dec(ref p.counter); Dec(ref p.drop); Dec(ref p.chainT); Dec(ref p.land); Dec(ref p.blockQ); Dec(ref p.skid); Dec(ref p.wjLock); Dec(ref p.ledgeCd); Dec(ref p.wallRunT); Dec(ref p.walkOff);
            p.sinceDodge++;
            if (p.buf != null)
            {
                bool keep = (p.st == "atk" || p.st == "dodge" || p.st == "hurt" || p.st == "charge") && p.buf.k != Btn.Heal && ++p.buf.age < 30;
                if (!keep && --p.buf.t < 0) p.buf = null;
            }
            const double sp = 2.0; int ax = Axis;
            if (p.st == "dead") { p.stT++; p.vy = Math.Min(11, p.vy + .5); p.y += p.vy; Land(p); return; }
            switch (p.st)
            {
                case "hurt": p.stT--; p.x += p.vx; p.vx *= .85; if (p.stT <= 0) p.st = "free"; break;
                case "dodge": DodgeTick(p); break;
                case "slide": SlideTick(p); break;
                case "ledge": LedgeTick(p, ax); break;
                case "ladder": LadderTick(p, ax); break;
                case "climb": ClimbTick(p); break;
                case "vault": VaultTick(p); break;
                case "dstun": p.stT--; p.x += p.vx; p.vx *= .82; if (p.stT <= 0) p.st = "free"; break;
                case "heal": p.stT--; if (p.stT <= 0) { p.hp = Math.Min(MaxHp, p.hp + 45); p.pot--; p.st = "free"; Fx("sparks", p.x, p.y - 30, "#66ff88", 14); } break;
                case "atk": AttackTick(p, ax); break;
                case "charge": ChargeTick(p, ax); break;
                default:
                    bool atkBuf = p.buf != null && p.buf.k != Btn.Jump && p.buf.k != Btn.Heal;
                    BlockTick(p, ax, sp, atkBuf);
                    if (p.st == "free" && !LadderTry(p)) { Free(p, ax, sp); if (p.st == "free") Consume(ax); } else { p.running = false; p.rs = sp; }
                    break;
            }
            bool fr = p.st == "ledge" || p.st == "climb" || p.st == "vault" || p.st == "ladder";
            if (!fr && p.st != "slide" && p.st != "dodge" && p.st != "hurt" && p.st != "dstun") { if (!p.on && Math.Abs(p.vx) > .05) { p.x += p.vx; p.vx *= MV.AirDrag; } else if (p.on) p.vx = 0; }
            double pv = p.vy; bool wo = p.on;
            if (!fr) { if (p.st != "dodge" || p.dk == "roll") Gravity(p); Collide(p); if (!Grab(p, ax)) WallTick(p, ax); }
            if (wo && !p.on && p.vy >= 0 && p.st != "slide") { p.airSpd = p.running ? p.rs : 0; p.runJump = false; p.walkOff = p.running ? 0 : 18; }
            if (p.on && !wo && pv > 3) { p.land = 8; Fx("dust", p.x, p.y, "", 4); Sfx("step"); }
            if (p.on) { p.dj = true; p.airDash = false; p.coy = MV.Coyote; p.runJump = false; p.airSpd = 0; p.vx = 0; p.airChain = 0; p.airUsed.Clear(); SafeSpot(p); } else if (p.coy > 0) p.coy--;
            if (p.stepV > 0) p.stepV = p.stepV > .6 ? p.stepV * .74 : 0;
            Hazards(p); p.x = Clamp(p.x, 4, Room.w - 4);
            if (p.qi < MaxQi && p.st == "free") p.qi = Math.Min(MaxQi, p.qi + .012);
        }
        static void Dec(ref int v) { if (v > 0) v--; }

        void SafeSpot(Player p)
        {
            if (!(p.on && p.st == "free" && SupportAt(p.x - 12, p.y) && SupportAt(p.x + 12, p.y))) return;
            foreach (var s in Room.spikes) if (Math.Abs((s.x1 + s.x2) / 2 - p.x) < (s.x2 - s.x1) / 2 + 30) return;
            p.safeX = p.x; p.safeY = p.y;
        }

        void Jump(Player p, double v) { p.airSpd = p.running ? p.rs : 0; p.runJump = p.running; p.jumpCut = true; p.jumpSeen = false; p.vy = v; p.on = false; p.coy = 0; p.st = "free"; p.mv = null; Sfx("jump"); }

        // ---- kenara tutunma ----
        bool Grab(Player p, int ax)
        {
            if (p.on || p.st != "free" || p.vy < -1 || p.ledgeCd > 0) return false; bool wo = p.walkOff > 0;
            foreach (var e in edges)
            {
                double hx = e.x + e.side * MV.ReachX; if (Math.Abs(p.x - hx) > (wo ? 16 : MV.ReachX)) continue; double hy = p.y - MV.HangY;
                if (wo) { if (p.y < e.y + 2 || hy > e.y + MV.ReachDown || (p.x - e.x) * e.side < -2) continue; } else if (hy < e.y - MV.ReachUp || hy > e.y + MV.ReachDown) continue;
                if (p.face != -e.side && ax != -e.side && !wo) continue;
                if (SolidAt(e.x - e.side * 6, e.y - 24) || SolidAt(hx, e.y - 4) || SolidAt(hx, e.y + MV.HangY - 1)) continue;
                p.st = "ledge"; p.stT = 0; p.edge = e; p.x = hx; p.y = e.y + MV.HangY; p.vy = 0; p.vx = 0; p.face = -e.side; p.wall = 0; p.wallSl = false; p.airSpd = 0; p.dj = true; p.airDash = false; Sfx("grab"); return true;
            }
            return false;
        }
        void LedgeTick(Player p, int ax)
        {
            var e = p.edge; var b = p.buf; p.vy = 0; p.stT++; bool jump = b != null && b.k == Btn.Jump;
            if (jump && ax == e.side) { p.buf = null; p.st = "free"; p.vy = MV.BackVy; p.vx = e.side * MV.BackVx; p.face = e.side; p.wjLock = 8; p.ledgeCd = 14; p.jumpCut = false; Sfx("jump"); return; }
            if (jump || IsPressed(Btn.U) || (IsHeld(Btn.U) && p.stT > 4)) { p.buf = null; p.st = "climb"; p.cT = 0; p.cDur = IsHeld(Btn.Run) ? MV.ClimbFast : MV.Climb; p.c0x = p.x; p.c0y = p.y; p.c1x = e.x - e.side * 9; p.c1y = e.y; Sfx("climb"); return; }
            if (IsPressed(Btn.D) || (b != null && b.k == Btn.Dodge)) { p.buf = null; p.st = "free"; p.ledgeCd = MV.DropCd; p.y += 2; }
        }
        static double Ease(double x) => x < .5 ? 2 * x * x : 1 - Math.Pow(-2 * x + 2, 2) / 2;
        void ClimbTick(Player p)
        {
            p.cT++; double k = Math.Min(1, (double)p.cT / p.cDur), kv = Math.Min(1, k / .65), kh = Math.Max(0, (k - .45) / .55);
            p.x = p.c0x + (p.c1x - p.c0x) * Ease(kh); p.y = p.c0y + (p.c1y - p.c0y) * Ease(kv); p.vy = 0; p.cK = k;
            if (k >= 1) { p.st = "free"; p.x = p.c1x; p.y = p.c1y; p.on = true; p.land = 4; p.running = IsHeld(Btn.Run) && Axis != 0; }
        }

        // ---- engel aşma ----
        void TryVault(Player p, int ax)
        {
            if (!p.on || !p.running || ax == 0) return;
            foreach (var r in Rects)
            {
                double h = r.y2 - r.y1, w = r.x2 - r.x1; if (h > MV.VaultMaxH || w > 40 || Math.Abs(r.y2 - p.y) > 2) continue;
                double qx = (r.x1 + r.x2) / 2, d = (qx - p.x) * ax - (w / 2 + 6); if (d < 0 || d > MV.VaultReach) continue;
                if (SolidAt(qx + ax * (w / 2 + 14), p.y - 10) || SolidAt(qx, r.y1 - 30)) continue;
                p.st = "vault"; p.vT = 0; p.vDur = MV.VaultDur; p.v0x = p.x; p.v0y = p.y; p.v1x = qx + ax * (w / 2 + 12); p.v1y = p.y; p.vTop = r.y1 - MV.VaultArc; p.face = ax; Sfx("vault"); return;
            }
        }
        void VaultTick(Player p)
        {
            p.vT++; double k = Math.Min(1, (double)p.vT / p.vDur); p.x = p.v0x + (p.v1x - p.v0x) * k; p.y = p.v0y + (p.v1y - p.v0y) * k - (p.v0y - p.vTop) * Math.Sin(k * Math.PI); p.vy = 0; p.cK = k;
            if (k >= 1) { p.st = "free"; p.y = p.v1y; p.x = p.v1x; p.land = 3; }
        }

        // ---- yürüme / koşma ----
        static double Height(Player p) => p.st == "slide" ? MV.SlideH : p.crouch ? MV.CrouchH : MV.StandH;
        bool BlockedAbove(Player p) { foreach (var r in Rects) if (p.x > r.x1 - 6 && p.x < r.x2 + 6 && p.y - MV.StandH < r.y2 && p.y > r.y1 + 1) return true; return false; }
        void Free(Player p, int ax, double sp)
        {
            bool runHeld = IsHeld(Btn.Run) && ax != 0;
            if (p.on)
            {
                if (runHeld) { if (p.running && ax != p.face && p.rs > 3) { p.skid = MV.Skid; p.rs = sp; Fx("dust", p.x + p.face * 4, p.y, "", 5); } p.rs = Math.Min(MV.Run, Math.Max(p.rs, sp) + MV.RunAcc); }
                else p.rs = Math.Max(sp, p.rs - MV.RunDec);
                p.running = runHeld && p.rs > 2.9 && !(p.skid > 0);
            }
            bool low = p.on && p.crouch && BlockedAbove(p); p.crouch = p.on && (low || (IsHeld(Btn.D) && !p.running)); if (p.crouch) { p.running = false; p.rs = sp; }
            double spd = p.on ? (runHeld ? p.rs : sp) : Math.Max(sp, p.airSpd); bool wet = InWater(p); if (wet) { spd *= MV.WaterSpd; if (!p.wet) Fx("sparks", p.x, p.y - 6, "#88aacc", 8); }
            p.wet = wet;
            if (p.skid > 0) spd *= .4; if (p.wjLock > 0) spd *= .3; if (p.crouch) spd = sp * MV.CrouchSpd * (wet ? MV.WaterSpd : 1);
            if (ax != 0) { p.x += ax * spd; if (!(p.wjLock > 0)) p.face = ax; }
            if (p.on && IsPressed(Btn.D) && p.running && ax != 0) { p.st = "slide"; p.stT = MV.SlideDur; p.sv = Math.Max(p.rs, MV.Run) * MV.SlideSpd; p.face = ax; p.running = false; Sfx("dodge"); Fx("dust", p.x, p.y, "", 8); }
            else TryVault(p, ax);
        }
        void SlideTick(Player p)
        {
            p.stT--; p.x += p.face * p.sv; p.sv *= MV.SlideDecay; var b = p.buf; bool low = BlockedAbove(p);
            if (!p.on) { p.st = "free"; p.airSpd = p.sv; return; }
            if (b != null && !low)
            {
                if (b.k == Btn.Jump) { p.buf = null; p.rs = Math.Max(p.rs, p.sv); p.running = true; Jump(p, MV.Jump); p.airSpd = Math.Max(p.sv, MV.Run); return; }
                if (b.k == Btn.Kick || b.k == Btn.Light) { p.buf = null; p.st = "free"; StartMove(b.k == Btn.Kick ? "slide" : "knee"); return; }
            }
            if (p.stT <= 0 || p.sv < MV.SlideMin) { p.st = "free"; if (low) { p.crouch = true; p.rs = MV.Walk; } else p.rs = Math.Max(MV.Walk, p.sv); }
        }

        void Gravity(Player p)
        {
            if (p.jumpCut && p.jumpSeen && !IsHeld(Btn.Jump) && p.vy < -2 && p.st == "free") { p.vy *= MV.JumpCut; p.jumpCut = false; }
            if (p.jumpCut) p.jumpSeen = true;
            double gv = p.vy > 0 ? MV.FallGrav : MV.Grav; if (Math.Abs(p.vy) < MV.ApexBand) gv *= MV.ApexGrav; if (p.wet) gv *= MV.WaterGrav;
            p.vy = Math.Min(p.vy + gv, p.wet ? MV.WaterFall : MV.MaxFall); if (p.wallSl && p.vy > MV.WallSlide) p.vy = MV.WallSlide;
            p.y += p.vy; Land(p);
        }
        void Collide(Player p)
        {
            double H = Height(p); const double hw = 6;
            foreach (var r in Rects)
            {
                double head = p.y - H; if (p.x <= r.x1 - hw || p.x >= r.x2 + hw || p.y <= r.y1 + 1 || head >= r.y2) continue;
                if (p.y - r.y1 <= MV.Mantle && p.vy >= -2.5 && p.prevY <= r.y1 + MV.Mantle && !SolidAt(p.x, r.y1 - H + 4))
                {
                    double dy = p.y - r.y1; if (dy > 3) p.stepV = Math.Min(18, p.stepV + dy); p.y = r.y1; p.vy = 0; p.on = true; if (p.x <= r.x1 - 2) p.x = r.x1 - 1; else if (p.x >= r.x2 + 2) p.x = r.x2 + 1; continue;
                }
                double dl = p.x - (r.x1 - hw), dr = (r.x2 + hw) - p.x;
                if (p.vy < 0 && p.prevHead >= r.y2 - 1) { if (Math.Min(dl, dr) <= MV.Corner) { p.x = dl < dr ? r.x1 - hw : r.x2 + hw; continue; } p.y = r.y2 + H; p.vy = 0; continue; }
                p.x = dl < dr ? r.x1 - hw : r.x2 + hw;
            }
            p.prevHead = p.y - H; p.prevY = p.y;
        }

        // ---- merdiven ----
        void LadderStart(Player p, LadderData l, bool down) { p.st = "ladder"; p.crouch = false; p.lad = l; p.vy = 0; p.vx = 0; p.airSpd = 0; p.running = false; if (down) p.y += 4; p.dj = true; p.airDash = false; Sfx("grab"); }
        void LadderTick(Player p, int ax)
        {
            bool dn = IsHeld(Btn.D) && !IsHeld(Btn.U); double down = MV.LadderDown;
            if (dn) { p.lsv = Math.Min(7.5, (p.lsv > 0 ? p.lsv : 2.6) + .38); p.lsl = true; down = p.lsv; } else { p.lsv = 0; p.lsl = false; }
            LadderMove(p, ax, down); if (p.st != "ladder") { p.lsl = false; p.lsv = 0; }
        }
        void LadderMove(Player p, int ax, double down)
        {
            var l = p.lad; if (l == null) { p.st = "free"; return; }
            p.x += (l.x - p.x) * MV.LadderSnap; int dir = (IsHeld(Btn.D) ? 1 : 0) - (IsHeld(Btn.U) ? 1 : 0); p.y += dir < 0 ? -MV.LadderUp : dir > 0 ? down : 0; if (dir != 0) p.climbT++;
            if (p.buf != null && p.buf.k == Btn.Jump) { p.buf = null; p.st = "free"; p.lad = null; p.vy = ax != 0 ? -6.5 : -4.5; p.vx = ax * 2.5; if (ax != 0) p.face = ax; p.ledgeCd = 10; p.jumpCut = false; Sfx("jump"); return; }
            if (p.y <= l.y1)
            {
                if (l.y1 <= Room.top + TS + 1 && dir < 0) { if (p.y < l.y1 - 40) p.y = l.y1 - 40; return; }
                p.y = l.y1; if (dir < 0) { p.st = "free"; p.lad = null; p.on = true; p.vy = 0; p.ladderExit = 12; } return;
            }
            if (p.y >= l.y2) { if (SupportAt(p.x, p.y) || SupportAt(p.x, l.y2)) { p.y = l.y2; p.st = "free"; p.lad = null; p.on = true; } else if (p.y > l.y2 + 6) { p.st = "free"; p.lad = null; } }
        }
        bool LadderTry(Player p)
        {
            if (p.st != "free" || p.ledgeCd > 0) return false; int ax = Axis; p.uH = IsHeld(Btn.U) && ax == 0 ? p.uH + 1 : 0; p.dH = IsHeld(Btn.D) && ax == 0 ? p.dH + 1 : 0;
            bool bu = p.buf != null && p.buf.k != Btn.Jump && p.buf.u, bd = p.buf != null && p.buf.k != Btn.Jump && p.buf.d;
            if ((IsPressed(Btn.U) || p.uH >= 6) && !IsHeld(Btn.Jump) && !bu) { var l = LadderAt(p, false); if (l != null && (!p.on || p.y > l.y1 + 2)) { LadderStart(p, l, false); return true; } }
            if (p.on && (IsPressed(Btn.D) || p.dH >= 6) && !p.running && !bd) { var l = LadderAt(p, true); if (l != null) { LadderStart(p, l, true); return true; } }
            return false;
        }

        // ---- duvar (g_wj yeteneği) ----
        void WallTick(Player p, int ax)
        {
            if (p.wallT > 0) p.wallT--; p.wallSl = false; if (!Has("g_wj") || p.on || p.st != "free" || p.wjLock > MV.WallLock - 6) { p.wall = 0; return; }
            int s = 0; for (int q = -1; q <= 1 && s == 0; q += 2) if (SolidAt(p.x + q * 9, p.y - 30) || SolidAt(p.x + q * 9, p.y - 12)) s = q;
            if (s != 0 && ax == s) { p.wall = s; p.lastWall = s; p.wallT = MV.WallCoyote; p.wallSl = p.vy > 0; p.face = -s; p.airSpd = 0; p.vx = 0; } else p.wall = 0;
        }
        void WallJump(Player p)
        {
            int s = p.wall != 0 ? p.wall : p.lastWall != 0 ? p.lastWall : -p.face; p.vy = MV.WallJumpVy; p.vx = -s * MV.WallJumpVx; p.face = -s; p.wjLock = MV.WallLock; p.wallT = 0; p.wall = 0; p.on = false;
            p.dj = true; p.airDash = false; p.airChain = 0; p.airUsed.Clear(); p.jumpCut = true; p.jumpSeen = false; p.airSpd = 0; p.st = "free"; p.mv = null; Sfx("jump"); Fx("ring", p.x + s * 7, p.y - 18, "#ccccbb", 10);
        }
        bool CanWallRun(Player p) { if (!Has("g_wj") || !p.running || !p.on) return false; double x = p.x + p.face * 9; return SolidAt(x, p.y - 12) && SolidAt(x, p.y - MV.WallRunMin); }

        // ---- kaçış ----
        bool StartDodge(int ax)
        {
            var p = P; bool air = !p.on; string k = air ? "air" : IsHeld(Btn.D) ? "roll" : "step";
            if (air) { if (!Has("g_ad") || p.airDash) return false; p.airDash = true; }
            int dur = k == "step" ? 13 : k == "roll" ? 18 : 11, inv = k == "step" ? 11 : k == "roll" ? 15 : 8; double spd = k == "step" ? 5.2 : k == "roll" ? 4.4 : 5.6;
            p.st = "dodge"; p.mv = null; p.dk = k; p.stT = dur; p.dur = dur; p.dspd = spd; p.dodgeI = inv; p.dodgeCd = 26; p.dodgeDir = ax != 0 ? (ax == p.face ? 1 : -1) : (k == "step" ? -1 : 1); p.pdUsed = false; p.pendJump = 0; p.vy = 0; Sfx("dodge"); return true;
        }
        void DodgeTick(Player p)
        {
            var b = p.buf; if (b != null && (b.k == Btn.Light || b.k == Btn.Heavy || b.k == Btn.Kick || b.k == Btn.Spec) && p.stT <= 4 && p.on) { p.st = "free"; p.sinceDodge = 0; p.vx *= .4; return; }
            p.stT--; double k = 1 - (double)p.stT / p.dur; p.x += p.face * p.dspd * (1 - k * .45) * p.dodgeDir; if (p.dk != "roll") p.vy = 0; if (p.stT <= 0) { p.st = "free"; p.sinceDodge = 0; }
        }
    }
}
