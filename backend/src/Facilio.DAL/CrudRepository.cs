using System.Reflection;
using System.Text;
using Dapper;
using Facilio.Model.Common;

namespace Facilio.DAL;

/// <summary>
/// Metadata-driven CRUD for a single table. One implementation covers all
/// business tables because each entity declares its table name and traits
/// with <see cref="TableAttribute"/>; column names are derived snake_case.
/// Every statement is parameterised and org scoped.
/// </summary>
public sealed class CrudRepository<T>(MySqlConnectionFactory factory) where T : Entity, new()
{
    private static readonly TableAttribute Meta =
        typeof(T).GetCustomAttribute<TableAttribute>()
        ?? throw new InvalidOperationException($"{typeof(T).Name} is missing [Table]");

    private static readonly PropertyInfo[] OwnColumns = typeof(T)
        .GetProperties(BindingFlags.Public | BindingFlags.Instance)
        .Where(p => p.DeclaringType != typeof(Entity) && p.GetCustomAttribute<IgnoreColumnAttribute>() == null)
        .ToArray();

    private static readonly Dictionary<string, PropertyInfo> ColumnMap = BuildColumnMap();

    private static readonly string[] TextColumns = OwnColumns
        .Where(p => p.PropertyType == typeof(string) && !Sensitive(p.Name))
        .Select(p => p.Name)
        .ToArray();

    public static string TableName => Meta.Name;
    public static bool IsOrgScoped => Meta.Has(EntityTraits.OrgScoped);
    public static bool IsSoftDelete => Meta.Has(EntityTraits.SoftDelete);

    public string Table => Meta.Name;

    private static bool Sensitive(string name) =>
        name.Contains("Password", StringComparison.OrdinalIgnoreCase) ||
        name.Contains("Token", StringComparison.OrdinalIgnoreCase) ||
        name.Contains("Json", StringComparison.OrdinalIgnoreCase) ||
        name.Contains("Hash", StringComparison.OrdinalIgnoreCase);

    private static Dictionary<string, PropertyInfo> BuildColumnMap()
    {
        var map = new Dictionary<string, PropertyInfo>(StringComparer.OrdinalIgnoreCase);
        foreach (var property in OwnColumns)
        {
            var column = ToSnakeCase(property.Name);
            map[column] = property;
            map[property.Name] = property;
        }

        var standard = new[] { "Id", "OrgId", "CreatedAt", "UpdatedAt", "CreatedBy", "ArchivedAt", "DeletedAt" };
        foreach (var name in standard)
        {
            map[ToSnakeCase(name)] = typeof(Entity).GetProperty(name)!;
            map[name] = typeof(Entity).GetProperty(name)!;
        }
        return map;
    }

    public static string ToSnakeCase(string name)
    {
        var sb = new StringBuilder(name.Length + 6);
        for (var i = 0; i < name.Length; i++)
        {
            var c = name[i];
            var prev = i > 0 ? name[i - 1] : '\0';
            if (char.IsUpper(c) && i > 0 && prev != '_' && !char.IsUpper(prev))
                sb.Append('_');
            else if (char.IsDigit(c) && i > 0 && char.IsLetter(prev))
                sb.Append('_');
            sb.Append(char.ToLowerInvariant(c));
        }
        return sb.ToString();
    }

    private static IEnumerable<string> InsertColumns()
    {
        // Every Facilio table uses an application-generated CHAR(36) primary key.
        yield return "id";
        if (Meta.Has(EntityTraits.OrgScoped)) yield return "org_id";
        foreach (var property in OwnColumns) yield return ToSnakeCase(property.Name);
        if (Meta.Has(EntityTraits.Audit) || Meta.Has(EntityTraits.CreatedOnly))
            yield return "created_at";
        if (Meta.Has(EntityTraits.Audit))
            yield return "updated_at";
        if (Meta.Has(EntityTraits.CreatedBy)) yield return "created_by";
    }

    private static IEnumerable<string> PayloadColumns()
    {
        foreach (var property in OwnColumns) yield return ToSnakeCase(property.Name);
    }

    private string Scope(Guid orgId) =>
        IsOrgScoped ? $"org_id = @OrgId" : "1 = 1";

    private string Alive() =>
        IsSoftDelete ? " AND deleted_at IS NULL" : string.Empty;

    public async Task<T?> GetAsync(Guid orgId, Guid id, CancellationToken ct = default)
    {
        var sql = $"SELECT * FROM {Table} WHERE id = @Id AND {Scope(orgId)}{Alive()} LIMIT 1";
        await using var connection = await factory.OpenAsync(ct);
        return await connection.QuerySingleOrDefaultAsync<T>(
            new CommandDefinition(sql, new { Id = id, OrgId = orgId }, cancellationToken: ct));
    }

