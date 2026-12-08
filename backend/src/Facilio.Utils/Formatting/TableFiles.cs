using System.Globalization;
using System.IO.Compression;
using System.Text;

namespace Facilio.Utils.Formatting;

/// <summary>
/// A real Office Open XML workbook (.xlsx): one sheet, a bold frozen header row,
/// numbers stored as numbers and text as inline strings. Built with the
/// framework's own zip support so no extra package is needed.
/// </summary>
public static class XlsxExport
{
    public static byte[] Build(string sheetName, IReadOnlyList<string> headers,
        IEnumerable<IReadOnlyDictionary<string, object?>> rows)
    {
        var sheet = new StringBuilder();
        sheet.Append("""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>""")
            .Append("""<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">""")
            .Append("""<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>""");

        var widths = headers.Select(h => Math.Max(10, h.Length + 2)).ToArray();
        var body = new StringBuilder();
        body.Append("<row r=\"1\">");
        for (var c = 0; c < headers.Count; c++)
            body.Append($"<c r=\"{Column(c)}1\" t=\"inlineStr\" s=\"1\"><is><t>{Xml(headers[c])}</t></is></c>");
        body.Append("</row>");

        var r = 1;
        foreach (var row in rows)
        {
            r++;
            body.Append($"<row r=\"{r}\">");
            for (var c = 0; c < headers.Count; c++)
            {
                var value = row.TryGetValue(headers[c], out var v) ? v : null;
                if (value is null) continue;
                var cell = $"{Column(c)}{r}";
                if (value is decimal or int or long or double or float or short or byte or sbyte or uint or ulong)
                {
                    var number = Convert.ToString(value, CultureInfo.InvariantCulture)!;
                    body.Append($"<c r=\"{cell}\"><v>{number}</v></c>");
                    widths[c] = Math.Min(60, Math.Max(widths[c], number.Length + 2));
                }
                else
                {
                    var text = value switch
                    {
                        DateTime dt => dt.ToString("dd MMM yyyy", CultureInfo.InvariantCulture),
                        bool b => b ? "Yes" : "No",
                        _ => value.ToString() ?? string.Empty
                    };
                    body.Append($"<c r=\"{cell}\" t=\"inlineStr\"><is><t xml:space=\"preserve\">{Xml(text)}</t></is></c>");
                    widths[c] = Math.Min(60, Math.Max(widths[c], text.Length + 2));
                }
            }
            body.Append("</row>");
        }

        sheet.Append("<cols>");
        for (var c = 0; c < widths.Length; c++) sheet.Append($"<col min=\"{c + 1}\" max=\"{c + 1}\" width=\"{widths[c]}\" customWidth=\"1\"/>");
        sheet.Append("</cols><sheetData>").Append(body).Append("</sheetData></worksheet>");

        var name = Xml(SafeSheetName(sheetName));
        using var buffer = new MemoryStream();
        using (var zip = new ZipArchive(buffer, ZipArchiveMode.Create, leaveOpen: true))
        {
            Add(zip, "[Content_Types].xml", """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
                <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
                <Default Extension="xml" ContentType="application/xml"/>
                <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
                <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
                <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
                </Types>
                """);
            Add(zip, "_rels/.rels", """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
                <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
                </Relationships>
                """);
            Add(zip, "xl/workbook.xml", $"""
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
                <sheets><sheet name="{name}" sheetId="1" r:id="rId1"/></sheets>
                </workbook>
                """);
            Add(zip, "xl/_rels/workbook.xml.rels", """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
                <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
                <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
                </Relationships>
                """);
            Add(zip, "xl/styles.xml", """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
                <fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
                <fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
                <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
                <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
                <cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>
                <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
                </styleSheet>
                """);
            Add(zip, "xl/worksheets/sheet1.xml", sheet.ToString());
        }
        return buffer.ToArray();
    }

    /// <summary>A, B ... Z, AA, AB ...</summary>
    public static string Column(int index)
    {
        var name = string.Empty;
        for (var n = index + 1; n > 0; n = (n - 1) / 26) name = (char)('A' + (n - 1) % 26) + name;
        return name;
    }

    private static string SafeSheetName(string name)
    {
        var clean = new string((name ?? "Sheet1").Where(ch => ch is not ('[' or ']' or ':' or '*' or '?' or '/' or '\\')).ToArray()).Trim();
        if (clean.Length == 0) clean = "Sheet1";
        return clean.Length > 31 ? clean[..31] : clean;
    }

    /// <summary>XML text: escapes markup and drops control characters XML 1.0 cannot hold.</summary>
    public static string Xml(string text)
    {
        var sb = new StringBuilder(text.Length);
        foreach (var ch in text)
        {
            switch (ch)
            {
                case '&': sb.Append("&amp;"); break;
                case '<': sb.Append("&lt;"); break;
                case '>': sb.Append("&gt;"); break;
                case '"': sb.Append("&quot;"); break;
                default:
                    if (ch >= 0x20 || ch is '\t' or '\n' or '\r') sb.Append(ch);
                    break;
            }
        }
        return sb.ToString();
    }

