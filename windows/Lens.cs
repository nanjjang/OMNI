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
    internal static string Arrange(List<Word> words, double gap, bool table, Dictionary<(int, int), List<Word>>? locations = null, IReadOnlyList<double>? guides = null)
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
        // Manually placed boundaries can restore empty columns, even when
        // the OCR engine never returned a word anywhere in the column.
        bool manual = table && guides is { Count: > 0 };
        int columnCount = !table ? 1 : manual ? guides!.Count + 1 : starts.Count;
        if (columnCount > 128 || lines.Count * columnCount > 100000) throw new InvalidOperationException("Too many cells. Increase Gap or use a smaller crop.");
        return string.Join(Environment.NewLine, lines.Select((line, lineIndex) =>
        {
            string[] cells = new string[columnCount];
            foreach (var word in line.OrderBy(w => w.X))
            {
                int index = manual ? guides!.Count(x => x <= word.X + word.W / 2) : table ? starts.FindLastIndex(x => x <= word.X) : 0;
                if (locations != null) { var key = (lineIndex, index); if (!locations.ContainsKey(key)) locations[key] = []; locations[key].Add(word); }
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
    readonly DataGridView cells = new()
    {
        Dock = DockStyle.Fill,
        BackgroundColor = Color.White,
        BorderStyle = BorderStyle.None,
        GridColor = Color.FromArgb(226, 230, 243),
        EnableHeadersVisualStyles = false,
        AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill,
        AllowUserToAddRows = false,
        AllowUserToDeleteRows = false,
        AllowUserToResizeRows = false,
        MultiSelect = false,
        RowHeadersWidth = 55,
        ColumnHeadersHeight = 36,
        SelectionMode = DataGridViewSelectionMode.CellSelect,
        AccessibleName = "Editable OCR results"
    };
    readonly Dictionary<(int row, int column), List<Word>> locations = [];
    static readonly Color Ink = Color.FromArgb(24, 32, 58), Accent = Color.FromArgb(74, 68, 222), Tint = Color.FromArgb(236, 238, 255);
    readonly Label heading = new() { AutoSize = true, Font = new Font("Segoe UI", 19, FontStyle.Bold), Text = "OMNI   /   Lens", ForeColor = Ink, Margin = new Padding(2, 0, 4, 12) };
    readonly Label summary = new() { AutoSize = true, Font = new Font("Segoe UI", 10, FontStyle.Bold), ForeColor = Accent, Margin = new Padding(2, 12, 0, 8), Text = "RECOGNIZED CELLS" };
    readonly List<double> guides = [];
    static string L(string en, string ko) => System.Globalization.CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "ko" ? ko : en;
    bool dirty, reverting;
    bool CanReset()
    {
        cells.EndEdit();
        return !dirty || MessageBox.Show(this, L("Discard your cell edits?", "수정한 셀을 지울까요?"), "OMNI Lens", MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2) == DialogResult.Yes;
    }
    (float scale, float x, float y) ImageBounds(Image image)
    {
        float scale = Math.Min((float)preview.Width / image.Width, (float)preview.Height / image.Height);
        return (scale, (preview.Width - scale * image.Width) / 2, (preview.Height - scale * image.Height) / 2);
    }
    void PlaceGuide(object? sender, MouseEventArgs e)
    {
        if (busy || !table.Checked || preview.Image is not Image image || words.Count == 0) return;
        var (scale, x, y) = ImageBounds(image);
        if (scale <= 0 || e.Y < y || e.Y > y + image.Height * scale) return;
        double position = (e.X - x) / scale;
        if (position < 1 || position >= image.Width - 1) return;
        if (e.Button == MouseButtons.Right) { ResetGuides(); return; }
        int nearby = guides.FindIndex(v => Math.Abs(v - position) * scale < 7);
        if (e.Button != MouseButtons.Left || (nearby < 0 && guides.Count >= 127) || !CanReset()) return;
        if (nearby >= 0) guides.RemoveAt(nearby);
        else { guides.Add(position); guides.Sort(); }
        Arrange();
    }
    void ResetGuides()
    {
        if (guides.Count == 0 || !CanReset()) return;
        guides.Clear(); Arrange();
    }
    void ConfigureGrid()
    {
        cells.ColumnHeadersDefaultCellStyle = new DataGridViewCellStyle { BackColor = Tint, ForeColor = Ink, Font = new Font("Segoe UI", 10, FontStyle.Bold), Padding = new Padding(10, 0, 0, 0) };
        cells.RowHeadersDefaultCellStyle = new DataGridViewCellStyle { BackColor = Tint, ForeColor = Ink, SelectionBackColor = Tint, SelectionForeColor = Ink };
        cells.DefaultCellStyle = new DataGridViewCellStyle { BackColor = Color.White, ForeColor = Ink, SelectionBackColor = Accent, SelectionForeColor = Color.White, Padding = new Padding(10, 0, 0, 0) };
        cells.RowTemplate.Height = 38;
        cells.AlternatingRowsDefaultCellStyle.BackColor = Color.FromArgb(249, 250, 255);
        cells.CurrentCellChanged += (_, _) => preview.Invalidate();
        cells.CellEndEdit += (_, _) => dirty = true;
        preview.MouseClick += PlaceGuide;
        preview.Cursor = Cursors.Cross;
        preview.Paint += (_, e) =>
        {
            if (preview.Image is not Image image)
            {
                TextRenderer.DrawText(e.Graphics, L("Drop an image here   /   Ctrl + Alt + O","이미지 끌어놓기   /   Ctrl + Alt + O"), heading.Font, preview.ClientRectangle, Accent, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter);
                return;
            }
            var (scale, x, y) = ImageBounds(image);
            if (table.Checked && guides.Count > 0)
            {
                using var rule = new Pen(Color.FromArgb(0, 151, 135), 2) { DashStyle = System.Drawing.Drawing2D.DashStyle.Dash };
                using var handle = new SolidBrush(Color.FromArgb(0, 151, 135));
                foreach (double point in guides)
                {
                    float left = x + (float)point * scale;
                    e.Graphics.DrawLine(rule, left, y, left, y + image.Height * scale);
                    e.Graphics.FillEllipse(handle, left - 4, y, 8, 8);
                }
            }
            if (cells.CurrentCell is not DataGridViewCell cell || !locations.TryGetValue((cell.RowIndex, cell.ColumnIndex), out var region)) return;
            using var border = new Pen(Accent, 2);
            using var fill = new SolidBrush(Color.FromArgb(32, Accent));
            foreach (var word in region)
            {
                var rect = new RectangleF(x + (float)word.X * scale - 4, y + (float)(word.Y - word.H / 2) * scale - 4, (float)word.W * scale + 8, (float)word.H * scale + 8);
                e.Graphics.FillRectangle(fill, rect);
                e.Graphics.DrawRectangle(border, rect.X, rect.Y, rect.Width, rect.Height);
            }
        };
    }
    string ToTsv()
    {
        cells.EndEdit();
        if (cells.Rows.Count == 0) throw new InvalidOperationException("No text to export.");
        var lines = cells.Rows.Cast<DataGridViewRow>().Select(row => string.Join("\t", row.Cells.Cast<DataGridViewCell>().Select(cell =>
        {
            var value = (cell.Value?.ToString() ?? "").Replace('\t', ' ').Replace('\r', ' ').Replace('\n', ' ');
            return Regex.IsMatch(value, @"^\s*[=+@-]") ? "'" + value : value;
        })));
        return string.Join(Environment.NewLine, lines);
    }
    void SaveTsv()
    {
        var data = ToTsv();
        using var dialog = new SaveFileDialog() { Filter = "Tab-separated text|*.tsv", FileName = "omni-table.tsv" };
        if (dialog.ShowDialog() == DialogResult.OK) { File.WriteAllText(dialog.FileName, data, new System.Text.UTF8Encoding(true)); dirty=false; status.Text = L("Saved ", "저장 완료 ") + Path.GetFileName(dialog.FileName); }
    }
    internal void PreviewLayout(Bitmap image, List<Word> recognized, string file, double[] cuts)
    {
        preview.Image = new Bitmap(image);
        guides.AddRange(cuts); words = recognized; Arrange();
        void Prepare(Control element) { _ = element.Handle; element.PerformLayout(); foreach (Control child in element.Controls) Prepare(child); }
        Prepare(this); if (cells.Rows.Count > 1 && cells.ColumnCount > 1) cells.CurrentCell = cells[1, 1];
        using var screen = new Bitmap(Width, Height);
        DrawToBitmap(screen, new Rectangle(0, 0, Width, Height));
        screen.Save(file, ImageFormat.Png);
    }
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
        Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        Text = L("OMNI Lens   /   Screenshot to table", "OMNI Lens   /   화면에서 표 추출"); Width = 1120; Height = 820; MinimumSize = new Size(680, 520);
        Font = new Font(L("Segoe UI","Malgun Gothic"), 10); Padding = new Padding(24); BackColor = Color.FromArgb(244, 246, 251); ForeColor = Ink; ConfigureGrid(); toolbar.Padding = new Padding(0, 0, 0, 12); status.Margin = new Padding(2, 12, 0, 0); lang.AccessibleName = "OCR language"; gap.AccessibleName = "Column separation";
        var layout = new TableLayoutPanel() { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 6 };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        layout.RowStyles.Add(new RowStyle(SizeType.AutoSize)); layout.RowStyles.Add(new RowStyle(SizeType.Percent, 52)); layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 50));
        layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        Controls.Add(layout); layout.Controls.Add(heading); layout.Controls.Add(toolbar); layout.Controls.Add(preview); layout.Controls.Add(summary); layout.Controls.Add(cells); layout.Controls.Add(status);
        foreach (var language in OcrEngine.AvailableRecognizerLanguages) lang.Items.Add(language.LanguageTag);
        if (lang.Items.Count > 0) lang.SelectedIndex = 0;
        table.Text=L("Table","표");
        Add(L("Open image","이미지 열기"), () => { using var dialog = new OpenFileDialog() { Filter = "Images|*.png;*.jpg;*.jpeg;*.bmp" }; if (dialog.ShowDialog() == DialogResult.OK) Open(dialog.FileName); });
        Add(L("Paste screenshot","캡처 붙여넣기"), Paste);
        if (lang.Items.Count == 1)
            toolbar.Controls.Add(new Label { Text = L("OCR · ", "인식 · ") + lang.SelectedItem, AutoSize = true, ForeColor = Accent, Margin = new Padding(8, 11, 6, 0) });
        else toolbar.Controls.Add(lang);
        table.Margin = new Padding(7, 9, 4, 0);
        gap.Margin = new Padding(2, 8, 7, 0);
        toolbar.Controls.Add(table);
        toolbar.Controls.Add(new Label() { Text = L("Gap","간격"), Margin=new Padding(4,11,4,0), AutoSize = true }); toolbar.Controls.Add(gap);
        Add(L("Auto columns","자동 열"), ResetGuides);
        Add(L("Save TSV","TSV 저장"), SaveTsv); Add(L("Copy","복사"), Copy);
        Add(L("Copy + OMNI","복사 + OMNI"), () =>
        {
            var file = Path.Combine(AppContext.BaseDirectory, "omni.html");
            if (!File.Exists(file)) throw new FileNotFoundException("Keep omni.html next to OMNI-Lens.exe.");
            Copy(); Process.Start(new ProcessStartInfo(file) { UseShellExecute = true });
        });
        int lastLanguage=lang.SelectedIndex;
        decimal lastGap=gap.Value;
        lang.SelectedIndexChanged += async (_, _) =>
        {
            if (reverting) return;
            if(!CanReset()){reverting=true;lang.SelectedIndex=lastLanguage;reverting=false;return;}
            lastLanguage=lang.SelectedIndex;
            if (preview.Image is Bitmap b) await Recognize(new Bitmap(b),true);
        };
        table.CheckedChanged += (_, _) =>
        {
           if(reverting)return;
           if(!CanReset()){reverting=true;table.Checked=!table.Checked;reverting=false;return;}
           Arrange();
        };
        gap.ValueChanged += (_, _) =>
        {
           if(reverting)return;
           if(!CanReset()){reverting=true;gap.Value=lastGap;reverting=false;return;}
           lastGap=gap.Value; Arrange();
        };
        FormClosing += (_, e) => { if (e.CloseReason == CloseReason.UserClosing && !CanReset()) e.Cancel = true; };
        AllowDrop = true; DragEnter += (_, e) => { if (e.Data?.GetDataPresent(DataFormats.FileDrop) == true) e.Effect = DragDropEffects.Copy; };
        DragDrop += (_, e) => { if (e.Data?.GetData(DataFormats.FileDrop) is string[] files && files.Length > 0) Open(files[0]); };
        Shown += (_, _) => status.Text = RegisterHotKey(Handle, 1, 0x4003, 0x4F) ? L("Ctrl + Alt + O reads a copied screenshot while Lens is open. Review OCR before copying.", "Ctrl + Alt + O로 복사한 캡처를 읽습니다. 복사 전 인식 결과를 확인하세요.") : L("Hotkey unavailable. Use Paste screenshot.","단축키를 사용할 수 없습니다. 캡처 붙여넣기를 이용하세요.");
        FormClosed += (_, _) => { UnregisterHotKey(Handle, 1); preview.Image?.Dispose(); };
    }
    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x0312 && m.WParam == 1) { WindowState = FormWindowState.Normal; Activate(); Paste(); }
        base.WndProc(ref m);
    }
    void Add(string name, Action run)
    {
        Button b = new() { Text = name, AutoSize = true, BackColor = name == L("Copy + OMNI","복사 + OMNI") ? Accent : Color.White, ForeColor = name == L("Copy + OMNI","복사 + OMNI") ? Color.White : Ink, Padding = new Padding(6, 3, 6, 3), FlatStyle = FlatStyle.Flat };
        b.FlatAppearance.BorderSize = 0; b.Click += (_, _) => { try { run(); } catch (Exception e) { status.Text = e.Message; } };
        toolbar.Controls.Add(b);
    }
    void Copy()
    {
        Clipboard.SetText(ToTsv());dirty=false;
        status.Text = L("Copied. Paste into a spreadsheet or OMNI Source. Formula prefixes escaped.","복사했습니다. 스프레드시트나 OMNI 원본에 붙여넣으세요. 수식 접두사를 처리했습니다.");
    }
    void Open(string path)
    {
        try { using var image = Image.FromFile(path); _ = Recognize(new Bitmap(image)); } catch (Exception e) { status.Text = e.Message; }
    }
    void Paste()
    {
        try { using var image = Clipboard.GetImage(); if (image == null) { status.Text = L("Copy an image first.","이미지를 먼저 복사하세요."); return; } _ = Recognize(new Bitmap(image)); } catch (Exception e) { status.Text = e.Message; }
    }
    async Task Recognize(Bitmap image,bool changingLanguage=false)
    {
        if (busy || (!changingLanguage && !CanReset())) { image.Dispose(); return; }
        dirty=false; if(!changingLanguage)guides.Clear();
        busy = true; toolbar.Enabled = false; words.Clear(); cells.Columns.Clear(); locations.Clear();
        preview.Image?.Dispose(); preview.Image = image; status.Text = L("Reading locally…","이 기기에서 인식 중…");
        try
        {
            if (lang.SelectedItem is not string language) throw new InvalidOperationException(L("Install an OCR language pack in Windows Settings.","Windows 설정에서 OCR 언어 팩을 설치하세요."));
            if (Math.Max(image.Width, image.Height) > OcrEngine.MaxImageDimension) throw new InvalidOperationException(L("Crop the image to " + OcrEngine.MaxImageDimension + " pixels per side.","이미지 한 변을 "+OcrEngine.MaxImageDimension+"픽셀 이하로 잘라 주세요."));
            words = await Lens.Read(image, language);
            if (!IsDisposed) Arrange();
        }
        catch (Exception e) { if (!IsDisposed) status.Text = e.Message; }
        finally { busy = false; if (!IsDisposed) toolbar.Enabled = true; }
    }
    void Arrange()
    {
        locations.Clear(); cells.Columns.Clear();
        dirty = false;
        gap.Enabled=table.Checked&&guides.Count==0;
        string text;
        try { text = Lens.Arrange(words, (double)gap.Value, table.Checked, locations, guides); }
        catch(InvalidOperationException e){status.Text=e.Message;preview.Invalidate();return;}
        if (text.Length > 0)
        {
            var records = text.Split(Environment.NewLine);
            var count = records[0].Split('\t').Length; if (count > 128 || records.Length * count > 100000) { status.Text = "Too many cells. Increase Gap or crop a smaller table."; return; }
            for (int i = 0; i < count; i++)
            {
                var c = new DataGridViewTextBoxColumn() { Name = "Column" + i, HeaderText = L("Column ","열 ") + (i + 1), MinimumWidth = 96, SortMode = DataGridViewColumnSortMode.NotSortable };
                cells.Columns.Add(c);
            }
            foreach (var record in records)
            {
                int line = cells.Rows.Add(record.Split('\t').Cast<object>().ToArray());
                cells.Rows[line].HeaderCell.Value = (line + 1).ToString();
            }
        }
        summary.Text = L($"RECOGNIZED CELLS    /    {cells.RowCount} rows    ·    {cells.ColumnCount} columns", $"인식 결과    /    {cells.RowCount}행    ·    {cells.ColumnCount}열");
        preview.Invalidate();
        status.Text = words.Count == 0 ? L("No text found. Try a larger crop.", "인식된 글자가 없습니다. 더 큰 이미지를 사용하세요.") : L("Click the image to add or remove a column guide. Right-click for auto columns. Double-click cells to edit.", "이미지를 클릭하면 열 경계선을 추가하거나 지웁니다. 오른쪽 클릭으로 자동 열 복원 · 셀을 두 번 눌러 수정하세요.");
    }
}
internal static class Program
{
    [STAThread]
    static int Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        if ((args.Length == 3 || args.Length == 4) && (args[0] == "--ocr" || args[0] == "--preview"))
        {
            using var image = new Bitmap(args[1]);
            double[] cuts = args.Length==4 ? args[3].Split(',').Select(s=>double.Parse(s,System.Globalization.CultureInfo.InvariantCulture)).Distinct().Order().ToArray() : [];
            if(cuts.Length>127 || cuts.Any(x=>!double.IsFinite(x)||x<1||x>=image.Width))return 2;
            var language = OcrEngine.AvailableRecognizerLanguages.First().LanguageTag;
            var words = Task.Run(() => Lens.Read(image, language)).GetAwaiter().GetResult();
            if (args[0] == "--preview") { using var window = new Window(); window.PreviewLayout(image, words, args[2],cuts); return 0; }
            File.WriteAllText(args[2], Lens.Arrange(words, 1.25, true, guides:cuts)); return 0;
        }
        Application.Run(new Window()); return 0;
    }
}


