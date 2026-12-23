// Web oyunundan alınan tuş kaydını C# çekirdeğinde yeniden oynatır ve kare kare karşılaştırır.
// Kullanım: node Tests/Parity/record.js iz.json && dotnet run --project Tests/Parity -- iz.json
using System; using System.IO; using System.Linq; using System.Text.Json; using ShadowFist.Core;

class Scene { public string name { get; set; } public string room { get; set; } public double x { get; set; } public double y { get; set; } public string[] skills { get; set; } public JsonElement[] foes { get; set; } public JsonElement[] script { get; set; } public JsonElement[][] trace { get; set; } }
static class Program
{
    static int Main(string[] a)
    {
        var opt = new JsonSerializerOptions { IncludeFields = true }; if (a.Length > 0 && a[0] == "onizle") return Preview(a[1], opt);
        string root = AppContext.BaseDirectory, res = a.Length > 1 ? a[1] : Path.Combine(Directory.GetCurrentDirectory(), "Assets/Resources");
        var data = JsonSerializer.Deserialize<GameData>(File.ReadAllText(Path.Combine(res, "Data/game.json")), opt); int bad = 0;
        foreach (var s in JsonSerializer.Deserialize<Scene[]>(File.ReadAllText(a[0]), opt))
        {
            var sim = new Sim(data) { Random = () => .99 }; foreach (var k in s.skills) sim.Skills.Add(k); sim.Enter(s.room, null); var p = sim.P;
            sim.E.Clear(); p.x = s.x; p.y = p.prevY = p.safeY = s.y; p.safeX = s.x; p.prevHead = s.y - 38; p.inv = 0; p.vy = 0; p.st = "free"; p.lad = null; p.qi = 100; sim.T = 1000;
            foreach (var f in s.foes) { var e = sim.MakeEnemy(f[0].GetString(), f[1].GetDouble(), f[2].GetDouble(), -1); e.st = "chase"; e.patrolInit = true; e.cd = f[3].GetInt32(); sim.E.Add(e); }
            int i = 0; double worst = 0; string fail = null;
            foreach (var seg in s.script)
            {
                var names = seg[0].GetString().Split('+', StringSplitOptions.RemoveEmptyEntries);
                for (int b = 0; b < (int)Btn.Count; b++) { bool on = names.Any(n => string.Equals(n, ((Btn)b).ToString(), StringComparison.OrdinalIgnoreCase)); if (on && !sim.Held[b]) sim.Pressed[b] = true; sim.Held[b] = on; }
                for (int n = 0; n < seg[1].GetInt32(); n++, i++)
                {
                    sim.Reading = ""; sim.Step(); var t = s.trace[i]; double dx = Math.Abs(p.x - t[0].GetDouble()), dy = Math.Abs(p.y - t[1].GetDouble()); worst = Math.Max(worst, Math.Max(dx, dy));
                    string hp = Math.Abs(p.hp - t[3].GetDouble()) > .01 ? " hp " + p.hp + "/" + t[3] : ""; string foe = "";
                    for (int q = 0; q < sim.E.Count; q++) { var e = sim.E[q]; var w = t[4][q]; if (Math.Abs(e.x - w[0].GetDouble()) > .01 || Math.Abs(e.y - w[1].GetDouble()) > .01 || Math.Abs(e.hp - w[2].GetDouble()) > .01 || e.st != w[3].GetString()) foe = $" düşman{q} C#({e.x:0.##},{e.y:0.##},{e.hp:0.##},{e.st}) web({w[0]},{w[1]},{w[2]},{w[3]})"; }
                    if (fail == null && (dx > .01 || dy > .01 || p.st != t[2].GetString() || hp != "" || foe != "")) fail = $"kare {i} [{seg[0]}] C#({p.x:0.##},{p.y:0.##},{p.st},{p.mv}) web({t[0]},{t[1]},{t[2]},{t[5]}){hp}{foe}";
                }
            }
            Console.WriteLine((fail == null ? "TAMAM  " : "FARK   ") + s.name + $" ({i} kare, en büyük konum farkı {worst:0.###})" + (fail == null ? "" : "\n        ilk fark: " + fail)); if (fail != null) bad++;
        }
        bad += Rooms(data) + Fuzz(data); return bad == 0 ? 0 : 1;
    }