    public async Task<bool> ExistsAsync(Guid orgId, Guid id, CancellationToken ct = default)
    {
        var sql = $"SELECT COUNT(1) FROM {Table} WHERE id = @Id AND {Scope(orgId)}{Alive()}";
        await using var connection = await factory.OpenAsync(ct);
        var count = await connection.ExecuteScalarAsync<int>(
            new CommandDefinition(sql, new { Id = id, OrgId = orgId }, cancellationToken: ct));
        return count > 0;
    }

    public async Task<PagedResult<T>> ListAsync(Guid orgId, ListQuery query, string? extraWhere = null,
        object? extraParams = null, CancellationToken ct = default)
    {
        var where = new StringBuilder(Scope(orgId));
        if (IsSoftDelete) where.Append(" AND deleted_at IS NULL");

        var args = new DynamicParameters();
        args.Add("OrgId", orgId);
        if (extraParams is not null) args.AddDynamicParams(extraParams);

        if (!string.IsNullOrWhiteSpace(extraWhere)) where.Append(" AND (").Append(extraWhere).Append(')');

        if (ColumnMap.ContainsKey("BuildingId") && query.BuildingId.HasValue)
        {
            where.Append(" AND building_id = @BuildingId");
            args.Add("BuildingId", query.BuildingId.Value);
        }

        var paramSeq = 0;
        foreach (var (key, value) in query.Filters)
        {
            if (string.IsNullOrWhiteSpace(value)) continue;
            if (!ColumnMap.TryGetValue(key, out var property)) continue;
            var column = ToSnakeCase(property.Name);
            if (!IsSafeColumn(column)) continue;
            if (value.Equals("all", StringComparison.OrdinalIgnoreCase)) continue;

            if (value.StartsWith('~') && value.Contains(','))
            {
                var values = value[1..].Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
                var names = new List<string>();
                foreach (var item in values)
                {
                    var name = $"f{paramSeq++}";
                    names.Add(name);
                    args.Add(name, item);
                }
                where.Append($" AND {column} IN ({string.Join(",", names.Select(n => "@" + n))})");
            }
            else if (value.StartsWith('>') || value.StartsWith('<'))
            {
                var op = value[0];
                var name = $"f{paramSeq++}";
                where.Append($" AND {column} {op} @{name}");
                args.Add(name, value[1..]);
            }
            else if (value.Contains(".."))
            {
                var parts = value.Split("..", 2);
                var low = $"f{paramSeq++}";
                var high = $"f{paramSeq++}";
                where.Append($" AND {column} BETWEEN @{low} AND @{high}");
                args.Add(low, parts[0]);
                args.Add(high, parts[1]);
            }
            else
            {
                var name = $"f{paramSeq++}";
                where.Append($" AND {column} = @{name}");
                args.Add(name, value);
            }
        }

        if (!string.IsNullOrWhiteSpace(query.Search) && TextColumns.Length > 0)
        {
            var escaped = query.Search.Trim();
            var parts = TextColumns.Select(c => $"{ToSnakeCase(c)} LIKE @Search");
            where.Append(" AND (").Append(string.Join(" OR ", parts)).Append(')');
            args.Add("Search", $"%{escaped}%");
        }

        var sortColumn = ResolveSort(query.Sort);
        var direction = query.Descending ? "DESC" : "ASC";
        var offset = (query.SafePage - 1) * query.SafePageSize;
        args.Add("Limit", query.SafePageSize);
        args.Add("Offset", offset);

        var countSql = $"SELECT COUNT(1) FROM {Table} WHERE {where}";
        var listSql = $"SELECT * FROM {Table} WHERE {where} ORDER BY {sortColumn} {direction} LIMIT @Limit OFFSET @Offset";

        await using var connection = await factory.OpenAsync(ct);
        var total = await connection.ExecuteScalarAsync<int>(new CommandDefinition(countSql, args, cancellationToken: ct));
        var items = (await connection.QueryAsync<T>(new CommandDefinition(listSql, args, cancellationToken: ct))).ToList();

        return new PagedResult<T>
        {
            Items = items,
            Total = total,
            Page = query.SafePage,
            PageSize = query.SafePageSize
        };
    }

    private static string ResolveSort(string? sort)
    {
        var fallback = Meta.Has(EntityTraits.Audit) ? "created_at" : ToSnakeCase(OwnColumns[0].Name);
        if (string.IsNullOrWhiteSpace(sort)) return fallback;
        if (!ColumnMap.TryGetValue(sort, out var property)) return fallback;
        var column = ToSnakeCase(property.Name);
        return IsSafeColumn(column) ? column : fallback;
    }

    private static bool IsSafeColumn(string column) =>
        column.All(c => char.IsLetterOrDigit(c) || c == '_');

