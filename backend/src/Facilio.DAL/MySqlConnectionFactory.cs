using Dapper;
using MySqlConnector;

namespace Facilio.DAL;

public sealed class DatabaseOptions
{
    public string ConnectionString { get; set; } = string.Empty;
    public string MigrationsPath { get; set; } = "database/migrations";
    public bool RunMigrationsOnStartup { get; set; } = true;
    public string DefaultOwnerPassword { get; set; } = "Facilio@123";
    public bool SeedDemoAccounts { get; set; } = true;
}

/// <summary>
/// Owns connection creation and the Dapper conventions shared by the data layer.
/// MySQL stores snake_case columns; entities are PascalCase (doc 04 naming rules).
/// </summary>
public sealed class MySqlConnectionFactory(DatabaseOptions options)
{
    static MySqlConnectionFactory()
    {
        DefaultTypeMap.MatchNamesWithUnderscores = true;
        SqlMapper.AddTypeHandler(new NullableGuidHandler());
    }

    public DatabaseOptions Options { get; } = options;

    public async Task<MySqlConnection> OpenAsync(CancellationToken ct = default)
    {
        var connection = new MySqlConnection(Options.ConnectionString);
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

    private sealed class NullableGuidHandler : SqlMapper.TypeHandler<Guid?>
    {
        public override void SetValue(System.Data.IDbDataParameter parameter, Guid? value) =>
            parameter.Value = value.HasValue ? value.Value.ToString() : DBNull.Value;

        public override Guid? Parse(object value) =>
            value is null or DBNull ? null : Guid.TryParse(value.ToString(), out var id) ? id : null;
    }
}

/// <summary>Constants for the org scoping expression used by every query.</summary>
public static class Sql
{
    public const string OrgFilter = "org_id = @OrgId";
    public const string NotDeleted = "(deleted_at IS NULL)";
}
