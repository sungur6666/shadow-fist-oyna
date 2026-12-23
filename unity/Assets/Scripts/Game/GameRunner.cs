// Unity tarafı: veriyi yükler, çekirdeği 60 Hz ilerletir, çizim listesini ekrana basar, sesi ve tuşları bağlar.
using System.Collections.Generic;
using ShadowFist.Core;
using UnityEngine;

namespace ShadowFist
{
    public class GameRunner : MonoBehaviour
    {
        const double Tick = 1.0 / 60; const string SaveKey = "shadowfist.save";

        Sim sim; SceneView view; Camera cam; double acc; bool paused; int freshSave;
        readonly Dictionary<string, SheetData> sheets = new Dictionary<string, SheetData>();
        readonly Dictionary<string, Texture2D> textures = new Dictionary<string, Texture2D>();
        readonly Dictionary<(string, int), Sprite> sprites = new Dictionary<(string, int), Sprite>();
        readonly Dictionary<string, AudioClip> clips = new Dictionary<string, AudioClip>();
        readonly List<SpriteRenderer> pool = new List<SpriteRenderer>();
        readonly bool[] queued = new bool[(int)Btn.Count];
        AudioSource speaker; Texture2D dark, px, ring; SpriteRenderer darkness; readonly Color32[] darkPixels = new Color32[SceneView.LW * SceneView.LH];

        static readonly KeyCode[][] Keys =
        {
            new[] { KeyCode.A, KeyCode.LeftArrow }, new[] { KeyCode.D, KeyCode.RightArrow }, new[] { KeyCode.W, KeyCode.UpArrow }, new[] { KeyCode.S, KeyCode.DownArrow },
            new[] { KeyCode.Space, KeyCode.JoystickButton0 }, new[] { KeyCode.F, KeyCode.JoystickButton5 }, new[] { KeyCode.J, KeyCode.JoystickButton2 }, new[] { KeyCode.K, KeyCode.JoystickButton3 },
            new[] { KeyCode.L, KeyCode.JoystickButton1 }, new[] { KeyCode.I }, new[] { KeyCode.LeftShift, KeyCode.RightShift, KeyCode.JoystickButton4 }, new[] { KeyCode.Q, KeyCode.Z },
            new[] { KeyCode.H, KeyCode.JoystickButton6 }, new[] { KeyCode.E },
        };

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Boot()
        {
            if (FindObjectOfType<GameRunner>() == null) new GameObject("Shadow Fist").AddComponent<GameRunner>();
        }

        void Awake()
        {
            Application.targetFrameRate = -1; QualitySettings.vSyncCount = 1;
            var data = JsonUtility.FromJson<GameData>(Resources.Load<TextAsset>("Data/game").text);
            LoadSheet("kai"); foreach (var e in data.enemies) LoadSheet(e.id);
            sim = new Sim(data, System.Environment.TickCount); view = new SceneView(sheets);
            if (PlayerPrefs.HasKey(SaveKey)) { var s = JsonUtility.FromJson<SaveData>(PlayerPrefs.GetString(SaveKey)); if (s != null && s.done != null && s.visited != null) sim.Load(s); }

            cam = Camera.main; if (cam == null) { var o = new GameObject("Main Camera"); o.tag = "MainCamera"; cam = o.AddComponent<Camera>(); }
            if (FindObjectOfType<AudioListener>() == null) cam.gameObject.AddComponent<AudioListener>();
            cam.orthographic = true; cam.orthographicSize = SceneView.H / 2f; cam.clearFlags = CameraClearFlags.SolidColor; cam.backgroundColor = Color.black; cam.nearClipPlane = .1f; cam.farClipPlane = 100;
            speaker = gameObject.AddComponent<AudioSource>(); speaker.playOnAwake = false;

            px = new Texture2D(1, 1, TextureFormat.RGBA32, false) { filterMode = FilterMode.Point }; px.SetPixel(0, 0, Color.white); px.Apply();
            ring = MakeRing(64); textures["#px"] = px; textures["#ring"] = ring;
            dark = new Texture2D(SceneView.LW, SceneView.LH, TextureFormat.RGBA32, false) { filterMode = FilterMode.Bilinear, wrapMode = TextureWrapMode.Clamp };
            darkness = NewRenderer("Karanlık"); darkness.sprite = Sprite.Create(dark, new Rect(0, 0, SceneView.LW, SceneView.LH), new Vector2(.5f, .5f), SceneView.LW / (float)SceneView.W, 0, SpriteMeshType.FullRect); darkness.sortingOrder = 30000;
        }

