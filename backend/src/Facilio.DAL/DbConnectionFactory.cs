using System.Data;
using Dapper;
using Npgsql;

namespace Facilio.DAL;

public sealed class DatabaseOptions
{
    public string ConnectionString { get; set; } = string.Empty;
    public string MigrationsPath { get; set; } = "database/migrations-pg";
    public bool RunMigrationsOnStartup { get; set; } = true;
    public string DefaultOwnerPassword { get; set; } = "Facilio@123";
    public bool SeedDemoAccounts { get; set; } = true;
}

/// <summary>
/// Owns connection creation and the Dapper conventions shared by the data layer.
/// PostgreSQL stores snake_case columns; entities are PascalCase (doc 04 naming rules).
/// IDs are CHAR(36) GUID strings and booleans are SMALLINT, so type handlers map
/// C# Guid and bool onto those column types the way Npgsql used to.
/// </summary>
public sealed class DbConnectionFactory(DatabaseOptions options)
{
    static DbConnectionFactory()
    {
        // The whole app works in UTC: keep the pre-6.0 Npgsql mapping where a
        // DateTime (Kind=Utc from DateTime.UtcNow) writes to `timestamp` as-is.
        AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", true);
        DefaultTypeMap.MatchNamesWithUnderscores = true;
        SqlMapper.AddTypeHandler(new GuidHandler());
        SqlMapper.AddTypeHandler(new NullableGuidHandler());
        SqlMapper.AddTypeHandler(new BoolHandler());
        SqlMapper.AddTypeHandler(new NullableBoolHandler());
    }

    public DatabaseOptions Options { get; } = options;

    private readonly string _connectionString = Normalize(options.ConnectionString);

    /// <summary>
    /// Accepts both a native Npgsql key/value string and the <c>postgresql://</c>
    /// URI that Neon and most hosts hand out, so the connection string can be
    /// pasted straight from the Neon dashboard. SSL is required (Neon enforces TLS).
    /// </summary>
    public static string Normalize(string connectionString)
    {
        var cs = connectionString?.Trim() ?? string.Empty;
        if (!cs.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) &&
            !cs.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
            return cs;

        var uri = new Uri(cs);
        var userInfo = uri.UserInfo.Split(':', 2);
        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.Port > 0 ? uri.Port : 5432,
            Username = Uri.UnescapeDataString(userInfo[0]),
            Password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : string.Empty,
            Database = uri.AbsolutePath.Trim('/'),
            SslMode = SslMode.Require,
            Pooling = true,
            MaxPoolSize = 20
        };
        return builder.ConnectionString;
    }

    public async Task<NpgsqlConnection> OpenAsync(CancellationToken ct = default)
    {
        var connection = new NpgsqlConnection(_connectionString);
        await connection.OpenAsync(ct);
        return connection;
    }

    public async Task<IReadOnlyList<T>> QueryAsync<T>(string sql, object? parameters = null,
        CancellationToken ct = default)
    {
        await using var connection = await OpenAsync(ct);
        var rows = await connection.QueryAsync<T>(new CommandDefinition(sql, parameters, cancellationToken: ct));
        return rows.ToList();
    }

    public async Task<T?> QuerySingleAsync<T>(string sql, object? parameters = null,
        CancellationToken ct = default)
    {
        await using var connection = await OpenAsync(ct);
        return await connection.QuerySingleOrDefaultAsync<T>(
            new CommandDefinition(sql, parameters, cancellationToken: ct));
    }

    public async Task<int> ExecuteAsync(string sql, object? parameters = null, CancellationToken ct = default)
    {
        await using var connection = await OpenAsync(ct);
        return await connection.ExecuteAsync(new CommandDefinition(sql, parameters, cancellationToken: ct));
    }

    public async Task<T?> ScalarAsync<T>(string sql, object? parameters = null, CancellationToken ct = default)
    {
        await using var connection = await OpenAsync(ct);
        return await connection.ExecuteScalarAsync<T>(new CommandDefinition(sql, parameters, cancellationToken: ct));
    }

    private sealed class GuidHandler : SqlMapper.TypeHandler<Guid>
    {
        public override void SetValue(IDbDataParameter parameter, Guid value) =>
            parameter.Value = value.ToString();

        public override Guid Parse(object value) =>
            value is Guid g ? g : Guid.Parse(value.ToString()!.Trim());
    }

    private sealed class NullableGuidHandler : SqlMapper.TypeHandler<Guid?>
    {
        public override void SetValue(IDbDataParameter parameter, Guid? value) =>
            parameter.Value = value.HasValue ? value.Value.ToString() : DBNull.Value;

        public override Guid? Parse(object value) =>
            value is null or DBNull ? null : Guid.TryParse(value.ToString()!.Trim(), out var id) ? id : null;
    }

    private sealed class BoolHandler : SqlMapper.TypeHandler<bool>
    {
        public override void SetValue(IDbDataParameter parameter, bool value)
        {
            parameter.Value = value ? (short)1 : (short)0;
            parameter.DbType = DbType.Int16;
        }

        public override bool Parse(object value) => value switch
        {
            bool b => b,
            short s => s != 0,
            int i => i != 0,
            long l => l != 0,
            _ => Convert.ToInt64(value) != 0
        };
    }

    private sealed class NullableBoolHandler : SqlMapper.TypeHandler<bool?>
    {
        public override void SetValue(IDbDataParameter parameter, bool? value)
        {
            parameter.Value = value.HasValue ? (value.Value ? (short)1 : (short)0) : DBNull.Value;
            parameter.DbType = DbType.Int16;
        }

        public override bool? Parse(object value) => value switch
        {
            null or DBNull => null,
            bool b => b,
            short s => s != 0,
            int i => i != 0,
            long l => l != 0,
            _ => Convert.ToInt64(value) != 0
        };
    }
}

/// <summary>Constants for the org scoping expression used by every query.</summary>
public static class Sql
{
    public const string OrgFilter = "org_id = @OrgId";
    public const string NotDeleted = "(deleted_at IS NULL)";
}
