using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;
using Windows.Storage.Streams;
using System.Diagnostics;
using System.Text.RegularExpressions;

internal record Word(string Text, double X, double Y, double W, double H);

internal static class Lens
{
    internal static async Task<List<Word>> Read(Bitmap bitmap, string language)
    {
        var words = await Pass(bitmap, language);
        foreach (double scale in new[] { 0.5, 0.65, 1.55 })
        {
            int width = (int)Math.Round(bitmap.Width * scale), height = (int)Math.Round(bitmap.Height * scale);
            if (Math.Min(width, height) < 32 || Math.Max(width, height) > OcrEngine.MaxImageDimension) continue;
            using var alternate = new Bitmap(width, height);
            using (var g = Graphics.FromImage(alternate))
            {
                g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBilinear;
                g.PixelOffsetMode = System.Drawing.Drawing2D.PixelOffsetMode.Half; g.DrawImage(bitmap, 0, 0, width, height);
            }
            var more = await Pass(alternate, language);
            var existing = words.ToArray();
            foreach (var w in more)
            {
                var candidate = new Word(w.Text, w.X / scale, w.Y / scale, w.W / scale, w.H / scale);
                if (!existing.Any(old => Math.Abs(old.Y - candidate.Y) < (old.H + candidate.H) * 0.45
                    && old.X < candidate.X + candidate.W && candidate.X < old.X + old.W))
                    words.Add(candidate);
            }
        }
        return words;
    }
    static async Task<List<Word>> Pass(Bitmap bitmap, string language)
    {
        var engine = OcrEngine.TryCreateFromLanguage(new Windows.Globalization.Language(language))
            ?? throw new InvalidOperationException("Install an OCR language in Windows Settings.");
        using var stream = new InMemoryRandomAccessStream();
        using (var output = stream.AsStreamForWrite())
        {
            bitmap.Save(output, ImageFormat.Png);
            await output.FlushAsync();
            stream.Seek(0);
            var decoder = await Windows.Graphics.Imaging.BitmapDecoder.CreateAsync(stream);
            using var pixels = await decoder.GetSoftwareBitmapAsync(BitmapPixelFormat.Bgra8, BitmapAlphaMode.Premultiplied);
            var result = await engine.RecognizeAsync(pixels);
            return result.Lines.SelectMany(line => line.Words).Select(w =>
            {
                var r = w.BoundingRect;
                return new Word(w.Text, r.X, r.Y + r.Height / 2, r.Width, r.Height);
            }).ToList();
        }
    }

