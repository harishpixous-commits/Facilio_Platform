using System.Text;

namespace Facilio.DAL;

/// <summary>
/// Applies database/migrations/*.sql in filename order, once each, recording
/// the version in schema_migrations (versioned migrations, CLAUDE.md Phase 2).
/// </summary>
public sealed class DatabaseMigrator(MySqlConnectionFactory factory)
{
    public async Task<IReadOnlyList<string>> MigrateAsync(string contentRoot, CancellationToken ct = default)
    {
        var path = Path.IsPathRooted(factory.Options.MigrationsPath)
            ? factory.Options.MigrationsPath
            : Path.Combine(contentRoot, factory.Options.MigrationsPath);

        if (!Directory.Exists(path))
            throw new DirectoryNotFoundException($"Migrations folder not found: {path}");

        await using var connection = await factory.OpenAsync(ct);
        await using (var command = connection.CreateCommand())
        {
            command.CommandText = """
                CREATE TABLE IF NOT EXISTS schema_migrations (
                  version    VARCHAR(200) NOT NULL,
                  applied_at DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                  PRIMARY KEY (version)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
                """;
            await command.ExecuteNonQueryAsync(ct);
        }

        var applied = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        await using (var command = connection.CreateCommand())
        {
            command.CommandText = "SELECT version FROM schema_migrations";
            await using var reader = await command.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct)) applied.Add(reader.GetString(0));
        }

        var files = Directory.GetFiles(path, "*.sql").OrderBy(f => Path.GetFileName(f), StringComparer.Ordinal).ToList();
        var ran = new List<string>();

        foreach (var file in files)
        {
            var version = Path.GetFileName(file);
            if (applied.Contains(version)) continue;

            var script = await File.ReadAllTextAsync(file, ct);
            foreach (var statement in SplitStatements(script))
            {
                await using var command = connection.CreateCommand();
                command.CommandText = statement;
                await command.ExecuteNonQueryAsync(ct);
            }

            await using var record = connection.CreateCommand();
            record.CommandText = "INSERT INTO schema_migrations (version) VALUES (@version)";
            var parameter = record.CreateParameter();
            parameter.ParameterName = "@version";
            parameter.Value = version;
            record.Parameters.Add(parameter);
            await record.ExecuteNonQueryAsync(ct);

            ran.Add(version);
        }

        return ran;
    }

    /// <summary>
    /// Splits a script on semicolons while ignoring semicolons inside strings,
    /// identifiers and comments. Enough for our DDL/seed scripts and safer than
    /// a naive Split(';').
    /// </summary>
    public static IEnumerable<string> SplitStatements(string script)
    {
        var current = new StringBuilder();
        var inSingle = false;
        var inDouble = false;
        var inLineComment = false;
        var inBlockComment = false;

        for (var i = 0; i < script.Length; i++)
        {
            var c = script[i];
            var next = i + 1 < script.Length ? script[i + 1] : '\0';

            if (inLineComment)
            {
                if (c == '\n') { inLineComment = false; current.Append(c); }
                continue;
            }
            if (inBlockComment)
            {
                if (c == '*' && next == '/') { inBlockComment = false; i++; }
                continue;
            }
            if (!inSingle && !inDouble && c == '-' && next == '-') { inLineComment = true; i++; continue; }
            if (!inSingle && !inDouble && c == '/' && next == '*') { inBlockComment = true; i++; continue; }

            if (c == '\'' && !inDouble)
            {
                if (inSingle && next == '\'') { current.Append("''"); i++; continue; }
                inSingle = !inSingle;
                current.Append(c);
                continue;
            }
            if (c == '"' && !inSingle) { inDouble = !inDouble; current.Append(c); continue; }

            if (c == ';' && !inSingle && !inDouble)
            {
                var statement = current.ToString().Trim();
                if (statement.Length > 0) yield return statement;
                current.Clear();
                continue;
            }
            current.Append(c);
        }

        var tail = current.ToString().Trim();
        if (tail.Length > 0) yield return tail;
    }
}