        void LoadSheet(string id) { sheets[id] = JsonUtility.FromJson<SheetData>(Resources.Load<TextAsset>("Data/" + id).text); }
        SpriteRenderer NewRenderer(string n) { var o = new GameObject(n); o.transform.SetParent(transform, false); return o.AddComponent<SpriteRenderer>(); }

        static Texture2D MakeRing(int n)
        {
            var t = new Texture2D(n, n, TextureFormat.RGBA32, false) { filterMode = FilterMode.Bilinear, wrapMode = TextureWrapMode.Clamp }; var c = new Color32[n * n];
            for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) { float d = Mathf.Sqrt((x + .5f - n / 2f) * (x + .5f - n / 2f) + (y + .5f - n / 2f) * (y + .5f - n / 2f)) / (n / 2f); c[y * n + x] = new Color32(255, 255, 255, (byte)(255 * Mathf.Clamp01(1 - Mathf.Abs(d - .88f) / .1f))); }
            t.SetPixels32(c); t.Apply(); return t;
        }

        // ---------------- döngü ----------------
        void Update()
        {
            if (Input.GetKeyDown(KeyCode.P) || Input.GetKeyDown(KeyCode.Escape) || Input.GetKeyDown(KeyCode.JoystickButton7)) paused = !paused;
            float ax = Input.GetAxisRaw("Horizontal"), ay = Input.GetAxisRaw("Vertical");
            for (int b = 0; b < Keys.Length; b++)
            {
                bool on = false; foreach (var k in Keys[b]) on |= Input.GetKey(k);
                if (b == (int)Btn.L) on |= ax < -.5f; if (b == (int)Btn.R) on |= ax > .5f; if (b == (int)Btn.U) on |= ay > .5f; if (b == (int)Btn.D) on |= ay < -.5f;
                if (on && !sim.Held[b]) queued[b] = true; sim.Held[b] = on;
            }
            if (paused) { System.Array.Clear(queued, 0, queued.Length); if (Input.GetKeyDown(KeyCode.N)) { PlayerPrefs.DeleteKey(SaveKey); sim.NewGame(); paused = false; } Draw(); return; }
            acc = System.Math.Min(acc + Time.unscaledDeltaTime, Tick * 5);
            while (acc >= Tick)
            {
                acc -= Tick; bool dead = sim.P.st == "dead" && sim.P.stT > 60;
                if (dead && (queued[(int)Btn.Use] || queued[(int)Btn.Jump] || queued[(int)Btn.Light])) { System.Array.Clear(queued, 0, queued.Length); sim.Respawn(); }
                for (int b = 0; b < queued.Length; b++) { sim.Pressed[b] = queued[b]; queued[b] = false; }
                sim.Step(); foreach (var e in sim.Events) if (e.kind == "save") freshSave = 90; if (freshSave == 90) { PlayerPrefs.SetString(SaveKey, JsonUtility.ToJson(sim.Save())); PlayerPrefs.Save(); } if (freshSave > 0) freshSave--;
                view.Tick(sim, PlaySound);
            }
            Draw();
        }

        void PlaySound(string id, double v) { AudioClip c; if (!clips.TryGetValue(id, out c)) clips[id] = c = Resources.Load<AudioClip>("Audio/" + id); if (c != null) speaker.PlayOneShot(c, (float)v * .6f); }

        // ---------------- çizim ----------------
        Texture2D Tex(string id) { Texture2D t; if (!textures.TryGetValue(id, out t)) { t = Resources.Load<Texture2D>(id); if (t == null) Debug.LogError("Doku bulunamadı: " + id); textures[id] = t; } return t; }

