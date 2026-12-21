using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;
using Facilio.Utils.Mail;
using Facilio.Utils.Security;
using Microsoft.Extensions.Logging;

namespace Facilio.BAL.Services;

public sealed class AuthOptions
{
    /// <summary>Public console origin used in invite and reset links.</summary>
    public string ConsoleOrigin { get; set; } = "http://localhost:4200";
    /// <summary>Development only: returns reset tokens in the response instead of email only.</summary>
    public bool ExposeDevTokens { get; set; }
}

public sealed class AuthService(
    AuthRepository auth,
    CrudRepository<User> users,
    CrudRepository<AuthSession> sessions,
    CrudRepository<PasswordReset> resets,
    CrudRepository<UserInvite> invites,
    CrudRepository<UserBuildingRole> userRoles,
    CrudRepository<QrLoginRequest> qrRequests,
    DbConnectionFactory factory,
    JwtOptions jwt,
    AuthOptions options,
    AuditService audit,
    IEmailSender mail,
    ILogger<AuthService> logger)
{
    private const string InvalidCredentials = "Email or password is incorrect.";

    public async Task<ServiceResult<LoginResponse>> LoginAsync(LoginRequest request, string? ip,
        CancellationToken ct = default)
    {
        var user = await auth.FindUserByEmailAsync(request.Email, ct);
        if (user is null)
            return ServiceResult<LoginResponse>.Fail("invalid_credentials", InvalidCredentials, 401);

        if (user.Status == "disabled")
            return ServiceResult<LoginResponse>.Fail("account_disabled",
                "This account is disabled. Contact your administrator.", 403);

        if (user.LockedUntil is { } lockedUntil && lockedUntil > DateTime.UtcNow)
            return ServiceResult<LoginResponse>.Fail("account_locked",
                $"Too many failed attempts. Try again after {lockedUntil:HH:mm} UTC.", 423);

        if (string.IsNullOrWhiteSpace(user.PasswordHash))
            return ServiceResult<LoginResponse>.Fail("password_not_set",
                "This account has not finished setup. Use the invite link you received.", 403);

        if (!PasswordHasher.Verify(request.Password, user.PasswordHash))
        {
            await RegisterFailureAsync(user, ct);
            var attemptsLeft = BusinessRules.MaxLoginAttempts - user.FailedAttempts;
            if (user.LockedUntil is { } until && until > DateTime.UtcNow)
                return ServiceResult<LoginResponse>.Fail("account_locked",
                    $"Too many failed attempts. Account locked until {until:HH:mm} UTC.", 423);
            return ServiceResult<LoginResponse>.Fail("invalid_credentials",
                $"{InvalidCredentials} {Math.Max(attemptsLeft, 0)} attempt(s) left.", 401);
        }

        user.FailedAttempts = 0;
        user.LockedUntil = null;
        user.LastLoginAt = DateTime.UtcNow;
        if (user.Status == "invited") user.Status = "active";
        await users.UpdateAsync(user, ct);

        var response = await IssueTokensAsync(user, request.RememberMe, request.Device, ip, ct);
        await audit.WriteAsync(user.OrgId, user.Id, "auth", "signed_in", "users", user.Id,
            $"{user.FullName} signed in", ip: ip, ct: ct);
        logger.LogInformation("Signed in {Email}", user.Email);

        return ServiceResult<LoginResponse>.Success(response);
    }

    private async Task RegisterFailureAsync(User user, CancellationToken ct)
    {
        user.FailedAttempts += 1;
        if (user.FailedAttempts >= BusinessRules.MaxLoginAttempts)
        {
            user.LockedUntil = DateTime.UtcNow.AddMinutes(BusinessRules.LockoutMinutes);
            user.FailedAttempts = 0;
        }
        await users.UpdateAsync(user, ct);
    }

    private async Task<LoginResponse> IssueTokensAsync(User user, bool rememberMe, string? device, string? ip,
        CancellationToken ct)
    {
        var roles = await auth.GetRolesAsync(user.OrgId, user.Id, ct);
        var permissions = await auth.GetPermissionsAsync(user.OrgId, user.Id, ct);
        var buildingIds = await auth.GetBuildingIdsAsync(user.OrgId, user.Id, ct);

        var access = TokenHelper.CreateAccessToken(jwt, user.Id, user.OrgId, user.Email, user.FullName, roles, buildingIds);
        var refresh = $"{user.OrgId:N}.{TokenHelper.NewToken()}";
        var days = rememberMe ? BusinessRules.RefreshTokenDays : BusinessRules.RefreshTokenDaysNoRemember;
        var expiresAt = DateTime.UtcNow.AddDays(days);

        await sessions.InsertAsync(new AuthSession
        {
            Id = Guid.NewGuid(),
            OrgId = user.OrgId,
            UserId = user.Id,
            RefreshHash = TokenHelper.Hash(refresh),
            Device = device ?? "web",
            Ip = ip,
            ExpiresAt = expiresAt
        }, ct);

        return new LoginResponse
        {
            AccessToken = access.Token,
            RefreshToken = refresh,
            AccessTokenExpiresAt = access.ExpiresAt,
            RefreshTokenExpiresAt = expiresAt,
            Profile = new UserProfile
            {
                Id = user.Id,
                OrgId = user.OrgId,
                Email = user.Email,
                FullName = user.FullName,
                Title = user.Title,
                Phone = user.Phone,
                Status = user.Status,
                Roles = roles,
                Permissions = permissions,
                BuildingIds = buildingIds
            }
        };
    }

    public async Task<ServiceResult<LoginResponse>> RefreshAsync(string refreshToken, string? ip,
        CancellationToken ct = default)
    {
        var (orgId, _) = ParseRefresh(refreshToken);
        if (orgId is null)
            return ServiceResult<LoginResponse>.Fail("invalid_token", "Refresh token is invalid.", 401);

        var session = await auth.FindSessionAsync(orgId.Value, TokenHelper.Hash(refreshToken), ct);
        if (session is null)
            return ServiceResult<LoginResponse>.Fail("invalid_token", "Session expired. Sign in again.", 401);

        var user = await auth.GetUserAsync(session.OrgId, session.UserId, ct);
        if (user is null || user.Status == "disabled")
            return ServiceResult<LoginResponse>.Fail("invalid_token", "Account is not available.", 401);

        // Rotate: the used refresh token is revoked immediately.
        await auth.RevokeSessionAsync(session.OrgId, session.Id, session.UserId, ct);
        var response = await IssueTokensAsync(user, true, session.Device, ip, ct);
        response.RefreshTokenExpiresAt = session.ExpiresAt;
        return ServiceResult<LoginResponse>.Success(response);
    }

    public async Task LogoutAsync(string refreshToken, CancellationToken ct = default)
    {
        var (orgId, _) = ParseRefresh(refreshToken);
        if (orgId is null) return;
        var session = await auth.FindSessionAsync(orgId.Value, TokenHelper.Hash(refreshToken), ct);
        if (session is not null)
            await auth.RevokeSessionAsync(session.OrgId, session.Id, session.UserId, ct);
    }

    private static (Guid? OrgId, string? Token) ParseRefresh(string token)
    {
        var parts = token.Split('.', 2);
        if (parts.Length != 2 || !Guid.TryParseExact(parts[0], "N", out var orgId)) return (null, null);
        return (orgId, parts[1]);
    }

    public async Task<ServiceResult<UserProfile>> MeAsync(Guid orgId, Guid userId, CancellationToken ct = default)
    {
        var user = await auth.GetUserAsync(orgId, userId, ct);
        if (user is null) return ServiceResult<UserProfile>.Fail("not_found", "User not found.", 404);

        return ServiceResult<UserProfile>.Success(new UserProfile
        {
            Id = user.Id,
            OrgId = user.OrgId,
            Email = user.Email,
            FullName = user.FullName,
            Title = user.Title,
            Phone = user.Phone,
            Status = user.Status,
            Roles = await auth.GetRolesAsync(orgId, userId, ct),
            Permissions = await auth.GetPermissionsAsync(orgId, userId, ct),
            BuildingIds = await auth.GetBuildingIdsAsync(orgId, userId, ct)
        });
    }

    public async Task<ServiceResult<string>> ForgotAsync(string email, CancellationToken ct = default)
    {
        var user = await auth.FindUserByEmailAsync(email, ct);
        // Always answer the same way so the endpoint cannot enumerate accounts.
        const string message = "If that email belongs to an account, a reset link is on its way.";

        if (user is null) return ServiceResult<string>.Success(message);

        var token = TokenHelper.NewToken();
        await resets.InsertAsync(new PasswordReset
        {
            Id = Guid.NewGuid(),
            OrgId = user.OrgId,
            UserId = user.Id,
            TokenHash = TokenHelper.Hash(token),
            ExpiresAt = DateTime.UtcNow.AddHours(1)
        }, ct);

        var link = $"{options.ConsoleOrigin.TrimEnd('/')}/reset-password?token={Uri.EscapeDataString(token)}";
        await mail.SendAsync(user.Email, "Reset your Facilio password",
            MailHelper.Layout("Reset your password",
                $"<p>Use the button below within the next 60 minutes to choose a new password. " +
                $"If you did not ask for this, you can ignore the email.</p>", "Set a new password", link), ct);

        return ServiceResult<string>.Success(options.ExposeDevTokens ? $"{message} Dev token: {token}" : message);
    }

    public async Task<ServiceResult> ResetAsync(ResetPasswordRequest request, CancellationToken ct = default)
    {
        if (request.NewPassword.Length < 8)
            return ServiceResult.Fail("weak_password", "Password must be at least 8 characters.", 400);

        const string sql = """
            SELECT * FROM password_resets
            WHERE token_hash = @Hash AND used_at IS NULL AND expires_at > (NOW() AT TIME ZONE 'UTC')
            LIMIT 1
            """;
        var reset = await factory.QuerySingleAsync<PasswordReset>(sql,
            new { Hash = TokenHelper.Hash(request.Token) }, ct);
        if (reset is null)
            return ServiceResult.Fail("invalid_token", "This reset link is invalid or has expired.", 400);

        var user = await auth.GetUserAsync(reset.OrgId, reset.UserId, ct);
        if (user is null) return ServiceResult.Fail("not_found", "Account not found.", 404);

        user.PasswordHash = PasswordHasher.Hash(request.NewPassword);
        user.FailedAttempts = 0;
        user.LockedUntil = null;
        if (user.Status == "invited") user.Status = "active";
        await users.UpdateAsync(user, ct);

        await factory.ExecuteAsync("UPDATE password_resets SET used_at = (NOW() AT TIME ZONE 'UTC') WHERE id = @Id",
            new { reset.Id }, ct);
        await auth.RevokeAllSessionsAsync(user.OrgId, user.Id, ct);
        await audit.WriteAsync(user.OrgId, user.Id, "auth", "password_reset", "users", user.Id,
            $"{user.FullName} reset their password", ct: ct);

        return ServiceResult.Success();
    }

    public async Task<ServiceResult<LoginResponse>> AcceptInviteAsync(AcceptInviteRequest request, string? ip,
        CancellationToken ct = default)
    {
        if (request.Password.Length < 8)
            return ServiceResult<LoginResponse>.Fail("weak_password", "Password must be at least 8 characters.");

        const string sql = """
            SELECT * FROM user_invites
            WHERE token_hash = @Hash AND status = 'pending' AND expires_at > (NOW() AT TIME ZONE 'UTC')
            LIMIT 1
            """;
        var invite = await factory.QuerySingleAsync<UserInvite>(sql,
            new { Hash = TokenHelper.Hash(request.Token) }, ct);
        if (invite is null)
            return ServiceResult<LoginResponse>.Fail("invalid_invite", "This invite is invalid or has expired.", 400);

        var user = await auth.FindUserByEmailAsync(invite.Email, ct);
        if (user is null)
        {
            user = await users.InsertAsync(new User
            {
                Id = Guid.NewGuid(),
                OrgId = invite.OrgId,
                Email = invite.Email,
                FullName = string.IsNullOrWhiteSpace(request.FullName) ? invite.FullName : request.FullName,
                Phone = request.Phone,
                PasswordHash = PasswordHasher.Hash(request.Password),
                Status = "active",
                Title = "Team member"
            }, ct);
        }
        else
        {
            user.FullName = string.IsNullOrWhiteSpace(request.FullName) ? invite.FullName : request.FullName;
            user.Phone = request.Phone ?? user.Phone;
            user.PasswordHash = PasswordHasher.Hash(request.Password);
            user.Status = "active";
            await users.UpdateAsync(user, ct);
        }

        var existing = await factory.ScalarAsync<int>(
            "SELECT COUNT(1) FROM user_building_roles WHERE user_id = @UserId AND role_id = @RoleId",
            new { UserId = user.Id, RoleId = invite.RoleId }, ct);
        if (existing == 0)
        {
            await userRoles.InsertAsync(new UserBuildingRole
            {
                Id = Guid.NewGuid(),
                OrgId = invite.OrgId,
                UserId = user.Id,
                RoleId = invite.RoleId,
                BuildingId = invite.BuildingId
            }, ct);
        }

        await factory.ExecuteAsync(
            "UPDATE user_invites SET status = 'accepted', accepted_at = (NOW() AT TIME ZONE 'UTC') WHERE id = @Id",
            new { invite.Id }, ct);

        var response = await IssueTokensAsync(user, true, "invite", ip, ct);
        return ServiceResult<LoginResponse>.Success(response);
    }

    public async Task<IReadOnlyList<SessionInfo>> GetSessionsAsync(Guid orgId, Guid userId,
        CancellationToken ct = default) => await auth.GetSessionsAsync(orgId, userId, ct);

    public async Task<ServiceResult> RevokeSessionAsync(Guid orgId, Guid userId, Guid sessionId,
        CancellationToken ct = default)
    {
        await auth.RevokeSessionAsync(orgId, sessionId, userId, ct);
        return ServiceResult.Success();
    }

    public async Task<ServiceResult<QrStartResponse>> StartQrAsync(Guid orgId, CancellationToken ct = default)
    {
        var code = TokenHelper.NewToken(24);
        var expires = DateTime.UtcNow.AddMinutes(2);
        await qrRequests.InsertAsync(new QrLoginRequest
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            Code = code,
            Status = "waiting",
            ExpiresAt = expires
        }, ct);
        return ServiceResult<QrStartResponse>.Success(new QrStartResponse { Code = code, ExpiresAt = expires });
    }

    public async Task<ServiceResult<LoginResponse>> PollQrAsync(string code, string? ip, CancellationToken ct = default)
    {
        const string sql = "SELECT * FROM qr_login_requests WHERE code = @Code ORDER BY created_at DESC LIMIT 1";
        var request = await factory.QuerySingleAsync<QrLoginRequest>(sql, new { Code = code }, ct);
        if (request is null)
            return ServiceResult<LoginResponse>.Fail("not_found", "QR request not found.", 404);

        if (request.Status == "waiting" && request.ExpiresAt <= DateTime.UtcNow)
        {
            await factory.ExecuteAsync("UPDATE qr_login_requests SET status = 'expired' WHERE id = @Id",
                new { request.Id }, ct);
            return ServiceResult<LoginResponse>.Fail("pending", "expired", 200);
        }

        if (request.Status != "approved" || request.ApprovedUserId is null)
            return ServiceResult<LoginResponse>.Fail("pending", "waiting", 200);

        var user = await auth.GetUserAsync(request.OrgId, request.ApprovedUserId.Value, ct);
        if (user is null) return ServiceResult<LoginResponse>.Fail("not_found", "User not found.", 404);

        await factory.ExecuteAsync("UPDATE qr_login_requests SET status = 'expired' WHERE id = @Id",
            new { request.Id }, ct);
        return ServiceResult<LoginResponse>.Success(await IssueTokensAsync(user, false, "qr", ip, ct));
    }

    public async Task<ServiceResult> ApproveQrAsync(string code, Guid userId, CancellationToken ct = default)
    {
        const string sql = """
            UPDATE qr_login_requests SET status = 'approved', approved_user_id = @UserId
            WHERE code = @Code AND status = 'waiting' AND expires_at > (NOW() AT TIME ZONE 'UTC')
            """;
        var affected = await factory.ExecuteAsync(sql, new { Code = code, UserId = userId }, ct);
        return affected > 0
            ? ServiceResult.Success()
            : ServiceResult.Fail("invalid_code", "This QR code has expired. Refresh it and try again.", 400);
    }

    public async Task<ServiceResult> ChangePasswordAsync(Guid orgId, Guid userId, string current,
        string next, CancellationToken ct = default)
    {
        var user = await auth.GetUserAsync(orgId, userId, ct);
        if (user is null) return ServiceResult.Fail("not_found", "User not found.", 404);
        if (!PasswordHasher.Verify(current, user.PasswordHash))
            return ServiceResult.Fail("invalid_credentials", "Your current password is incorrect.", 400);
        if (next.Length < 8)
            return ServiceResult.Fail("weak_password", "Password must be at least 8 characters.");

        user.PasswordHash = PasswordHasher.Hash(next);
        await users.UpdateAsync(user, ct);
        await auth.RevokeAllSessionsAsync(orgId, userId, ct);
        await audit.WriteAsync(orgId, userId, "auth", "password_changed", "users", userId, "Password changed", ct: ct);
        return ServiceResult.Success();
    }

    /// <summary>Creates an invite and emails the accept link (Settings: Users).</summary>
    public async Task<ServiceResult<UserInvite>> InviteAsync(Guid orgId, Guid invitedBy, InviteUserRequest request,
        CancellationToken ct = default)
    {
        var existing = await auth.FindUserByEmailAsync(request.Email, ct);
        if (existing is not null && existing.OrgId == orgId)
            return ServiceResult<UserInvite>.Fail("already_member", "This email already belongs to a member.", 409);

        var token = TokenHelper.NewToken();
        var invite = await invites.InsertAsync(new UserInvite
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            Email = request.Email.Trim(),
            FullName = request.FullName,
            RoleId = request.RoleId,
            BuildingId = request.BuildingId,
            TokenHash = TokenHelper.Hash(token),
            Status = "pending",
            ExpiresAt = DateTime.UtcNow.AddHours(72),
            InvitedBy = invitedBy
        }, ct);

        var link = $"{options.ConsoleOrigin.TrimEnd('/')}/accept-invite?token={Uri.EscapeDataString(token)}";
        await mail.SendAsync(request.Email, "You are invited to Facilio",
            MailHelper.Layout("Welcome to Facilio",
                $"<p>{request.FullName}, you have been invited to the PIXOUS workspace. " +
                $"Set your password to get started.</p>", "Accept the invite", link), ct);

        return ServiceResult<UserInvite>.Success(invite);
    }
}
