// Düşman yapay zekası ve vuruş sonrası fizik.
using System;
using System.Collections.Generic;

namespace ShadowFist.Core
{
    public class Enemy : Body
    {
        public string type, st = "idle", arena; public EnemyData d; public int index;
        public double hp, stun, spd, slide, rt, stepV, home, mbp = 70, poise, poiseMax = -1;
        public int t, cd = 30, tele, teleMax, cdMax, stT, flash, armor, down, jug, grd, vuln, dt, disarm, actAt = -1, hitT, hitDir, turnT, poiseT, wallT, tguard, tpoke, backT, alT, pw, pwM, lost;
        public bool air, spiked, wallOk, wallHit, hit, rip, unb, fall, bnc, cb, rage, logged, hop, follow, feint, patrolInit, noSight, c2, walking; public int pdir = 1, pR, flank;
    }

    public partial class Sim
    {
        public Enemy MakeEnemy(string type, double x, double y, int index)
        {
            var d = EnemyTypes[type];
            return new Enemy { type = type, d = d, x = x, y = y, hp = d.hp, face = -1, index = index, armor = d.armor, spd = d.spd, teleMax = d.tele, cdMax = d.cd };
        }

        bool TokenFree() { int n = 0; foreach (var e in E) if (e.st == "tele" || e.st == "act") n++; return n < 2; }

        void KillEnemy(Enemy e)
        {
            if (e.st == "dead") return; Sfx("kill"); Sfx("die"); e.st = "dead"; e.dt = 0; e.hp = 0; e.stun = 0; e.down = 0; HitStop = Math.Max(HitStop, 10); DoShake(6); Fx("kill", e.x, e.y - 24); Mastery += e.d.mp;
        }

        void Move(Enemy e, double v)
        {
            double nx = e.x + v; int s = Sign(v); double fx = nx + s * 10; e.walking = true;
            if (WallAt(nx + s * 9, e.y)) { double uy = e.y - TS; if (!e.fall && SupportAt(fx, uy) && !SolidAt(nx + s * 9, uy - 4) && !SolidAt(nx + s * 9, uy - 34) && !SolidAt(e.x, uy - 34)) { e.x = nx + s * 8; e.y = uy; e.stepV = Math.Min(16, e.stepV + TS); } return; }
            if (SupportAt(fx, e.y)) { e.x = nx; return; }
            double fy = FloorBelow(fx, e.y + 2); if (e.fall || fy - e.y > TS * 3 + 4) return;
            foreach (var q in Room.spikes) if (fx > q.x1 - 4 && fx < q.x2 + 4 && q.y2 >= fy - 2 && q.y1 <= fy) return;
            foreach (var w in Room.water) if (fx > w.x1 && fx < w.x2 && w.y1 <= fy && w.y2 >= fy - 4) return;
            e.x = nx; e.fall = true;
        }

        void BeginAttack(Enemy e, bool punish = false)
        {
            e.st = "tele"; e.hit = false; e.tele = JsRound(e.teleMax * (punish ? .6 : 1)); e.unb = e.d.unb > 0 && Random() < e.d.unb;
            if (e.unb) { e.tele += 10; Sfx("unb"); Fx("unb", e.x, e.y - 50 * e.d.s); } else Sfx("tele"); if (punish) Popup("AÇIK!", e.x, e.y - 58);
        }

