using System.Runtime.InteropServices;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;

namespace WebWatch;

static class Program
{
    [STAThread]
    static void Main()
    {
        using var mutex = new Mutex(true, "WebWatch.SingleInstance", out var first);
        if (!first) return;
        ApplicationConfiguration.Initialize();
        try { Application.Run(new WidgetForm()); }
        catch (WebView2RuntimeNotFoundException)
        {
            MessageBox.Show("Microsoft Edge WebView2 ランタイムが見つかりません。\nMicrosoft のサイトからインストールしてください。", "置き時計");
        }
    }
}

enum Layer { Top, Normal, Bottom }

sealed class Config
{
    public int X { get; set; } = int.MinValue;
    public int Y { get; set; }
    /// 面積の平方根。デザインの縦横比が変わっても見た目の大きさを保つ
    public double Size { get; set; } = 260;
    /// 前回のデザインの縦横比。起動直後から正しい形で置くために覚えておく
    public double Ratio { get; set; } = 2.5;
    public Layer Layer { get; set; } = Layer.Top;
    public bool ClickThrough { get; set; }
    public bool Locked { get; set; }

    public static readonly string Dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "WebWatch");
    static readonly string File_ = Path.Combine(Dir, "widget.json");

    public static Config Load()
    {
        try { return JsonSerializer.Deserialize<Config>(File.ReadAllText(File_)) ?? new(); }
        catch (Exception e) when (e is IOException or JsonException or UnauthorizedAccessException) { return new(); }
    }
    public void Save()
    {
        try { Directory.CreateDirectory(Dir); File.WriteAllText(File_, JsonSerializer.Serialize(this)); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
    }
}

/// 時計のページを開く WebView2。両方の窓で同じ環境（=同じ保存データ）を使う
static class Web
{
    public const string Host = "web-watch.example";
    static Task<CoreWebView2Environment>? env;

    public static async Task<CoreWebView2Controller> Open(IntPtr hwnd, string view, Color back)
    {
        env ??= CoreWebView2Environment.CreateAsync(null, Path.Combine(Config.Dir, "WebView2"));
        var c = await (await env).CreateCoreWebView2ControllerAsync(hwnd);
        c.DefaultBackgroundColor = back;
        var w = c.CoreWebView2;
        w.SetVirtualHostNameToFolderMapping(Host, Path.Combine(AppContext.BaseDirectory, "web"), CoreWebView2HostResourceAccessKind.DenyCors);
        w.Settings.AreDefaultContextMenusEnabled = false;
        w.Settings.IsStatusBarEnabled = false;
        w.Settings.IsZoomControlEnabled = false;
        w.Settings.AreBrowserAcceleratorKeysEnabled = false;
        w.Settings.AreDevToolsEnabled = false;
        w.NewWindowRequested += (_, e) => e.Handled = true;
        w.NavigationStarting += (_, e) => e.Cancel = !e.Uri.StartsWith($"https://{Host}/");
        w.Navigate($"https://{Host}/index.html?view={view}");
        return c;
    }
}

sealed class WidgetForm : Form
{
    readonly Config cfg = Config.Load();
    readonly NotifyIcon tray;
    readonly ContextMenuStrip menu = new();
    CoreWebView2Controller? web;
    SettingsForm? settings;
    bool ready;

    public WidgetForm()
    {
        Text = "置き時計";
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        StartPosition = FormStartPosition.Manual;
        BackColor = Color.Black;
        MinimumSize = new Size(60, 60);
        using var s = typeof(WidgetForm).Assembly.GetManifestResourceStream("app.ico")!;
        Icon = new Icon(s);
        tray = new NotifyIcon { Icon = new Icon(Icon, SystemInformation.SmallIconSize), Text = "置き時計", Visible = true, ContextMenuStrip = menu };
        tray.MouseClick += (_, e) => { if (e.Button == MouseButtons.Left) ToggleShown(); };
        menu.Opening += (_, e) => { BuildMenu(); e.Cancel = false; };
        BuildMenu();
        SystemEvents.DisplaySettingsChanged += OnDisplayChanged;
    }

    protected override CreateParams CreateParams
    {
        get { var p = base.CreateParams; p.ExStyle |= Native.WS_EX_TOOLWINDOW; return p; }
    }

