using System.Globalization;
using System.Text;

namespace Facilio.Utils.Formatting;

/// <summary>
/// Display rules from CLAUDE.md: Indian grouping (2,38,450), rupee symbol and
/// dates as DD Mon YYYY. The API stores invariant values; formatting is applied
/// here for exports and generated documents.
/// </summary>
public static class Formatters
{
    private static readonly CultureInfo Indian = new("en-IN");

    public static string Money(decimal value) => "₹" + value.ToString("N0", Indian);

    public static string MoneyWithPaise(decimal value) => "₹" + value.ToString("N2", Indian);

    public static string Number(decimal value) => value.ToString("N0", Indian);

    public static string Date(DateTime value) => value.ToString("dd MMM yyyy", CultureInfo.InvariantCulture);

    public static string Date(DateTime? value) => value.HasValue ? Date(value.Value) : "";

    public static string Month(DateTime value) => value.ToString("MMM yyyy", CultureInfo.InvariantCulture);

    public static string FileStamp(DateTime value) => value.ToString("yyyyMMdd-HHmmss", CultureInfo.InvariantCulture);

    /// <summary>First and last day of the month containing <paramref name="value"/>.</summary>
    public static (DateTime Start, DateTime End) MonthBounds(DateTime value)
    {
        var start = new DateTime(value.Year, value.Month, 1, 0, 0, 0, DateTimeKind.Utc);
        return (start, start.AddMonths(1).AddDays(-1));
    }

    /// <summary>Greeting used by notification digests.</summary>
    public static string Greeting(DateTime utcNow) => utcNow.Hour switch
    {
        < 12 => "Good morning",
        < 17 => "Good afternoon",
        _ => "Good evening"
    };
}

public static class CsvExport
{
    /// <summary>Builds an RFC 4180 CSV with a UTF-8 BOM so Excel opens it correctly.</summary>
    public static byte[] Build(IEnumerable<string> headers, IEnumerable<IReadOnlyDictionary<string, object?>> rows)
    {
        var headerList = headers.ToList();
        var sb = new StringBuilder();
        sb.AppendLine(string.Join(",", headerList.Select(Escape)));
        foreach (var row in rows)
        {
            sb.AppendLine(string.Join(",", headerList.Select(h => Escape(row.TryGetValue(h, out var v) ? v : null))));
        }
        var preamble = Encoding.UTF8.GetPreamble();
        var body = Encoding.UTF8.GetBytes(sb.ToString());
        var buffer = new byte[preamble.Length + body.Length];
        preamble.CopyTo(buffer, 0);
        body.CopyTo(buffer, preamble.Length);
        return buffer;
    }

    public static string Escape(object? value)
    {
        var text = value switch
        {
            null => string.Empty,
            decimal d => d.ToString("0.00", CultureInfo.InvariantCulture),
            DateTime dt => dt.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            bool b => b ? "yes" : "no",
            _ => value.ToString() ?? string.Empty
        };
        // CSV/formula injection: text that Excel would run as a formula is prefixed with '.
        if (value is string && text.Length > 0 && text[0] is '=' or '+' or '-' or '@' or '\t' or '\r')
            text = "'" + text;
        return text.Contains(',') || text.Contains('"') || text.Contains('\n') || text.Contains('\r')
            ? "\"" + text.Replace("\"", "\"\"") + "\""
            : text;
    }
}