        // ---- vuruş sonrası hareket ----
        bool Blocked(Enemy e, double nx, int s) { double h = e.d.s, w = 8 * h; return WallAt(nx + s * w, e.y - 4) || SolidAt(nx + s * w, e.y - 26 * h) || SolidAt(nx + s * w, e.y - 40 * h); }
        void Knock(Enemy e)
        {
            double nx = e.x + e.vx; if (Math.Abs(e.vx) < .05) return; int s = Sign(e.vx); if (!Blocked(e, nx, s)) { e.x = nx; return; }
            if (!(e.wallOk && Math.Abs(e.vx) > 2.4 && e.st != "dead")) { e.vx = 0; return; }
            double v0 = e.vx; e.hp -= 5 + Math.Abs(v0) * 1.3; e.air = true; e.on = false; e.jug++; e.wallOk = false; e.wallHit = true; e.flash = 6; HitStop = Math.Max(HitStop, 7); DoShake(7); Sfx("boom"); Fx("ring", e.x, e.y - 24, "#ffffff", 22); Popup("DUVAR!", e.x, e.y - 60); ComboEnv("wall");
            if (e.hp <= 0) { e.vx = -s * Math.Abs(v0) * .3; e.vy = -4; KillEnemy(e); return; }
            e.vx = -s * Math.Min(1.1, Math.Abs(v0) * .14); e.vy = -1.6; e.wallT = 16;
        }
        void Airborne(Enemy e)
        {
            e.vx *= .985; int bk = e.vx * e.face < 0 ? -1 : 1; e.rt += (bk * (e.vy < 0 ? .35 : 1.3) - e.rt) * .1; if (e.wallT > 0) { e.wallT--; if (e.vy > 0) e.vy *= .55; }
            double vy0 = e.vy, vx0 = e.vx; e.vy = Math.Min(11, e.vy + .34 + Math.Min(.3, e.jug * .035)); e.y += e.vy; Knock(e); Land(e);
            if (e.y > Room.bottom + 30) { Popup("UÇURUM!", e.x, Room.bottom - 60); KillEnemy(e); return; }
            if (!e.on) return;
            if (e.spiked) { e.spiked = false; e.vy = -5.5; e.on = false; e.y -= 1; e.hp -= 5; e.flash = 4; HitStop = Math.Max(HitStop, 5); DoShake(5); Sfx("boom"); Fx("dust", e.x, e.y, "", 10); ComboEnv("bounce"); if (e.hp <= 0) KillEnemy(e); return; }
            e.air = false; e.down = 34; e.wallHit = false; e.vx = 0; Fx("dust", e.x, e.y, "", 6); if (e.st == "dead") return;
            double imp = vy0 + .34; if (imp > 6.5 && !e.bnc) { e.bnc = true; e.air = true; e.on = false; e.down = 0; e.vy = -imp * .27; e.vx = vx0 * .6; e.y -= 1; if (imp > 8.5) DoShake(3); Sfx("punch"); }
            else { e.bnc = false; e.slide = vx0 * 1.05; e.rt = 0; }
        }
        void DeadTick(Enemy e)
        {
            e.dt++; Dec(ref e.flash); e.vy += .5; e.y += e.vy; double vy0 = e.vy; Land(e);
            if (e.on) { if (vy0 > 5.5 && !e.cb) { e.cb = true; e.on = false; e.vy = -vy0 * .25; e.y -= 1; e.vx *= .65; } else { e.cb = false; e.vx *= .86; if (Math.Abs(e.vx) < .08) e.vx = 0; } }
            if (e.vx != 0) { int s = Sign(e.vx); if (Blocked(e, e.x + e.vx, s)) e.vx = 0; else { bool edge = e.on && !SupportAt(e.x + e.vx + s * 4, e.y); e.x += e.vx; if (edge) e.on = false; } }
        }

        // ---- ana güncelleme ----
        void UpdateEnemy(Enemy e)
        {
            e.walking = false; if (e.st == "dead") { DeadTick(e); return; }
            if (e.d.fly == 0 && !e.air && e.down > 0 && e.slide != 0)
            {
                int s = Sign(e.slide); double nx = e.x + e.slide;
                if (Math.Abs(e.slide) < .15 || Blocked(e, nx, s)) e.slide = 0; else if (!SupportAt(nx + s * 4, e.y)) { e.x = nx; e.slide = 0; e.air = true; e.on = false; e.vy = 0; } else { e.x = nx; e.slide *= .87; }
            }
            else e.slide = 0;
            string pst = e.st; bool descended = Descend(e); if (!descended) Think(e);
            if (e.st == "dead") return; if (e.poiseT > 0 && --e.poiseT == 0) e.poise = e.poiseMax;
            if (e.d.fly > 0 || e.air || !e.on || e.stun > 0 || e.down > 0) return;
            // seri saldırı, aldatma ve sıra bekleme halkası
            double dx = P.x - e.x, ad = Math.Abs(dx); int dir = dx < 0 ? -1 : 1; bool agile = e.type == "fast" || e.type == "counter" || e.type == "leaper" || e.type == "spear", combo = agile && e.type != "leaper" || e.type == "grunt" || e.d.mb > 0;
            if (pst == "act" && e.st == "rec" && !e.follow && e.d.ranged == 0 && combo && ad < e.d.rng + 14 && P.st != "dead" && Random() < (e.rage ? .6 : e.d.mb > 0 ? .4 : .3)) { e.follow = true; e.st = "tele"; e.tele = Math.Max(5, JsRound(e.teleMax * .55)); e.hit = false; e.unb = false; Sfx("tele"); return; }
            if (e.st == "chase" || e.st == "idle") e.follow = false;
            if (e.st == "tele" && pst != "tele" && !e.unb && !e.follow && agile && Random() < .14) e.feint = true;
            if (e.feint && e.st == "tele" && e.tele <= 6) { e.feint = false; e.st = "chase"; e.cd = Math.Max(e.cd, 14); e.backT = 8; return; }
            if (e.st != "tele") e.feint = false;
            if (e.st == "chase" && e.d.ranged == 0 && e.flank == 0 && e.backT <= 0 && !TokenFree() && ad < 120 && Math.Abs(P.y - e.y) < 20)
            {
                int key = Math.Abs(e.index * 7 + 3); double R = 48 + key % 3 * 16 + Math.Sin((T + key) * .04) * 8, sp = e.spd * .42; if (ad < R - 5 && Walkable(e, -dir)) Move(e, -dir * sp); else if (ad > R + 5) Move(e, dir * sp * .8); e.face = dir;
            }
        }

