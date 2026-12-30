Application.EnableVisualStyles(); string[] all = Environment.GetCommandLineArgs(); Rec.Go(new string[] { all[1], all[2], all[3] }); } }
public static class Rec {
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern int FakeKey(int vk, int down);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern int FakeMouse(int msg, int x, int y);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern int FakeWheel(int d, int x, int y);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern void FakeCursor(int x, int y);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern void FakeHan(int on);
  static string live, pics; static bool point; static RecCore core; static RecHook hook; static volatile bool over, ready;
  static void Out(string t) { System.IO.File.WriteAllText(live, t, new System.Text.UTF8Encoding(false)); }
  // 사람이 하는 일을 훅에 먼저 알림 (진짜 윈도우의 차례). 답 = 훅이 먹었나(1)
  static void Hands() {
    while (!ready) System.Threading.Thread.Sleep(5);
    while (!over) {
      string l; try { l = FakeUia.Ask("N"); } catch { return; } if (l == null) return; if (l == "") { System.Threading.Thread.Sleep(12); continue; }
      string[] a = l.Split(' '); int r = 0;
      try {
        if (a[0] == "win") { string[] w = l.Substring(4).Split('\t'); McWin.Wins.Clear(); foreach (string one in w) { string[] f = one.Split('\u0001'); if (f.Length < 9) continue; McWin.Set(int.Parse(f[0]), f[1], f[2], f[3] == "1", false); McTop t = McWin.Wins[McWin.Wins.Count - 1]; t.X = int.Parse(f[4]); t.Y = int.Parse(f[5]); t.W = int.Parse(f[6]); t.Ht = int.Parse(f[7]); t.Max = f[8] == "1"; } }
        else if (a[0] == "m") FakeCursor(int.Parse(a[1]), int.Parse(a[2]));
        else if (a[0] == "b") r = FakeMouse(int.Parse(a[1]), int.Parse(a[2]), int.Parse(a[3]));
        else if (a[0] == "w") r = FakeWheel(int.Parse(a[1]), int.Parse(a[2]), int.Parse(a[3]));
        else if (a[0] == "k") r = FakeKey(int.Parse(a[1]), int.Parse(a[2]));
        else if (a[0] == "h") FakeHan(int.Parse(a[1]));
      } catch (Exception e) { FakeUia.Ask("! " + e.Message.Replace("\n", " ")); }
      FakeUia.Ask("D " + r);
    }
  }
  static Button Btn(FlowLayoutPanel bar, string t, EventHandler f) { Button b = new Button(); b.Text = t; b.AutoSize = true; b.Click += f; bar.Controls.Add(b); return b; }
  static void End() {
    if (over) return; hook.Active = false; hook.Stop(); core.EndText();
    if (core.Copy().Length > 0) { if (pics != "") try { core.SavePics(pics); } catch { } System.Drawing.Rectangle b = Screen.PrimaryScreen.Bounds; Out(core.ToJson("녹화 " + DateTime.Now.ToString("yyyy-MM-dd HH:mm"), b.Width, b.Height)); } else Out("");
    over = true; form.Close();
  }
  static Form form; static string last = ""; static bool on; static Form pop; static FlowLayoutPanel box; static RecPoint shown;
  static void Row(int n, string text, bool can) {
    Label l = new Label(); l.AutoSize = true; l.MinimumSize = new System.Drawing.Size(300, 0); l.MaximumSize = new System.Drawing.Size(420, 0); l.Padding = new Padding(6, 5, 6, 5); l.Margin = new Padding(0); l.UseMnemonic = false; l.Text = text;
    if (n == 0) l.Font = new System.Drawing.Font(form.Font, System.Drawing.FontStyle.Bold); else if (!can) l.ForeColor = System.Drawing.Color.Gray; else { l.Click += delegate { hook.Choose(n); }; }
    box.Controls.Add(l);
  }
  static void PopTick() {
    RecPoint p = hook.Menu; if (ReferenceEquals(p, shown)) return; shown = p; if (p == null) { pop.Hide(); return; }
    box.Controls.Clear(); Row(0, p.Target == null ? "이 자리" : p.Text(), false);
    string[] names = { "", "마우스 올리기", "글자 읽어 변수에 담기", "보일 때까지 기다리기", "사라질 때까지 기다리기", "지금 글자가 맞는지 확인" };
    for (int n = 1; n <= 5; n++) { string why = p.Why(n); Row(n, n + "  " + names[n] + (why != "" ? " — " + why : n == 2 ? "\n     " + p.ReadLine() : n == 5 ? "\n     다음에도 '" + p.Seen + "' 이어야 해요" : ""), why == ""); }
    Row(9, "Esc  그만", true); System.Drawing.Size s = box.PreferredSize; pop.ClientSize = new System.Drawing.Size(s.Width + 4, s.Height + 4);
    System.Drawing.Rectangle a = Screen.PrimaryScreen.WorkingArea; int d = 18; pop.Location = new System.Drawing.Point(p.X + d + pop.Width <= a.Right ? p.X + d : Math.Max(a.Left, p.X - d - pop.Width), p.Y + d + pop.Height <= a.Bottom ? p.Y + d : Math.Max(a.Top, p.Y - d - pop.Height)); pop.Show();
  }
  public static void Go(string[] args) {
    live = args[0]; pics = args[1]; point = args[2] == "1"; int barH = 40; Wire.On(); FakeHan(1);
    core = new RecCore(); hook = new RecHook(core, false); if (pics != "" && !point) hook.Pics = 1;
    form = new Form(); form.MinimizeBox = false; form.MaximizeBox = false; form.Text = point ? "화면에서 집기 — 매크로 설계소" : "동작 녹화 — 매크로 설계소"; form.TopMost = true; form.StartPosition = FormStartPosition.Manual; form.ShowInTaskbar = false;
    form.Font = new System.Drawing.Font("Malgun Gothic", 9.5f); form.ClientSize = new System.Drawing.Size(380, point ? 110 : 350); System.Drawing.Rectangle wa = Screen.PrimaryScreen.Bounds; form.Location = new System.Drawing.Point(wa.Right - 380 - 14, wa.Bottom - barH - (point ? 110 : 350) - 36);
    Label status = new Label(); status.Dock = DockStyle.Top; status.Height = 62; status.Padding = new Padding(8, 6, 8, 0); status.Text = "";
    FlowLayoutPanel bar = new FlowLayoutPanel(); bar.Dock = DockStyle.Top; bar.AutoSize = true; bar.AutoSizeMode = AutoSizeMode.GrowAndShrink; bar.Padding = new Padding(4); bar.WrapContents = true;
    FlowLayoutPanel opt = new FlowLayoutPanel(); opt.Dock = DockStyle.Top; opt.AutoSize = true; opt.AutoSizeMode = AutoSizeMode.GrowAndShrink; opt.Padding = new Padding(4, 0, 4, 2);
    CheckBox cWait = new CheckBox(); cWait.Text = "기다린 시간도 기록"; cWait.AutoSize = true; cWait.Checked = true; CheckBox cName = new CheckBox(); cName.Text = "단추·링크는 이름으로 찾기"; cName.AutoSize = true; cName.Checked = true; opt.Controls.Add(cWait); opt.Controls.Add(cName);
    cWait.CheckedChanged += delegate { core.RecordWaits = cWait.Checked; }; cName.CheckedChanged += delegate { core.UseNames = cName.Checked; };
    ListBox lb = new ListBox(); lb.Dock = DockStyle.Fill; lb.IntegralHeight = false; lb.HorizontalScrollbar = true;
    Label hint = new Label(); hint.Dock = DockStyle.Bottom; hint.Height = 58; hint.Padding = new Padding(8, 2, 8, 2);
    hint.Text = HINT;
    if (!point) {
      Btn(bar, "■ 끝내고 프로그램으로 (F9)", delegate { End(); });
      Btn(bar, "고른 줄 지우기", delegate { if (lb.SelectedIndex < 0) { MessageBox.Show(form, "지울 동작을 목록에서 고르세요.", "동작 녹화"); return; } core.RemoveAt(lb.SelectedIndex); });
      Btn(bar, "녹화 버리기", delegate {
        bool act = hook.Active; if (act) { hook.Active = false; core.EndText(); core.PauseClock(hook.Now); }
        int n = core.Copy().Length; if (n > 0 && MessageBox.Show(form, "지금 녹화한 동작 " + n + "개를 버리고 끝낼까요?\n전부터 있던 동작은 그대로 있어요.", "동작 녹화", MessageBoxButtons.YesNo) != DialogResult.Yes) { if (act && !over) { core.ResumeClock(hook.Now); hook.Active = true; } return; }
        if (over) return; core.Clear(); End();
      });
      form.Controls.Add(lb); form.Controls.Add(opt); form.Controls.Add(bar); form.Controls.Add(status); form.Controls.Add(hint);
    } else form.Controls.Add(status);
    pop = new Form(); pop.FormBorderStyle = FormBorderStyle.None; pop.ShowInTaskbar = false; pop.TopMost = true; pop.StartPosition = FormStartPosition.Manual; pop.Font = form.Font; pop.BackColor = System.Drawing.Color.FromArgb(94, 53, 177);
    box = new FlowLayoutPanel(); box.FlowDirection = FlowDirection.TopDown; box.WrapContents = false; box.AutoSize = true; box.AutoSizeMode = AutoSizeMode.GrowAndShrink; box.BackColor = System.Drawing.Color.White; box.Padding = new Padding(6); box.Location = new System.Drawing.Point(2, 2); pop.Controls.Add(box);
    System.Threading.Thread hands = new System.Threading.Thread(Hands); hands.IsBackground = true; hands.Start();
    form.Shown += delegate {
      System.Threading.ThreadPool.QueueUserWorkItem(delegate {
        try {
          FakeUia.Sync(true); try { FakeUia.At("W").FakeHandle = 88; } catch { }
          string w = FakeUia.Ask("W"); foreach (string one in w.Split('\t')) { string[] f = one.Split('\u0001'); if (f.Length < 9) continue; McWin.Set(int.Parse(f[0]), f[1], f[2], f[3] == "1", false); McTop t = McWin.Wins[McWin.Wins.Count - 1]; t.X = int.Parse(f[4]); t.Y = int.Parse(f[5]); t.W = int.Parse(f[6]); t.Ht = int.Parse(f[7]); t.Max = f[8] == "1"; if (f.Length > 9) t.Url = f[9]; }
          if (point) hook.StartPoint(); else { core.RecordWaits = true; core.UseNames = true; core.ResetClock(); core.StartScene(); hook.Start(); hook.Active = true; }
          on = true; ready = true; FakeUia.Ask("R");
        } catch (Exception e) { FakeUia.Ask("! " + e.ToString().Replace("\n", " ")); }
      });
    };
    System.Windows.Forms.Timer tm = new System.Windows.Forms.Timer(); tm.Interval = 200;
    tm.Tick += delegate {
      if (over || !on) return;
      try {
        int sig = hook.Signal; if (sig != 0) { hook.Signal = 0; if (sig == 2) { if (point) { hook.StopPoint(); over = true; form.Close(); return; } End(); return; } if (sig == 1 && !point) { hook.Active = !hook.Active; if (!hook.Active) { core.EndText(); core.PauseClock(hook.Now); } else core.ResumeClock(hook.Now); } }
        if (point) {
          RecPoint p = hook.Take(); if (p != null) { hook.StopPoint(); Out(p.Json()); over = true; form.Close(); return; }
          hook.Look(); status.Text = "집을 것 위에 마우스를 올리고 F8 을 누르세요 (눌러지지 않아요)\nF9 = 그만\n" + hook.PointStatus(); return;
        }
        PopTick(); string[] snap = core.Snapshot(); string j = string.Join("\n", snap);
        if (j != last) {
          int sel = lb.SelectedIndex; lb.BeginUpdate(); lb.Items.Clear(); foreach (string x in snap) lb.Items.Add(x); lb.EndUpdate(); if (lb.Items.Count > 0) lb.TopIndex = lb.Items.Count - 1; last = j;
          string[] q = new string[snap.Length]; for (int i = 0; i < snap.Length; i++) q[i] = RecCore.J(snap[i]); Out("{\"kind\":\"macro-studio-live\",\"lines\":[" + string.Join(",", q) + "]}");
        }
        status.Text = hook.Active ? "● 녹화 중 (" + snap.Length + "개) — 평소처럼 클릭·입력하세요. F9 = 끝\n" + (hook.Word != "" ? hook.Word : hook.Asking ? "마우스 아래 것을 읽는 중…" : "누르는 것은 진짜로 눌려요. 저장·상신은 해도 될 때만 누르세요.") : "|| 잠깐 멈춤 — F8 = 계속, F9 = 녹화 끝";
      } catch (Exception e) { FakeUia.Ask("! " + e.Message.Replace("\n", " ")); }
    };
    form.FormClosing += delegate { if (!over && !point) { hook.Active = false; hook.Stop(); core.EndText(); if (core.Copy().Length > 0) { System.Drawing.Rectangle b = Screen.PrimaryScreen.Bounds; if (pics != "") try { core.SavePics(pics); } catch { } Out(core.ToJson("녹화 " + DateTime.Now.ToString("yyyy-MM-dd HH:mm"), b.Width, b.Height)); } else Out(""); over = true; } tm.Stop(); pop.Dispose(); };
    tm.Start(); Application.Run(form); over = true; Environment.Exit(0);