    private static void Add(ZipArchive zip, string path, string content)
    {
        var entry = zip.CreateEntry(path, CompressionLevel.Optimal);
        using var stream = entry.Open();
        var bytes = new UTF8Encoding(false).GetBytes(content.TrimStart());
        stream.Write(bytes, 0, bytes.Length);
    }
}

/// <summary>
/// A plain tabular PDF (A4 landscape, Helvetica): title, subtitle, a header row
/// repeated on every page, right-aligned numbers and "Page n of N". Text that
/// does not fit its column is cut with an ellipsis. Uses the standard fonts, so
/// the rupee sign prints as "Rs.".
/// </summary>
public static class PdfTableExport
{
    private const double PageWidth = 842, PageHeight = 595, Margin = 36;
    private const double FontSize = 8, HeaderSize = 8.5, RowHeight = 14;
    private static readonly CultureInfo Indian = new("en-IN");

    public static byte[] Build(string title, string subtitle, IReadOnlyList<string> headers,
        IReadOnlyList<IReadOnlyDictionary<string, object?>> rows)
    {
        var cells = rows.Select(row => headers.Select(h => Text(row.TryGetValue(h, out var v) ? v : null)).ToArray()).ToList();
        var numeric = headers.Select((h, c) => rows.Count > 0 && rows.All(row =>
            !row.TryGetValue(h, out var v) || v is null || v is decimal or int or long or double or float)).ToArray();

        // Column widths in proportion to their longest text (capped), filling the page width.
        var usable = PageWidth - 2 * Margin;
        var weights = headers.Select((h, c) => (double)Math.Clamp(
            Math.Max(h.Length, cells.Take(300).Select(r => r[c].Length).DefaultIfEmpty(0).Max()), 4, 40)).ToArray();
        var total = weights.Sum();
        var widths = weights.Select(w => usable * w / (total == 0 ? 1 : total)).ToArray();

        var top = PageHeight - Margin;
        var firstRowY = top - 44;
        var perPage = Math.Max(1, (int)((firstRowY - Margin - 20) / RowHeight));
        var pageCount = Math.Max(1, (int)Math.Ceiling(cells.Count / (double)perPage));

        var pages = new List<byte[]>();
        for (var p = 0; p < pageCount; p++)
        {
            var s = new StringBuilder();
            s.Append("BT /F2 14 Tf ").Append(Fmt(Margin)).Append(' ').Append(Fmt(top - 12)).Append(" Td ").Append(Str(title)).Append(" Tj ET\n");
            s.Append("0.42 0.45 0.5 rg BT /F1 9 Tf ").Append(Fmt(Margin)).Append(' ').Append(Fmt(top - 26)).Append(" Td ").Append(Str(subtitle)).Append(" Tj ET 0 0 0 rg\n");

            var y = firstRowY;
            s.Append("0.95 0.96 0.97 rg ").Append(Fmt(Margin)).Append(' ').Append(Fmt(y - 4)).Append(' ').Append(Fmt(usable)).Append(' ').Append(Fmt(RowHeight)).Append(" re f 0 0 0 rg\n");
            DrawRow(s, headers.ToArray(), widths, numeric, y, "/F2", HeaderSize, bold: true);

            foreach (var row in cells.Skip(p * perPage).Take(perPage))
            {
                y -= RowHeight;
                DrawRow(s, row, widths, numeric, y, "/F1", FontSize, bold: false);
                s.Append("0.9 0.91 0.92 RG 0.5 w ").Append(Fmt(Margin)).Append(' ').Append(Fmt(y - 4)).Append(" m ")
                    .Append(Fmt(Margin + usable)).Append(' ').Append(Fmt(y - 4)).Append(" l S\n");
            }
            if (cells.Count == 0)
                s.Append("BT /F1 9 Tf ").Append(Fmt(Margin)).Append(' ').Append(Fmt(y - RowHeight)).Append(" Td ").Append(Str("No rows match this export.")).Append(" Tj ET\n");

            var footer = $"Page {p + 1} of {pageCount}";
            s.Append("0.42 0.45 0.5 rg BT /F1 8 Tf ").Append(Fmt(PageWidth - Margin - Width(footer, 8, false))).Append(' ').Append(Fmt(Margin - 14))
                .Append(" Td ").Append(Str(footer)).Append(" Tj ET\n");
            pages.Add(Latin(s.ToString()));
        }

        // Objects: 1 catalog, 2 pages, 3 Helvetica, 4 Helvetica-Bold, then a page and a content stream per page.
        var output = new MemoryStream();
        var offsets = new List<long>();
        void Write(string text) { var b = Latin(text); output.Write(b, 0, b.Length); }
        void Obj(int id, string body) { offsets.Add(output.Position); Write($"{id} 0 obj\n{body}\nendobj\n"); }

        Write("%PDF-1.4\n%âãÏÓ\n");
        var kids = string.Join(" ", Enumerable.Range(0, pageCount).Select(i => $"{5 + 2 * i} 0 R"));
        Obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
        Obj(2, $"<< /Type /Pages /Kids [{kids}] /Count {pageCount} >>");
        Obj(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
        Obj(4, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
        for (var i = 0; i < pageCount; i++)
        {
            var pageId = 5 + 2 * i;
            Obj(pageId, $"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {Fmt(PageWidth)} {Fmt(PageHeight)}] " +
                        $"/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {pageId + 1} 0 R >>");
            offsets.Add(output.Position);
            Write($"{pageId + 1} 0 obj\n<< /Length {pages[i].Length} >>\nstream\n");
            output.Write(pages[i], 0, pages[i].Length);
            Write("\nendstream\nendobj\n");
        }

        var xref = output.Position;
        var sb = new StringBuilder();
        sb.Append($"xref\n0 {offsets.Count + 1}\n0000000000 65535 f \n");
        foreach (var offset in offsets) sb.Append(offset.ToString("D10", CultureInfo.InvariantCulture)).Append(" 00000 n \n");
        sb.Append($"trailer\n<< /Size {offsets.Count + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n");
        Write(sb.ToString());
        return output.ToArray();
    }

    private static void DrawRow(StringBuilder s, string[] values, double[] widths, bool[] numeric, double y,
        string font, double size, bool bold)
    {
        var x = Margin;
        for (var c = 0; c < values.Length; c++)
        {
            var room = widths[c] - 8;
            var text = Fit(values[c], room, size, bold);
            var left = numeric[c] ? x + widths[c] - 4 - Width(text, size, bold) : x + 4;
            s.Append("BT ").Append(font).Append(' ').Append(Fmt(size)).Append(" Tf ").Append(Fmt(left)).Append(' ').Append(Fmt(y))
                .Append(" Td ").Append(Str(text)).Append(" Tj ET\n");
            x += widths[c];
        }
    }

    private static string Text(object? value) => value switch
    {
        null => string.Empty,
        // Indian grouping (2,38,450); paise only when there are any.
        decimal d => d.ToString(d == decimal.Truncate(d) ? "N0" : "N2", Indian),
        double f => f.ToString(f == Math.Truncate(f) ? "N0" : "N2", Indian),
        int or long or short => Convert.ToInt64(value).ToString("N0", Indian),
        DateTime dt => dt.ToString("dd MMM yyyy", CultureInfo.InvariantCulture),
        bool b => b ? "Yes" : "No",
        _ => (value.ToString() ?? string.Empty).Replace('\n', ' ').Replace('\r', ' ')
    };

    /// <summary>Approximate Helvetica advance widths: good enough to fit and right-align columns.</summary>
    private static double Width(string text, double size, bool bold)
    {
        double units = 0;
        foreach (var ch in text)
            units += ch switch
            {
                'i' or 'j' or 'l' or '.' or ',' or ':' or ';' or '\'' or '|' or '!' => 240,
                'f' or 't' or 'r' or ' ' or '(' or ')' or '-' or '/' => 320,
                >= '0' and <= '9' => 556,
                'm' or 'w' or 'M' or 'W' => 860,
                >= 'A' and <= 'Z' => 680,
                _ => 540
            };
        return units / 1000 * size * (bold ? 1.06 : 1);
    }

    private static string Fit(string text, double room, double size, bool bold)
    {
        if (Width(text, size, bold) <= room) return text;
        var cut = text;
        while (cut.Length > 0 && Width(cut + "...", size, bold) > room) cut = cut[..^1];
        return cut.Length == 0 ? string.Empty : cut.TrimEnd() + "...";
    }

    private static string Fmt(double value) => value.ToString("0.##", CultureInfo.InvariantCulture);

    /// <summary>A PDF string literal in WinAnsi: escapes ( ) \ and writes other bytes as octal.</summary>
    private static string Str(string text)
    {
        var sb = new StringBuilder("(");
        foreach (var b in Latin(text.Replace("₹", "Rs.")))
        {
            if (b is (byte)'(' or (byte)')' or (byte)'\\') sb.Append('\\').Append((char)b);
            else if (b < 32 || b > 126) sb.Append('\\').Append(Convert.ToString(b, 8).PadLeft(3, '0'));
            else sb.Append((char)b);
        }
        return sb.Append(')').ToString();
    }

    /// <summary>Text to WinAnsi bytes; characters outside it become '?'.</summary>
    private static byte[] Latin(string text)
    {
        var bytes = new byte[text.Length];
        for (var i = 0; i < text.Length; i++)
        {
            var ch = text[i];
            bytes[i] = ch switch
            {
                '€' => 0x80, '‘' => 0x91, '’' => 0x92, '“' => 0x93, '”' => 0x94,
                '•' => 0x95, '–' => 0x96, '—' => 0x97, '…' => 0x85,
                _ when ch < 0x80 || (ch >= 0xA0 && ch <= 0xFF) => (byte)ch,
                _ => (byte)'?'
            };
        }
        return bytes;
    }
}