        bool Descend(Enemy e) // okçu: oyuncu aşağıdaysa kenardan iner
        {
            if (e.d.ranged == 0 || e.st != "chase" || !e.on || e.air || e.down > 0 || e.stun > 0 || P.st == "dead") return false; if (!(P.y - e.y > 40 && Math.Abs(P.x - e.x) < 300)) return false;
            int dir = Sign(P.x - e.x); if (dir == 0) dir = e.face; e.face = dir; if (SupportAt(e.x + dir * 12, e.y)) Move(e, dir * e.spd * .9); else Hop(e, dir); return true;
        }
        void Hop(Enemy e, int s) { e.hop = true; e.air = true; e.on = false; e.y -= 1; e.vy = -4.6; e.vx = s * 2.1; e.face = s; e.jug = 0; }

        // ---- devriye / görüş / alarm ----
        bool Sees(Enemy e) { double y = Math.Min(e.y, P.y) - 28; int n = (int)Math.Ceiling(Math.Abs(P.x - e.x) / 14); for (int i = 1; i < n; i++) if (SolidAt(e.x + (P.x - e.x) * i / n, y)) return false; return true; }
        bool Senses(Enemy e) { if (P.st == "dead") return false; double dx = P.x - e.x, ad = Math.Abs(dx), dy = Math.Abs(P.y - e.y); if (dy < 80 && ((dx * e.face > 0 && ad < 245) || ad < 72) && Sees(e)) return true; return P.st == "atk" && ad < 150 && dy < 90; }
        void Alert(Enemy e, int delay, bool call)
        {
            if (e.st != "pat" && e.st != "ret") return; e.st = "alert"; e.alT = delay; int s = Sign(P.x - e.x); if (s != 0) e.face = s; Fx("alert", e.x, e.y - 50 * e.d.s);
            if (call) { Sfx("tele"); foreach (var o in E) if (o != e && (o.st == "pat" || o.st == "ret") && Math.Abs(o.x - e.x) < 150 && Math.Abs(o.y - e.y) < 70) Alert(o, delay + 6 + (int)(Random() * 8), false); }
        }
        bool Walkable(Enemy e, int s) => SupportAt(e.x + s * 12, e.y) && !WallAt(e.x + s * 10, e.y - 8) && !SolidAt(e.x + s * 10, e.y - 30);
        void Patrol(Enemy e)
        {
            if (Senses(e)) { Alert(e, e.type == "fast" || e.type == "leaper" ? 8 : 14, true); return; }
            if (e.pw > 0) { e.pw--; if (e.pw == e.pwM / 2) e.face = -e.face; if (e.pw == 0) e.face = e.pdir; return; }
            double tx = e.home + e.pdir * e.pR; e.face = e.pdir; if ((tx - e.x) * e.pdir <= 1 || !Walkable(e, e.pdir)) { e.pdir = -e.pdir; e.pwM = e.pw = 50 + (int)(Random() * 45); return; }
            Move(e, e.pdir * e.spd * .45);
        }
        void Return(Enemy e)
        {
            if (Senses(e)) { Alert(e, 10, true); return; } int s = Sign(e.home - e.x); if (Math.Abs(e.home - e.x) < 3 || !Walkable(e, s)) { e.st = "pat"; e.home = e.x; e.pw = e.pwM = 40; return; }
            e.face = s; Move(e, s * e.spd * .6);
        }