    protected override async void OnLoad(EventArgs e)
    {
        base.OnLoad(e);
        /* 空の領域で「ぼかし」を有効にすると、窓が画素単位で透過になる */
        var rgn = Native.CreateRectRgn(0, 0, -1, -1);
        var bb = new Native.BLURBEHIND { dwFlags = 3, fEnable = true, hRgnBlur = rgn };
        Native.DwmEnableBlurBehindWindow(Handle, ref bb);
        Native.DeleteObject(rgn);

        if (cfg.X == int.MinValue)
        {
            var wa = Screen.PrimaryScreen!.WorkingArea;
            var s = Fit();
            (cfg.X, cfg.Y) = (wa.Right - s.Width - 32, wa.Top + 32);
        }
        Location = new Point(cfg.X, cfg.Y);
        Resized(keepCenter: false);
        ApplyLayer(); ApplyClickThrough();
        try
        {
            web = await Web.Open(Handle, "widget", Color.Transparent);
            web.CoreWebView2.WebMessageReceived += OnMessage;
            web.Bounds = ClientRectangle;
            ready = true;
        }
        catch (Exception ex)
        {
            MessageBox.Show("時計を表示できませんでした。\n" + ex.Message, "置き時計");
            Close();
        }
    }

    protected override void OnPaintBackground(PaintEventArgs e) => e.Graphics.Clear(Color.Transparent);
    protected override void OnResize(EventArgs e) { base.OnResize(e); if (web != null) web.Bounds = ClientRectangle; }
    protected override void OnMove(EventArgs e) { base.OnMove(e); web?.NotifyParentWindowPositionChanged(); }

    /* ---------- 大きさと位置 ---------- */
    double Dpi => DeviceDpi / 96.0;
    Size Fit()
    {
        var a = cfg.Size * Dpi;
        return new Size((int)Math.Round(a * Math.Sqrt(cfg.Ratio)), (int)Math.Round(a / Math.Sqrt(cfg.Ratio)));
    }
    void Resized(bool keepCenter = true)
    {
        var s = Fit(); var p = Location;
        if (keepCenter) p.Offset((Width - s.Width) / 2, (Height - s.Height) / 2);
        Bounds = Clamp(new Rectangle(p, s));
        Remember();
    }
    /* モニターを外しても画面外に取り残されないようにする */
    static Rectangle Clamp(Rectangle r)
    {
        var wa = Screen.FromRectangle(r).WorkingArea;
        r.X = Math.Max(wa.Left, Math.Min(r.X, wa.Right - r.Width));
        r.Y = Math.Max(wa.Top, Math.Min(r.Y, wa.Bottom - r.Height));
        return r;
    }
    void Remember() { (cfg.X, cfg.Y) = (Left, Top); cfg.Save(); }
    void OnDisplayChanged(object? s, EventArgs e) => BeginInvoke(() => Resized(false));

    /* ---------- ページからの依頼 ---------- */
    void OnMessage(object? s, CoreWebView2WebMessageReceivedEventArgs e)
    {
        using var d = JsonDocument.Parse(e.WebMessageAsJson);
        var m = d.RootElement;
        switch (m.GetProperty("t").GetString())
        {
            case "ratio": cfg.Ratio = Math.Clamp(m.GetProperty("v").GetDouble(), 0.2, 5); Resized(); break;
            case "drag": if (!cfg.Locked) BeginInvoke(() => Drag(Native.HTCAPTION)); break;
            case "resize": if (!cfg.Locked) BeginInvoke(() => Drag(Native.HTBOTTOMRIGHT)); break;
            case "menu": BeginInvoke(() => { Native.SetForegroundWindow(Handle); menu.Show(Cursor.Position); }); break;
            case "settings": BeginInvoke(OpenSettings); break;
        }
    }
    void Drag(int hit)
    {
        Native.ReleaseCapture();
        Native.SendMessage(Handle, Native.WM_NCLBUTTONDOWN, hit, 0);
    }
    void OpenSettings()
    {
        if (settings is { IsDisposed: false }) { settings.WindowState = FormWindowState.Normal; settings.Activate(); return; }
        settings = new SettingsForm(Icon!);
        settings.Show();
    }

