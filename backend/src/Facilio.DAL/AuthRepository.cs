using Facilio.Model.Entities;
using Facilio.Model.Dtos;

namespace Facilio.DAL;

/// <summary>Raw queries that need joins across the access-control tables.</summary>
public sealed class AuthRepository(DbConnectionFactory factory)
{
    public async Task<User?> FindUserByEmailAsync(string email, CancellationToken ct = default)
    {
        const string sql = """
            SELECT * FROM users
            WHERE LOWER(email) = LOWER(@Email) AND deleted_at IS NULL
            ORDER BY (status = 'active') DESC, created_at ASC
            LIMIT 1
            """;
        return await factory.QuerySingleAsync<User>(sql, new { Email = email.Trim() }, ct);
    }

    public async Task<User?> GetUserAsync(Guid orgId, Guid id, CancellationToken ct = default)
    {
        const string sql = "SELECT * FROM users WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL LIMIT 1";
        return await factory.QuerySingleAsync<User>(sql, new { Id = id, OrgId = orgId }, ct);
    }

    public async Task<IReadOnlyList<string>> GetRolesAsync(Guid orgId, Guid userId, CancellationToken ct = default)
    {
        const string sql = """
            SELECT DISTINCT r.name
            FROM user_building_roles ubr
            JOIN roles r ON r.id = ubr.role_id
            WHERE ubr.org_id = @OrgId AND ubr.user_id = @UserId AND r.deleted_at IS NULL
            ORDER BY r.name
            """;
        var rows = await factory.QueryAsync<string>(sql, new { OrgId = orgId, UserId = userId }, ct);
        return rows.ToList();
    }

    public async Task<IReadOnlyList<string>> GetPermissionsAsync(Guid orgId, Guid userId,
        CancellationToken ct = default)
    {
        const string sql = """
            SELECT DISTINCT p.perm_key
            FROM user_building_roles ubr
            JOIN role_permissions rp ON rp.role_id = ubr.role_id
            JOIN permissions p ON p.id = rp.permission_id
            WHERE ubr.org_id = @OrgId AND ubr.user_id = @UserId
              AND NOT EXISTS (SELECT 1 FROM org_modules om JOIN module_permissions mp ON mp.module_key = om.module_key
                              WHERE om.org_id = @OrgId AND om.enabled = 0 AND mp.perm_module = p.module)
            ORDER BY p.perm_key
            """;
        var rows = await factory.QueryAsync<string>(sql, new { OrgId = orgId, UserId = userId }, ct);
        return rows.ToList();
    }

    public async Task<IReadOnlyList<Guid>> GetBuildingIdsAsync(Guid orgId, Guid userId,
        CancellationToken ct = default)
    {
        const string sql = """
            SELECT DISTINCT building_id
            FROM user_building_roles
            WHERE org_id = @OrgId AND user_id = @UserId AND building_id IS NOT NULL
            """;
        var rows = await factory.QueryAsync<Guid>(sql, new { OrgId = orgId, UserId = userId }, ct);
        return rows.ToList();
    }

    public async Task<IReadOnlyList<SessionInfo>> GetSessionsAsync(Guid orgId, Guid userId,
        CancellationToken ct = default)
    {
        const string sql = """
            SELECT id, device, ip, created_at AS CreatedAt, expires_at AS ExpiresAt, last_used_at AS LastUsedAt
            FROM auth_sessions
            WHERE org_id = @OrgId AND user_id = @UserId AND revoked_at IS NULL AND expires_at > (NOW() AT TIME ZONE 'UTC')
            ORDER BY created_at DESC
            """;
        var rows = await factory.QueryAsync<SessionInfo>(sql, new { OrgId = orgId, UserId = userId }, ct);
        return rows.ToList();
    }

    public async Task<AuthSession?> FindSessionAsync(Guid orgId, string refreshHash,
        CancellationToken ct = default)
    {
        const string sql = """
            SELECT * FROM auth_sessions
            WHERE org_id = @OrgId AND refresh_hash = @Hash AND revoked_at IS NULL AND expires_at > (NOW() AT TIME ZONE 'UTC')
            LIMIT 1
            """;
        return await factory.QuerySingleAsync<AuthSession>(sql, new { OrgId = orgId, Hash = refreshHash }, ct);
    }