        void Think(Enemy e)
        {
            var p = P; bool roams = e.d.fly == 0 && e.d.dummy == 0 && e.d.mb == 0 && e.arena == null;
            if (e.st == "idle" && !e.patrolInit && roams) { e.patrolInit = true; e.home = e.x; e.pR = 36 + (int)(Random() * 34); e.pdir = Random() < .5 ? -1 : 1; e.pw = e.pwM = 20 + (int)(Random() * 40); e.st = "pat"; e.face = e.pdir; }
            string pst = e.st; bool wasHop = e.hop && e.air; Fight(e); if (wasHop && !e.air) { e.hop = false; e.down = 0; e.stun = 0; e.vx = 0; }
            if (e.st == "dead" || e.d.fly > 0) return; bool busy = e.stun > 0 || e.down > 0 || e.air || !e.on;
            if (busy && (e.st == "pat" || e.st == "alert" || e.st == "ret")) { e.st = "chase"; return; }
            if (busy || p.st == "dead") return;
            if (e.st == "pat") { Patrol(e); return; } if (e.st == "ret") { Return(e); return; }
            if (e.st == "alert") { int s = Sign(p.x - e.x); if (s != 0) e.face = s; if (--e.alT <= 0) { e.st = "chase"; e.cd = Math.Max(e.cd, 6); } return; }
            double dx = p.x - e.x, ad = Math.Abs(dx), dy = Math.Abs(p.y - e.y); int dir = dx < 0 ? -1 : 1; if (pst == "act" && e.st == "rec") e.cd = JsRound(e.cd * .75);
            if (e.st != "chase") { e.flank = 0; return; }
            if (e.patrolInit)
            {
                if (ad > 380 || dy > 120 || (ad > 140 && e.t % 6 == 0 && !Sees(e) && (e.noSight = true)) || (e.noSight && ad > 140)) e.lost++; else { e.lost = 0; e.noSight = false; }
                if (e.noSight && e.t % 6 == 0 && Sees(e)) e.noSight = false; if (e.lost > 150) { e.lost = 0; e.st = "ret"; return; }
            }
            if (p.st == "atk" && p.stT <= 1 && ad < 46 && dx * e.face > 0 && e.d.ranged == 0 && (e.type == "fast" || e.type == "counter" || e.type == "leaper" || e.type == "spear") && Random() < .25) { e.backT = 12; e.cd = Math.Max(e.cd, 4); }
            else if (e.cd > 8 && e.d.ranged == 0 && ad < e.d.rng - 8 && !(e.backT > 0) && Random() < .04) e.backT = 8;
            if (e.d.ranged == 0 && ad > e.d.rng && ad < 160 && dy < 24 && e.cd <= 20 && !(e.backT > 0) && !SupportAt(e.x + dir * 13, e.y)) for (int w = 8; w <= 44; w += 4) if (SupportAt(e.x + dir * (13 + w), e.y) && !WallAt(e.x + dir * (13 + w), e.y)) { Hop(e, dir); return; }
            if (e.d.ranged == 0 && e.flank == 0 && ad < 110 && !TokenFree() && e.cd <= 30 && Random() < .02 && CanFlank(e, dir)) e.flank = dir;
            if (e.flank != 0) { if (dx * e.flank < -30 || !Walkable(e, e.flank) || ad > 160) { e.flank = 0; e.face = dir; } else { Move(e, e.flank * e.spd * 1.15); e.face = e.flank; } }
        }
        bool CanFlank(Enemy e, int dir)
        {
            foreach (var o in E) if (o != e && o.flank != 0 && o.st != "dead") return false; double tx = P.x + dir * 36; if (!SupportAt(tx, P.y) || WallAt(tx, P.y - 8) || Math.Abs(P.y - e.y) > 20) return false;
            foreach (var o in E) if (o != e && o.st != "dead" && Sign(P.x - o.x) == dir && Math.Abs(P.x - o.x) < Math.Abs(P.x - e.x)) return true; return false;
        }

        void Fight(Enemy e)
        {
            string pst = e.st; FightCore(e); if (e.st == "dead") return; Dec(ref e.hitT); Dec(ref e.tguard); if (e.stun > 0 && e.tpoke > 0 && T % 90 == 0) e.tpoke = 0;
            if (pst == "act" && e.st == "rec")
            {
                if ((e.type == "fast" || e.type == "leaper" || e.type == "fallbandit") && e.type != "fallbandit" && !e.c2 && Random() < .45 && P.st != "dead") { e.st = "tele"; e.tele = 9; e.c2 = true; e.hit = false; }
                else if ((e.type == "grunt" || e.type == "spear" || e.type == "fast" || e.type == "counter") && Random() < .4) e.backT = 14;
            }
            if (e.st == "chase") e.c2 = false; if (e.backT > 0 && (e.st == "rec" || e.st == "chase") && e.stun <= 0 && !e.air) { e.backT--; Move(e, -e.face * 1.7); }
        }