    /* ---------- メニュー ---------- */
    void BuildMenu()
    {
        menu.Items.Clear();
        void Add(ToolStripItemCollection to, string t, Action a, bool check = false) =>
            to.Add(new ToolStripMenuItem(t, null, (_, _) => a()) { Checked = check });
        var it = menu.Items;
        Add(it, "設定...", OpenSettings);
        Add(it, "次のデザイン", () => Step(1));
        Add(it, "前のデザイン", () => Step(-1));
        it.Add(new ToolStripSeparator());
        var size = new ToolStripMenuItem("大きさ");
        foreach (var (n, v) in new[] { ("小", 160), ("中", 260), ("大", 400), ("特大", 600) })
            Add(size.DropDownItems, n, () => { cfg.Size = v; Resized(); }, Math.Abs(cfg.Size - v) < 1);
        it.Add(size);
        var layer = new ToolStripMenuItem("重なり");
        foreach (var (n, v) in new[] { ("常に手前", Layer.Top), ("通常", Layer.Normal), ("常に奥（デスクトップ側）", Layer.Bottom) })
            Add(layer.DropDownItems, n, () => { cfg.Layer = v; ApplyLayer(); cfg.Save(); }, cfg.Layer == v);
        it.Add(layer);
        Add(it, "位置と大きさを固定", () => { cfg.Locked = !cfg.Locked; cfg.Save(); }, cfg.Locked);
        Add(it, "クリックを後ろに通す", () => { cfg.ClickThrough = !cfg.ClickThrough; ApplyClickThrough(); cfg.Save(); }, cfg.ClickThrough);
        Add(it, "Windows 起動時に開始", ToggleStartup, StartupOn);
        it.Add(new ToolStripSeparator());
        Add(it, Visible ? "時計を隠す" : "時計を表示", ToggleShown);
        Add(it, "終了", Close);
    }
    void Step(int n) { if (ready) web!.CoreWebView2.PostWebMessageAsJson($"{{\"t\":\"step\",\"n\":{n}}}"); }
    void ToggleShown()
    {
        Visible = !Visible;
        if (web != null) web.IsVisible = Visible;
        if (Visible) ApplyLayer();
    }

    void ApplyLayer()
    {
        TopMost = cfg.Layer == Layer.Top;
        if (cfg.Layer == Layer.Bottom) Native.SetWindowPos(Handle, Native.HWND_BOTTOM, 0, 0, 0, 0, 0x13);
    }
    void ApplyClickThrough()
    {
        var ex = Native.GetWindowLongPtr(Handle, -20).ToInt64();
        const long bits = Native.WS_EX_TRANSPARENT | Native.WS_EX_LAYERED;
        Native.SetWindowLongPtr(Handle, -20, new IntPtr(cfg.ClickThrough ? ex | bits : ex & ~bits));
        if (cfg.ClickThrough) Native.SetLayeredWindowAttributes(Handle, 0, 255, 2);
    }

    const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
    static bool StartupOn
    {
        get { using var k = Registry.CurrentUser.OpenSubKey(RunKey); return k?.GetValue("WebWatch") is string v && v.Trim('"').Equals(Environment.ProcessPath, StringComparison.OrdinalIgnoreCase); }
    }
    static void ToggleStartup()
    {
        var on = StartupOn;
        using var k = Registry.CurrentUser.CreateSubKey(RunKey);
        if (on) k.DeleteValue("WebWatch", false); else k.SetValue("WebWatch", $"\"{Environment.ProcessPath}\"");
    }

    protected override void WndProc(ref Message m)
    {
        switch (m.Msg)
        {
            case Native.WM_WINDOWPOSCHANGING when cfg.Layer == Layer.Bottom:
                var wp = Marshal.PtrToStructure<Native.WINDOWPOS>(m.LParam);
                wp.hwndInsertAfter = Native.HWND_BOTTOM; wp.flags &= ~4u;   /* SWP_NOZORDER を外す */
                Marshal.StructureToPtr(wp, m.LParam, false);
                break;
            case Native.WM_SIZING:   /* 縦横比を保ったまま伸縮する */
                var r = Marshal.PtrToStructure<Native.RECT>(m.LParam);
                var w = Math.Max(Math.Max(r.R - r.L, (r.B - r.T) * cfg.Ratio), 90 * Dpi * Math.Sqrt(cfg.Ratio));
                r.R = r.L + (int)w; r.B = r.T + (int)(w / cfg.Ratio);
                Marshal.StructureToPtr(r, m.LParam, false);
                m.Result = 1;
                return;
            case Native.WM_EXITSIZEMOVE:
                cfg.Size = Math.Sqrt((double)Width * Height) / Dpi;
                Remember();
                break;
        }
        base.WndProc(ref m);
    }
    protected override void OnDpiChanged(DpiChangedEventArgs e) { base.OnDpiChanged(e); BeginInvoke(() => { var s = Fit(); if (s != Size) Size = s; }); }