        /// Kare dikdörtgenleri JSON'da üstten, Unity'de alttan ölçülür.
        Sprite GetSprite(string id, int frame)
        {
            var key = (id, frame); Sprite s; if (sprites.TryGetValue(key, out s)) return s; var t = Tex(id); if (t == null) return null;
            if (id[0] == '#') s = Sprite.Create(t, new Rect(0, 0, t.width, t.height), id == "#px" ? new Vector2(0, 1) : new Vector2(.5f, .5f), t.width, 0, SpriteMeshType.FullRect);
            else if (frame < 0) s = Sprite.Create(t, new Rect(0, 0, t.width, t.height), new Vector2(0, 1), 2, 0, SpriteMeshType.FullRect);
            else
            {
                bool room = id.StartsWith("Rooms/"); var f = room ? sim.Rooms[id.Substring(6, id.Length - 8)].sheet[frame] : sheets[id.Substring(8)].frames[frame];
                s = Sprite.Create(t, new Rect(f.x, t.height - f.y - f.h, f.w, f.h), new Vector2(f.ax / f.w, 1 - f.ay / f.h), room ? 2 : 1, 0, SpriteMeshType.FullRect);
            }
            sprites[key] = s; return s;
        }

        void Draw()
        {
            view.Build(sim); int n = 0;
            foreach (var it in view.Items)
            {
                if (n == pool.Count) pool.Add(NewRenderer("Çizim " + n)); var r = pool[n]; r.enabled = true; r.sprite = GetSprite(it.tex, it.frame); r.flipX = it.flip; r.sortingOrder = it.layer * 1000 + System.Math.Min(n, 999);
                r.color = new Color32((byte)(it.rgba >> 24), (byte)(it.rgba >> 16), (byte)(it.rgba >> 8), (byte)it.rgba);
                r.transform.localPosition = new Vector3((float)it.x, -(float)it.y, 0); r.transform.localScale = new Vector3((float)it.sx, (float)it.sy, 1); n++;
            }
            for (; n < pool.Count; n++) pool[n].enabled = false;

            // en-boy oranı 16:9 dışındaysa kenarlara siyah bant
            float want = SceneView.W / (float)SceneView.H, have = Screen.width / (float)Screen.height;
            cam.rect = have > want ? new Rect((1 - want / have) / 2, 0, want / have, 1) : new Rect(0, (1 - have / want) / 2, 1, have / want);
            float sh = paused ? 0 : (float)sim.Shake; var c = new Vector3((float)view.CamX + SceneView.W / 2f, -(float)view.CamY - SceneView.H / 2f, -10);
            darkness.transform.localPosition = new Vector3(c.x, c.y, 0);
            for (int y = 0; y < SceneView.LH; y++) for (int x = 0; x < SceneView.LW; x++) darkPixels[(SceneView.LH - 1 - y) * SceneView.LW + x] = new Color32(8, 6, 18, view.Dark[y * SceneView.LW + x]);
            dark.SetPixels32(darkPixels); dark.Apply(false);
            cam.transform.position = c + new Vector3(Random.Range(-sh, sh) * .5f, Random.Range(-sh, sh) * .5f, 0);
        }

        // ---------------- arayüz ----------------
        float k; Rect area; GUIStyle st;
        void Box(float x, float y, float w, float h, Color c) { GUI.color = c; GUI.DrawTexture(new Rect(area.x + x * k, area.y + y * k, w * k, h * k), px); GUI.color = Color.white; }
        void Txt(string s, float x, float y, float w, float h, int size, Color c, TextAnchor a = TextAnchor.UpperLeft, bool wrap = false)
        {
            st.fontSize = Mathf.Max(8, Mathf.RoundToInt(size * k)); st.alignment = a; st.wordWrap = wrap; var r = new Rect(area.x + x * k, area.y + y * k, w * k, h * k);
            st.normal.textColor = new Color(0, 0, 0, c.a * .85f); GUI.Label(new Rect(r.x + k, r.y + k, r.width, r.height), s, st); st.normal.textColor = c; GUI.Label(r, s, st);
        }
        void Bar(float x, float y, float w, float h, double v, Color c) { Box(x - 1, y - 1, w + 2, h + 2, new Color(.05f, .04f, .07f, .85f)); Box(x, y, w * Mathf.Clamp01((float)v), h, c); }