    // Çizim listesini dosyaya yazar; preview.js bunu resme çevirir.
    static int Preview(string outFile, JsonSerializerOptions opt)
    {
        string res = Path.Combine(Directory.GetCurrentDirectory(), "Assets/Resources/Data"); T Read<T>(string n) => JsonSerializer.Deserialize<T>(File.ReadAllText(Path.Combine(res, n + ".json")), opt);
        var data = Read<GameData>("game"); var sheets = new System.Collections.Generic.Dictionary<string, SheetData> { ["kai"] = Read<SheetData>("kai") }; foreach (var e in data.enemies) sheets[e.id] = Read<SheetData>(e.id);
        var shots = new System.Collections.Generic.List<object>();
        void Shot(string name, string room, double x, double y, (string type, double x)[] foes, params (string keys, int n)[] script)
        {
            var sim = new Sim(data) { Random = () => .99 }; var v = new SceneView(sheets); sim.Enter(room, null); sim.P.x = x; sim.P.y = sim.P.cy = y; sim.P.inv = 0; sim.CardT = 0; if (foes != null) { sim.E.Clear(); foreach (var f in foes) { var e = sim.MakeEnemy(f.type, f.x, y, -1); e.st = "chase"; e.cd = 200; sim.E.Add(e); } }
            var sounds = new System.Collections.Generic.HashSet<string>();
            foreach (var (keys, n) in script)
            {
                var on = keys.Split('+', StringSplitOptions.RemoveEmptyEntries); for (int b = 0; b < (int)Btn.Count; b++) { bool h = on.Contains(((Btn)b).ToString()); if (h && !sim.Held[b]) sim.Pressed[b] = true; sim.Held[b] = h; }
                for (int i = 0; i < n; i++) { sim.Step(); v.Tick(sim, (id, _) => sounds.Add(id)); }
            }
            v.Build(sim); shots.Add(new { name, room = sim.Room.id, clip = v.PlayerClipName, px = sim.P.x, py = sim.P.y, v.CamX, v.CamY, dark = Convert.ToBase64String(v.Dark), items = v.Items, labels = v.Labels, sounds });
        }
        Shot("giris", "o_giris", 264, 240, null, ("", 60)); Shot("avlu_kosu", "o_dis", 200, 240, null, ("R+Run", 70)); Shot("kombo", "o_yatak", 420, 240, new[] { ("grunt", 446.0), ("fast", 540.0) }, ("Light", 2), ("", 12), ("Light", 2), ("", 5));
        Shot("havaya", "o_yatak", 420, 240, new[] { ("grunt", 446.0) }, ("U+Heavy", 2), ("", 18)); Shot("merdiven", "o_salon", 280, 420, null, ("U", 30)); Shot("zipla", "o_kutup", 150, 240, null, ("R+Run", 30), ("R+Run+Jump", 14)); Shot("okcu", "o_kule", 300, 240, new[] { ("archer", 200.0), ("mb_yun", 380.0) }, ("Block", 30));
        File.WriteAllText(outFile, JsonSerializer.Serialize(new { shots, rooms = data.rooms.ToDictionary(r => r.id, r => r.sheet), sheets = sheets.ToDictionary(k => k.Key, k => k.Value.frames) }, opt)); return 0;
    }

    static bool Stuck(Sim s) { var p = s.P; return s.SolidAt(p.x, p.y - 8) || s.SolidAt(p.x, p.y - 30); }