        void FightCore(Enemy e)
        {
            var d = e.d; var p = P; e.t++; Dec(ref e.disarm); Dec(ref e.flash); Dec(ref e.vuln); Dec(ref e.grd);
            if (e.air) { Airborne(e); return; }
            e.vy += .5; e.y += e.vy; Land(e); if (e.stepV > 0) e.stepV = e.stepV > .6 ? e.stepV * .74 : 0;
            if (!e.on) { if (e.fall) { if (e.y > Room.bottom + 30) KillEnemy(e); return; } e.air = true; return; }
            e.fall = false; if (ComboHits == 0 && e.stun <= 0 && !(e.down > 0)) e.jug = 0; if (e.down > 0) { if (--e.down <= 0) e.stun = 8; return; }
            double dx = p.x - e.x, ad = Math.Abs(dx); int dir = dx < 0 ? -1 : 1; Dec(ref e.cd);
            if (e.stun > 0) { e.stun--; Knock(e); e.vx *= .82; if (!SupportAt(e.x, e.y)) e.air = true; return; }
            e.vx = 0; if (p.st == "dead") return; double rng = e.disarm > 0 ? 24 : d.rng;
            switch (e.st)
            {
                case "idle": if (ad < 190) { e.st = "chase"; e.face = dir; } break;
                case "chase":
                    e.face = dir;
                    if (d.ranged == 0 && ad < 80) foreach (var o in E) if (o != e && o.hp > 0 && Math.Abs(o.y - e.y) < 12 && (o.x - e.x) * dir >= 0 && (o.x - e.x) * dir < 15 && Math.Abs(o.x - p.x) < ad) { if (SupportAt(e.x - dir * 12, e.y)) Move(e, -dir * e.spd * .45); return; }
                    if (d.ranged > 0) { if (ad < 120) Move(e, -dir * e.spd); else if (ad > 220) Move(e, dir * e.spd); if (e.cd <= 0 && ad < 250 && ad > 60 && TokenFree()) BeginAttack(e); }
                    else if (ad > d.rng - 6) { if (ad < 90 && !TokenFree()) { if (ad < 70) Move(e, -dir * e.spd * .4); } else Move(e, dir * e.spd); }
                    if (e.st != "chase") break; if (PlayerOpen() && ad <= rng + 24 && e.cd <= 14) BeginAttack(e, true); else if (ad <= rng && e.cd <= 0 && TokenFree()) BeginAttack(e);
                    break;
                case "tele":
                    e.tele--; if (e.tele > 8) e.face = dir; if (e.tele > 0) break; e.st = "act"; e.stT = d.act; e.hit = false; e.actAt = T;
                    if (d.ranged == 0) Sfx("swing");
                    else if (d.projKind == "pot") { double px = p.x - e.x; Shots.Add(new Shot { type = "pot", x = e.x + e.face * 10, y = e.y - 34, vx = Clamp(px / 38, -4, 4), vy = -4.6, g = .24, dmg = d.dmg, life = 200, h = 6 }); }
                    else Shots.Add(new Shot { type = "arrow", x = e.x + e.face * 14, y = e.y - 28, vx = e.face * 3.4, dmg = d.dmg, life = 140 });
                    if (d.wave > 0) { DoShake(7); Sfx("boom"); for (int v = 3; v >= -3; v -= 6) Shots.Add(new Shot { type = "wave", x = e.x + e.face * 20, y = e.y - 6, vx = v, dmg = 14, life = 70, h = 8 }); }
                    break;
                case "act":
                    e.stT--; if (d.lunge > 0) Move(e, e.face * d.lunge);
                    if (!e.hit && d.ranged == 0) { double rel = (p.x - e.x) * e.face; if (rel > -6 && rel < (d.hitR > 0 ? d.hitR : rng) + 8 && Math.Abs(p.y - e.y) < 30) { if (HurtPlayer(d.dmg * (e.rip ? 1.3 : 1) * (e.unb ? 1.25 : 1), e.x, e.unb ? 5 : 3.5, e, e.unb) != "") e.hit = true; } }
                    if (e.st == "act" && e.stT <= 0) { e.st = "rec"; e.stT = d.rec; e.cd = e.cdMax; e.rip = false; e.unb = false; } break;
                case "rec": e.stT--; if (d.retreat > 0 && e.stT > d.rec - 10) Move(e, -e.face * 2.6); if (e.stT <= 0) e.st = "chase"; break;
            }
        }
    }
}