        void OnGUI()
        {
            if (sim == null || Event.current.type != EventType.Repaint) return; if (st == null) st = new GUIStyle(GUI.skin.label) { fontStyle = FontStyle.Bold, padding = new RectOffset(0, 0, 0, 0) };
            k = Mathf.Min(Screen.width / (float)SceneView.W, Screen.height / (float)SceneView.H); area = new Rect((Screen.width - SceneView.W * k) / 2, (Screen.height - SceneView.H * k) / 2, SceneView.W * k, SceneView.H * k);
            var p = sim.P; var ivory = new Color(.93f, .89f, .8f);
            foreach (var l in view.Labels) Txt(l.text, (float)(l.x - view.CamX) - 100, (float)(l.y - view.CamY) - 10, 200, 20, l.small ? 9 : 11, new Color(1, l.small ? .95f : .85f, l.small ? .85f : .5f, Mathf.Clamp01(l.life / 16f)), TextAnchor.MiddleCenter);
            Bar(14, 12, 130, 8, p.hp / sim.MaxHp, new Color(.82f, .2f, .18f)); Bar(14, 24, 100, 5, p.qi / sim.MaxQi, new Color(.3f, .6f, .95f)); if (p.guard < 100) Bar(14, 33, 80, 3, p.guard / 100, new Color(.9f, .8f, .4f));
            for (int i = 0; i < Sim.MaxPot; i++) Box(152 + i * 10, 12, 6, 8, i < p.pot ? new Color(.35f, .8f, .45f) : new Color(.15f, .15f, .15f, .8f));
            Txt("Ustalık " + sim.Mastery, 520, 10, 106, 14, 10, ivory, TextAnchor.UpperRight);
            if (sim.ComboHits > 1) Txt(sim.ComboHits + " VURUŞ", 500, 60, 126, 24, 18, new Color(1, .8f, .35f), TextAnchor.UpperRight);
            foreach (var e in sim.E) if (e.d.mb > 0 && e.st != "dead") { Txt(e.d.name, 170, 316, 300, 14, 11, ivory, TextAnchor.MiddleCenter); Bar(170, 332, 300, 6, e.hp / e.d.hp, new Color(.75f, .15f, .12f)); }
            if (sim.CardT > 0) Txt(sim.Room.name, 120, 70, 400, 30, 20, new Color(ivory.r, ivory.g, ivory.b, Mathf.Clamp01(sim.CardT / 40f)), TextAnchor.MiddleCenter);
            if (sim.Hint != "") Txt(sim.Hint, (float)(p.x - view.CamX) - 100, (float)(p.y - view.CamY) - 76, 200, 14, 10, ivory, TextAnchor.MiddleCenter);
            if (sim.ToastT > 0) Txt(sim.Toast, 70, 290, 500, 20, 11, ivory, TextAnchor.MiddleCenter); if (freshSave > 0) Txt("Kaydedildi", 520, 338, 106, 14, 9, ivory, TextAnchor.UpperRight);
            if (sim.Reading != "") { Box(100, 230, 440, 90, new Color(.06f, .04f, .06f, .92f)); Txt(sim.Reading, 116, 240, 408, 62, 11, ivory, TextAnchor.UpperLeft, true); Txt("[E] Kapat", 116, 304, 408, 12, 9, ivory, TextAnchor.UpperRight); }
            if (sim.TransTo != null) Box(0, 0, 640, 360, new Color(0, 0, 0, 1 - Mathf.Abs(sim.TransT - 10) / 10f));
            if (p.st == "dead" && p.stT > 50) { Box(0, 0, 640, 360, new Color(0, 0, 0, .55f)); Txt("YENİLDİN", 0, 140, 640, 40, 30, new Color(.85f, .2f, .15f), TextAnchor.MiddleCenter); Txt("[E] Son dinlenme noktasından devam et", 0, 190, 640, 20, 11, ivory, TextAnchor.MiddleCenter); }
            if (paused)
            {
                Box(0, 0, 640, 360, new Color(0, 0, 0, .7f)); Txt("DURAKLATILDI", 0, 60, 640, 30, 22, ivory, TextAnchor.MiddleCenter);
                Txt("A / D  yürü        F  koş        Boşluk  zıpla        W / S  tırman, eğil\nJ  yumruk        K  ağır        L  tekme        I  iç enerji\nShift  blok (tam zamanında: savuş)        Q  kaçış        H  iyileş        E  kullan\n\nP  devam        N  yeni oyun (kayıt silinir)", 60, 120, 520, 140, 11, ivory, TextAnchor.UpperCenter);
            }
        }
    }
}