    // Group words by baseline, then merge overlapping horizontal spans across rows.
    internal static string Arrange(List<Word> words, double gap, bool table)
    {
        if (words.Count == 0) return "";
        double height = words.Select(w => w.H).Order().ElementAt(words.Count / 2);
        List<List<Word>> lines = [];
        foreach (var word in words.OrderBy(w => w.Y))
        {
            if (lines.Count == 0 || Math.Abs(lines[^1].Average(w => w.Y) - word.Y) > height * 0.63)
                lines.Add([]);
            lines[^1].Add(word);
        }
        List<double> starts = [];
        double edge = double.NegativeInfinity;
        foreach (var word in words.OrderBy(w => w.X))
        {
            if (word.X > edge + height * gap) starts.Add(word.X);
            edge = Math.Max(edge, word.X + word.W);
        }
        return string.Join(Environment.NewLine, lines.Select(line =>
        {
            string[] cells = new string[table ? starts.Count : 1];
            foreach (var word in line.OrderBy(w => w.X))
            {
                int index = table ? starts.FindLastIndex(x => x <= word.X) : 0;
                cells[index] = string.IsNullOrEmpty(cells[index]) ? word.Text : cells[index] + " " + word.Text;
            }
            return string.Join("\t", cells);
        }));
    }
}
internal class Window : Form
{
    [DllImport("user32.dll", SetLastError = true)]
    static extern bool RegisterHotKey(IntPtr hWnd, int id, uint modifiers, uint key);
    [DllImport("user32.dll")]
    static extern bool UnregisterHotKey(IntPtr hWnd, int id);
    readonly TextBox result = new() { Multiline = true, AcceptsTab = true, ScrollBars = ScrollBars.Both, WordWrap = false, Dock = DockStyle.Fill, Font = new Font("Consolas", 13) };
    readonly PictureBox preview = new() { Dock = DockStyle.Fill, SizeMode = PictureBoxSizeMode.Zoom, BackColor = Color.White };
    readonly ComboBox lang = new() { DropDownStyle = ComboBoxStyle.DropDownList, Width = 80 };
    readonly CheckBox table = new() { Text = "Table", Checked = true, AutoSize = true };
    readonly NumericUpDown gap = new() { Minimum = 0, Maximum = 10, Increment = 0.25M, DecimalPlaces = 2, Value = 1.25M, Width = 78 };
    readonly Label status = new() { AutoSize = true, Text = "Paste a screenshot or drag an image here." };
    readonly FlowLayoutPanel toolbar = new() { Dock = DockStyle.Fill, AutoSize = true };
    List<Word> words = [];
    bool busy;
    public Window()
    {
        Text = "OMNI Lens   /   Screenshot to table"; Width = 1050; Height = 730; MinimumSize = new Size(680, 520);
        Font = new Font("Segoe UI", 11); Padding = new Padding(16); BackColor = Color.FromArgb(244, 245, 239);
        var layout = new TableLayoutPanel() { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 4 };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 50));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 50));
        layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        Controls.Add(layout); layout.Controls.Add(toolbar); layout.Controls.Add(preview); layout.Controls.Add(result); layout.Controls.Add(status);
        foreach (var language in OcrEngine.AvailableRecognizerLanguages) lang.Items.Add(language.LanguageTag);
        if (lang.Items.Count > 0) lang.SelectedIndex = 0;
        Add("Open image", () => { using var dialog = new OpenFileDialog() { Filter = "Images|*.png;*.jpg;*.jpeg;*.bmp" }; if (dialog.ShowDialog() == DialogResult.OK) Open(dialog.FileName); });
        Add("Paste screenshot", Paste);
        toolbar.Controls.Add(lang); toolbar.Controls.Add(table);
        toolbar.Controls.Add(new Label() { Text = "Gap", AutoSize = true }); toolbar.Controls.Add(gap);
        Add("Copy", Copy);
        Add("Copy + OMNI", () =>
        {
            var file = Path.Combine(AppContext.BaseDirectory, "omni.html");
            if (!File.Exists(file)) throw new FileNotFoundException("Keep omni.html next to OMNI-Lens.exe.");
            Copy(); Process.Start(new ProcessStartInfo(file) { UseShellExecute = true });
        });
        lang.SelectedIndexChanged += async (_, _) => { if (preview.Image is Bitmap b) await Recognize(new Bitmap(b)); };
        table.CheckedChanged += (_, _) => Arrange(); gap.ValueChanged += (_, _) => Arrange();
        AllowDrop = true; DragEnter += (_, e) => { if (e.Data?.GetDataPresent(DataFormats.FileDrop) == true) e.Effect = DragDropEffects.Copy; };
        DragDrop += (_, e) => { if (e.Data?.GetData(DataFormats.FileDrop) is string[] files && files.Length > 0) Open(files[0]); };
        Shown += (_, _) => status.Text = RegisterHotKey(Handle, 1, 0x4003, 0x4F) ? "Ctrl + Alt + O reads a copied screenshot while Lens is open. Review OCR before copying." : "Hotkey unavailable. Use Paste screenshot.";
        FormClosed += (_, _) => { UnregisterHotKey(Handle, 1); preview.Image?.Dispose(); };
    }
    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x0312 && m.WParam == 1) { WindowState = FormWindowState.Normal; Activate(); Paste(); }
        base.WndProc(ref m);
    }
    void Add(string name, Action run)
    {
        Button b = new() { Text = name, AutoSize = true, BackColor = Color.FromArgb(22, 62, 50), ForeColor = Color.White, FlatStyle = FlatStyle.Flat };
        b.Click += (_, _) => { try { run(); } catch (Exception e) { status.Text = e.Message; } };
        toolbar.Controls.Add(b);
    }
    void Copy()
    {
        if (string.IsNullOrWhiteSpace(result.Text)) throw new InvalidOperationException("No text to copy.");
        Clipboard.SetText(Regex.Replace(result.Text, @"(^|[\t\n])(?= *[=+@-])", "$1'"));
        status.Text = "Copied. Paste into a spreadsheet or OMNI Source. Formula prefixes escaped.";
    }
    void Open(string path)
    {
        try { using var image = Image.FromFile(path); _ = Recognize(new Bitmap(image)); } catch (Exception e) { status.Text = e.Message; }
    }
    void Paste()
    {
        try { using var image = Clipboard.GetImage(); if (image == null) { status.Text = "Copy an image first."; return; } _ = Recognize(new Bitmap(image)); } catch (Exception e) { status.Text = e.Message; }
    }
    async Task Recognize(Bitmap image)
    {
        if (busy) { image.Dispose(); return; }
        busy = true; toolbar.Enabled = false; words.Clear(); result.Clear();
        preview.Image?.Dispose(); preview.Image = image; status.Text = "Reading locally…";
        try
        {
            if (lang.SelectedItem is not string language) throw new InvalidOperationException("Install an OCR language pack in Windows Settings.");
            if (Math.Max(image.Width, image.Height) > OcrEngine.MaxImageDimension) throw new InvalidOperationException("Crop the image to " + OcrEngine.MaxImageDimension + " pixels per side.");
            words = await Lens.Read(image, language);
            if (!IsDisposed) Arrange();
        }
        catch (Exception e) { if (!IsDisposed) status.Text = e.Message; }
        finally { busy = false; if (!IsDisposed) toolbar.Enabled = true; }
    }
    void Arrange()
    {
        result.Text = Lens.Arrange(words, (double)gap.Value, table.Checked);
        status.Text = words.Count == 0 ? "No text found. Try a larger crop." : "Review OCR and edit below the image. Changing Gap replaces manual edits.";
    }
}
internal static class Program
{
    [STAThread]
    static int Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        if (args.Length == 3 && args[0] == "--ocr")
        {
            using var image = new Bitmap(args[1]);
            var language = OcrEngine.AvailableRecognizerLanguages.First().LanguageTag;
            var words = Task.Run(() => Lens.Read(image, language)).GetAwaiter().GetResult();
            File.WriteAllText(args[2], Lens.Arrange(words, 1.25, true)); return 0;
        }
        Application.Run(new Window()); return 0;
    }
}