    protected override void OnFormClosed(FormClosedEventArgs e)
    {
        SystemEvents.DisplaySettingsChanged -= OnDisplayChanged;
        tray.Visible = false; tray.Dispose();
        web?.Close();
        base.OnFormClosed(e);
    }
}

sealed class SettingsForm : Form
{
    CoreWebView2Controller? web;
    public SettingsForm(Icon icon)
    {
        Text = "置き時計の設定"; Icon = icon;
        AutoScaleMode = AutoScaleMode.Dpi;
        BackColor = Color.FromArgb(0x16, 0x19, 0x1d);
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(980, 680); MinimumSize = new Size(420, 480);
    }
    protected override async void OnLoad(EventArgs e)
    {
        base.OnLoad(e);
        ClientSize = new Size(980 * DeviceDpi / 96, 680 * DeviceDpi / 96); CenterToScreen();
        var dark = 1; Native.DwmSetWindowAttribute(Handle, 20, ref dark, 4);
        try
        {
            var c = await Web.Open(Handle, "settings", BackColor);
            if (IsDisposed) { c.Close(); return; }
            web = c; web.Bounds = ClientRectangle;
        }
        catch (Exception ex) when (!IsDisposed) { MessageBox.Show(this, "設定を開けませんでした。\n" + ex.Message, "置き時計"); }
        catch (Exception) { /* 開く途中で閉じられた */ }
    }
    protected override void OnResize(EventArgs e) { base.OnResize(e); if (web != null && WindowState != FormWindowState.Minimized) web.Bounds = ClientRectangle; }
    protected override void OnFormClosed(FormClosedEventArgs e) { web?.Close(); base.OnFormClosed(e); }
}

static class Native
{
    public const int WM_NCLBUTTONDOWN = 0xA1, WM_WINDOWPOSCHANGING = 0x46, WM_SIZING = 0x214, WM_EXITSIZEMOVE = 0x232;
    public const int HTCAPTION = 2, HTBOTTOMRIGHT = 17;
    public const int WS_EX_TOOLWINDOW = 0x80, WS_EX_TRANSPARENT = 0x20, WS_EX_LAYERED = 0x80000;
    public static readonly IntPtr HWND_BOTTOM = 1;

    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
    [StructLayout(LayoutKind.Sequential)] public struct WINDOWPOS { public IntPtr hwnd, hwndInsertAfter; public int x, y, cx, cy; public uint flags; }
    [StructLayout(LayoutKind.Sequential)] public struct BLURBEHIND { public uint dwFlags; [MarshalAs(UnmanagedType.Bool)] public bool fEnable; public IntPtr hRgnBlur; [MarshalAs(UnmanagedType.Bool)] public bool fTransition; }

    [DllImport("dwmapi.dll")] public static extern int DwmEnableBlurBehindWindow(IntPtr h, ref BLURBEHIND b);
    [DllImport("dwmapi.dll")] public static extern int DwmSetWindowAttribute(IntPtr h, int attr, ref int v, int size);
    [DllImport("gdi32.dll")] public static extern IntPtr CreateRectRgn(int l, int t, int r, int b);
    [DllImport("gdi32.dll")] public static extern bool DeleteObject(IntPtr o);
    [DllImport("user32.dll")] public static extern bool ReleaseCapture();
    [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint f);
    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] public static extern IntPtr GetWindowLongPtr(IntPtr h, int i);
    [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")] public static extern IntPtr SetWindowLongPtr(IntPtr h, int i, IntPtr v);
    [DllImport("user32.dll")] public static extern bool SetLayeredWindowAttributes(IntPtr h, uint key, byte alpha, uint f);
}