    // Her kapıdan girilir: Kai duvarın içinde kalmamalı, 90 kare sonra kapıya geri düşmemeli, karşı kapı var olmalı.
    static int Rooms(GameData data)
    {
        int bad = 0, n = 0;
        foreach (var r in data.rooms) foreach (var d in r.doors)
            {
                n++; var sim = new Sim(data); sim.Enter(r.id, d.id); sim.E.Clear(); string why = null; if (Stuck(sim)) why = "duvarın içinde başlıyor";
                for (int i = 0; i < 90 && why == null; i++) { sim.Step(); if (sim.Room.id != r.id) why = "kendiliğinden " + sim.Room.id + " odasına geçti"; }
                if (why == null && Stuck(sim)) why = "duvara sıkıştı"; if (why == null && (double.IsNaN(sim.P.x) || sim.P.hp <= 0)) why = "öldü";
                if (d.to != "" && !(sim.Rooms.ContainsKey(d.to) && sim.Rooms[d.to].doors.Any(q => q.id == d.toDoor))) why = "karşı kapı yok: " + d.to + "/" + d.toDoor;
                if (why != null) { bad++; Console.WriteLine($"FARK   kapı {r.id}/{d.id} ({d.side}): {why}"); }
            }
        // Kapılar üzerinden başlangıçtan ulaşılamayan oda
        var seen = new System.Collections.Generic.HashSet<string> { data.start }; bool grow = true;
        while (grow) { grow = false; foreach (var r in data.rooms) if (seen.Contains(r.id)) foreach (var d in r.doors) if (d.to != "" && seen.Add(d.to)) grow = true; }
        foreach (var r in data.rooms) if (!seen.Contains(r.id)) { bad++; Console.WriteLine("FARK   ulaşılamayan oda: " + r.id); }
        if (bad == 0) Console.WriteLine($"TAMAM  {data.rooms.Length} odanın {n} kapısı"); return bad;
    }

    // Her odada rastgele tuşlarla iki dakikalık oyun.
    static int Fuzz(GameData data)
    {
        int bad = 0, kills = 0, deaths = 0, moves = 0, trans = 0; long steps = 0; var sw = System.Diagnostics.Stopwatch.StartNew(); double maxMs = 0; var seenMoves = new System.Collections.Generic.HashSet<string>();
        for (int q = 0; q < data.rooms.Length; q++)
        {
            var rng = new Random(q + 7); var sim = new Sim(data, q + 1); if (q % 2 == 1) foreach (var k in new[] { "g_wj", "g_dj", "g_ad" }) sim.Skills.Add(k); sim.Enter(data.rooms[q].id, null); int stuck = 0; string why = null;
            for (int i = 0; i < 7200 && why == null; i++)
            {
                if (i % 8 == 0) for (int b = 0; b < (int)Btn.Count; b++) { bool on = rng.NextDouble() < (b == (int)Btn.R || b == (int)Btn.L || b == (int)Btn.Run ? .4 : .12); if (on && !sim.Held[b]) sim.Pressed[b] = true; sim.Held[b] = on; }
                string room = sim.Room.id; double t0 = sw.Elapsed.TotalMilliseconds;
                try { sim.Step(); } catch (Exception e) { why = "hata: " + e.Message + " " + e.StackTrace.Split('\n')[0]; break; }
                if (i > 600) maxMs = Math.Max(maxMs, sw.Elapsed.TotalMilliseconds - t0); steps++;
                var p = sim.P; if (room != sim.Room.id) trans++; foreach (var ev in sim.Events) { if (ev.kind == "kill") kills++; if (ev.kind == "swing") { moves++; seenMoves.Add(ev.name); } } sim.Events.Clear();
                if (double.IsNaN(p.x + p.y) || p.y < sim.Room.top - 80 || p.y > sim.Room.bottom + 120) why = $"oda dışına çıktı ({p.x:0},{p.y:0},{p.st}) {sim.Room.id}";
                stuck = Stuck(sim) && p.st == "free" ? stuck + 1 : 0; if (stuck > 120) why = $"duvara sıkıştı ({p.x:0},{p.y:0}) {sim.Room.id}";
                if (p.st == "dead" && p.stT > 60) { deaths++; sim.Respawn(); }
            }
            if (why != null) { bad++; Console.WriteLine($"FARK   rastgele oyun {data.rooms[q].id}: {why}"); }
        }
        if (bad == 0) Console.WriteLine($"TAMAM  rastgele oyun: {steps} kare, {trans} oda geçişi, {moves} hamle ({seenMoves.Count} tür), {kills} düşman, {deaths} ölüm, kare başına ort. {sw.Elapsed.TotalMilliseconds / steps:0.000} ms"); return bad;
    }
}