    public async Task<T> InsertAsync(T entity, CancellationToken ct = default)
    {
        if (entity.Id == Guid.Empty) entity.Id = Guid.NewGuid();
        var now = DateTime.UtcNow;
        if (Meta.Has(EntityTraits.Audit) || Meta.Has(EntityTraits.CreatedOnly))
        {
            if (entity.CreatedAt == default) entity.CreatedAt = now;
        }
        if (Meta.Has(EntityTraits.Audit)) entity.UpdatedAt = now;

        var columns = InsertColumns().ToList();
        var sql = $"INSERT INTO {Table} ({string.Join(", ", columns)}) VALUES ({string.Join(", ", columns.Select(c => "@" + ToPascal(c)))})";
        await using var connection = await factory.OpenAsync(ct);
        await connection.ExecuteAsync(new CommandDefinition(sql, entity, cancellationToken: ct));
        return entity;
    }

    public async Task<T?> UpdateAsync(T entity, CancellationToken ct = default)
    {
        var columns = PayloadColumns().ToList();
        if (Meta.Has(EntityTraits.Audit)) columns.Add("updated_at");
        if (columns.Count == 0) return entity;

        var assignments = columns.Select(c => $"{c} = @{ToPascal(c)}");
        var sql = $"UPDATE {Table} SET {string.Join(", ", assignments)} WHERE id = @Id AND {Scope(entity.OrgId)}{Alive()}";
        if (Meta.Has(EntityTraits.Audit)) entity.UpdatedAt = DateTime.UtcNow;

        await using var connection = await factory.OpenAsync(ct);
        var affected = await connection.ExecuteAsync(new CommandDefinition(sql, entity, cancellationToken: ct));
        return affected == 0 ? null : entity;
    }

    public async Task<bool> SoftDeleteAsync(Guid orgId, Guid id, CancellationToken ct = default)
    {
        string sql;
        if (IsSoftDelete)
        {
            sql = $"UPDATE {Table} SET deleted_at = @Now, updated_at = @Now WHERE id = @Id AND {Scope(orgId)} AND deleted_at IS NULL";
        }
        else
        {
            sql = $"DELETE FROM {Table} WHERE id = @Id AND {Scope(orgId)}";
        }

        await using var connection = await factory.OpenAsync(ct);
        var affected = await connection.ExecuteAsync(
            new CommandDefinition(sql, new { Id = id, OrgId = orgId, Now = DateTime.UtcNow }, cancellationToken: ct));
        return affected > 0;
    }

    public async Task<bool> RestoreAsync(Guid orgId, Guid id, CancellationToken ct = default)
    {
        if (!IsSoftDelete) return false;
        var sql = $"UPDATE {Table} SET deleted_at = NULL, archived_at = NULL, updated_at = @Now WHERE id = @Id AND {Scope(orgId)}";
        await using var connection = await factory.OpenAsync(ct);
        var affected = await connection.ExecuteAsync(
            new CommandDefinition(sql, new { Id = id, OrgId = orgId, Now = DateTime.UtcNow }, cancellationToken: ct));
        return affected > 0;
    }

    public async Task<int> CountAsync(Guid orgId, string? extraWhere = null, object? extraParams = null,
        CancellationToken ct = default)
    {
        var where = new StringBuilder(Scope(orgId));
        if (IsSoftDelete) where.Append(" AND deleted_at IS NULL");
        if (!string.IsNullOrWhiteSpace(extraWhere)) where.Append(" AND (").Append(extraWhere).Append(')');
        var sql = $"SELECT COUNT(1) FROM {Table} WHERE {where}";
        await using var connection = await factory.OpenAsync(ct);
        return await connection.ExecuteScalarAsync<int>(
            new CommandDefinition(sql, extraParams ?? new { OrgId = orgId }, cancellationToken: ct));
    }

    public async Task<decimal> SumAsync(string column, Guid orgId, string? extraWhere = null,
        object? extraParams = null, CancellationToken ct = default)
    {
        if (!IsSafeColumn(column)) throw new ArgumentException("Unsafe column", nameof(column));
        var where = new StringBuilder(Scope(orgId));
        if (IsSoftDelete) where.Append(" AND deleted_at IS NULL");
        if (!string.IsNullOrWhiteSpace(extraWhere)) where.Append(" AND (").Append(extraWhere).Append(')');
        var sql = $"SELECT COALESCE(SUM({column}), 0) FROM {Table} WHERE {where}";
        await using var connection = await factory.OpenAsync(ct);
        return await connection.ExecuteScalarAsync<decimal>(
            new CommandDefinition(sql, extraParams ?? new { OrgId = orgId }, cancellationToken: ct));
    }

    private static string ToPascal(string column)
    {
        var sb = new StringBuilder(column.Length);
        var upper = true;
        foreach (var c in column)
        {
            if (c == '_') { upper = true; continue; }
            sb.Append(upper ? char.ToUpperInvariant(c) : c);
            upper = false;
        }
        return sb.ToString();
    }
}