    public async Task RevokeSessionAsync(Guid orgId, Guid sessionId, Guid userId, CancellationToken ct = default)
    {
        const string sql = """
            UPDATE auth_sessions SET revoked_at = (NOW() AT TIME ZONE 'UTC')
            WHERE id = @Id AND org_id = @OrgId AND user_id = @UserId
            """;
        await factory.ExecuteAsync(sql, new { Id = sessionId, OrgId = orgId, UserId = userId }, ct);
    }

    public async Task RevokeAllSessionsAsync(Guid orgId, Guid userId, CancellationToken ct = default)
    {
        const string sql = """
            UPDATE auth_sessions SET revoked_at = (NOW() AT TIME ZONE 'UTC')
            WHERE org_id = @OrgId AND user_id = @UserId AND revoked_at IS NULL
            """;
        await factory.ExecuteAsync(sql, new { OrgId = orgId, UserId = userId }, ct);
    }

    public async Task<Organization?> GetOrganizationAsync(Guid orgId, CancellationToken ct = default)
    {
        const string sql = "SELECT * FROM organizations WHERE id = @OrgId LIMIT 1";
        return await factory.QuerySingleAsync<Organization>(sql, new { OrgId = orgId }, ct);
    }

    /// <summary>True when the permission belongs to a module the organisation has switched off (V053).</summary>
    public async Task<bool> IsModuleOffAsync(Guid orgId, string key, CancellationToken ct = default)
    {
        const string sql = """
            SELECT COUNT(1)
            FROM permissions p
            JOIN module_permissions mp ON mp.perm_module = p.module
            JOIN org_modules om ON om.module_key = mp.module_key AND om.org_id = p.org_id AND om.enabled = 0
            WHERE p.org_id = @OrgId AND p.perm_key = @Key
            """;
        return await factory.ScalarAsync<int>(sql, new { OrgId = orgId, Key = key }, ct) > 0;
    }

    public async Task<bool> HasPermissionAsync(Guid orgId, Guid userId, string key, CancellationToken ct = default)
    {
        const string sql = """
            SELECT COUNT(1)
            FROM user_building_roles ubr
            JOIN role_permissions rp ON rp.role_id = ubr.role_id
            JOIN permissions p ON p.id = rp.permission_id
            WHERE ubr.org_id = @OrgId AND ubr.user_id = @UserId AND p.perm_key = @Key
              AND NOT EXISTS (SELECT 1 FROM org_modules om JOIN module_permissions mp ON mp.module_key = om.module_key
                              WHERE om.org_id = @OrgId AND om.enabled = 0 AND mp.perm_module = p.module)
            """;
        var count = await factory.ScalarAsync<int>(sql, new { OrgId = orgId, UserId = userId, Key = key }, ct);
        return count > 0;
    }

    /// <summary>
    /// The widest scope any of the user's roles grants for a permission:
    /// "all", "own" (records they created or own) or "assigned"; null without it.
    /// </summary>
    public async Task<string?> GetScopeAsync(Guid orgId, Guid userId, string key, CancellationToken ct = default)
    {
        const string sql = """
            SELECT rp.scope_rule
            FROM user_building_roles ubr
            JOIN role_permissions rp ON rp.role_id = ubr.role_id
            JOIN permissions p ON p.id = rp.permission_id
            WHERE ubr.org_id = @OrgId AND ubr.user_id = @UserId AND p.perm_key = @Key
              AND NOT EXISTS (SELECT 1 FROM org_modules om JOIN module_permissions mp ON mp.module_key = om.module_key
                              WHERE om.org_id = @OrgId AND om.enabled = 0 AND mp.perm_module = p.module)
            ORDER BY array_position(ARRAY['all','own','assigned'], rp.scope_rule)
            LIMIT 1
            """;
        return await factory.ScalarAsync<string>(sql, new { OrgId = orgId, UserId = userId, Key = key }, ct);
    }

    public async Task<int> CountActiveOwnersAsync(Guid orgId, Guid exceptUserId, CancellationToken ct = default)
    {
        const string sql = """
            SELECT COUNT(DISTINCT u.id)
            FROM users u
            JOIN user_building_roles ubr ON ubr.user_id = u.id
            JOIN roles r ON r.id = ubr.role_id
            WHERE u.org_id = @OrgId AND u.id <> @ExceptUserId
              AND u.status = 'active' AND u.deleted_at IS NULL AND r.name = 'Owner'
            """;
        return await factory.ScalarAsync<int>(sql, new { OrgId = orgId, ExceptUserId = exceptUserId }, ct);
    }
}
