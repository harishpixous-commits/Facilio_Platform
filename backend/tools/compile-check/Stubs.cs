// Compile-check stand-ins for NuGet packages this workspace cannot download.
// Signatures follow the real packages closely enough for type checking only.
#nullable enable
using System.Data;
using System.Data.Common;

namespace Dapper
{
    [Flags] public enum CommandFlags { None = 0, Buffered = 1, Pipelined = 2, NoCache = 4 }
    public struct CommandDefinition
    {
        public CommandDefinition(string commandText, object? parameters = null, IDbTransaction? transaction = null, int? commandTimeout = null,
            CommandType? commandType = null, CommandFlags flags = CommandFlags.Buffered, CancellationToken cancellationToken = default) { }
    }
    public class DynamicParameters
    {
        public DynamicParameters() { }
        public DynamicParameters(object? template) { }
        public void Add(string name, object? value = null, DbType? dbType = null, ParameterDirection? direction = null, int? size = null) { }
        public void AddDynamicParams(object? param) { }
        public T Get<T>(string name) => default!;
        public IEnumerable<string> ParameterNames => [];
    }
    public static class DefaultTypeMap { public static bool MatchNamesWithUnderscores { get; set; } }
    public static class SqlMapper
    {
        public abstract class TypeHandler<T>
        {
            public abstract void SetValue(IDbDataParameter parameter, T? value);
            public abstract T? Parse(object value);
        }
        public static void AddTypeHandler<T>(TypeHandler<T> handler) { }
        public static Task<IEnumerable<T>> QueryAsync<T>(this IDbConnection cnn, string sql, object? param = null, IDbTransaction? transaction = null, int? commandTimeout = null, CommandType? commandType = null) => null!;
        public static Task<IEnumerable<T>> QueryAsync<T>(this IDbConnection cnn, CommandDefinition command) => null!;
        public static Task<IEnumerable<dynamic>> QueryAsync(this IDbConnection cnn, string sql, object? param = null, IDbTransaction? transaction = null, int? commandTimeout = null, CommandType? commandType = null) => null!;
        public static Task<IEnumerable<dynamic>> QueryAsync(this IDbConnection cnn, CommandDefinition command) => null!;
        public static Task<T> QuerySingleAsync<T>(this IDbConnection cnn, string sql, object? param = null, IDbTransaction? transaction = null, int? commandTimeout = null, CommandType? commandType = null) => null!;
        public static Task<T> QuerySingleAsync<T>(this IDbConnection cnn, CommandDefinition command) => null!;
        public static Task<T?> QuerySingleOrDefaultAsync<T>(this IDbConnection cnn, string sql, object? param = null, IDbTransaction? transaction = null, int? commandTimeout = null, CommandType? commandType = null) => null!;
        public static Task<T?> QuerySingleOrDefaultAsync<T>(this IDbConnection cnn, CommandDefinition command) => null!;
        public static Task<T?> QueryFirstOrDefaultAsync<T>(this IDbConnection cnn, string sql, object? param = null, IDbTransaction? transaction = null, int? commandTimeout = null, CommandType? commandType = null) => null!;
        public static Task<T?> QueryFirstOrDefaultAsync<T>(this IDbConnection cnn, CommandDefinition command) => null!;
        public static Task<T> QueryFirstAsync<T>(this IDbConnection cnn, CommandDefinition command) => null!;
        public static Task<int> ExecuteAsync(this IDbConnection cnn, string sql, object? param = null, IDbTransaction? transaction = null, int? commandTimeout = null, CommandType? commandType = null) => null!;
        public static Task<int> ExecuteAsync(this IDbConnection cnn, CommandDefinition command) => null!;
        public static Task<T?> ExecuteScalarAsync<T>(this IDbConnection cnn, string sql, object? param = null, IDbTransaction? transaction = null, int? commandTimeout = null, CommandType? commandType = null) => null!;
        public static Task<T?> ExecuteScalarAsync<T>(this IDbConnection cnn, CommandDefinition command) => null!;
        public static Task<object?> ExecuteScalarAsync(this IDbConnection cnn, CommandDefinition command) => null!;
    }
}

namespace MySqlConnector
{
    public enum MySqlErrorCode { None = 0, DuplicateKeyEntry = 1062, NoSuchTable = 1146, RowIsReferenced = 1217, RowIsReferenced2 = 1451, NoReferencedRow2 = 1452, LockDeadlock = 1213, LockWaitTimeout = 1205, CheckConstraintViolated = 3819 }
    public sealed class MySqlException : DbException
    {
        public new MySqlErrorCode ErrorCode => MySqlErrorCode.None;
        public int Number => 0;
    }
    public sealed class MySqlConnection : DbConnection
    {
        public MySqlConnection(string? connectionString) { }
        [System.Diagnostics.CodeAnalysis.AllowNull] public override string ConnectionString { get; set; } = "";
        public override string Database => "";
        public override string DataSource => "";
        public override string ServerVersion => "";
        public override ConnectionState State => ConnectionState.Closed;
        public override void ChangeDatabase(string databaseName) { }
        public override void Close() { }
        public override void Open() { }
        protected override DbTransaction BeginDbTransaction(IsolationLevel isolationLevel) => null!;
        protected override DbCommand CreateDbCommand() => null!;
        public new Task<MySqlTransaction> BeginTransactionAsync(CancellationToken cancellationToken = default) => null!;
        public new Task<MySqlTransaction> BeginTransactionAsync(IsolationLevel isolationLevel, CancellationToken cancellationToken = default) => null!;
    }
    public sealed class MySqlTransaction : DbTransaction
    {
        public override IsolationLevel IsolationLevel => IsolationLevel.ReadCommitted;
        protected override DbConnection? DbConnection => null;
        public override void Commit() { }
        public override void Rollback() { }
    }
}

namespace Konscious.Security.Cryptography
{
    public sealed class Argon2id : IDisposable
    {
        public Argon2id(byte[] password) { }
        public byte[]? Salt { get; set; }
        public int MemorySize { get; set; }
        public int Iterations { get; set; }
        public int DegreeOfParallelism { get; set; }
        public byte[] GetBytes(int count) => new byte[count];
        public Task<byte[]> GetBytesAsync(int count) => Task.FromResult(new byte[count]);
        public void Dispose() { }
    }
}

namespace Microsoft.IdentityModel.Tokens
{
    public abstract class SecurityKey { }
    public sealed class SymmetricSecurityKey(byte[] key) : SecurityKey { }
    public sealed class SigningCredentials(SecurityKey key, string algorithm) { }
    public static class SecurityAlgorithms { public const string HmacSha256 = "HS256"; }
    public sealed class TokenValidationParameters
    {
        public bool ValidateIssuer { get; set; } public string? ValidIssuer { get; set; }
        public bool ValidateAudience { get; set; } public string? ValidAudience { get; set; }
        public bool ValidateIssuerSigningKey { get; set; } public SecurityKey? IssuerSigningKey { get; set; }
        public bool ValidateLifetime { get; set; } public TimeSpan ClockSkew { get; set; }
        public string? NameClaimType { get; set; } public string? RoleClaimType { get; set; }
    }
}

namespace System.IdentityModel.Tokens.Jwt
{
    using System.Security.Claims;
    using Microsoft.IdentityModel.Tokens;
    public static class JwtRegisteredClaimNames { public const string Sub = "sub", Email = "email", Jti = "jti"; }
    public sealed class JwtSecurityToken(string? issuer = null, string? audience = null, IEnumerable<Claim>? claims = null,
        DateTime? notBefore = null, DateTime? expires = null, SigningCredentials? signingCredentials = null) { }
    public sealed class JwtSecurityTokenHandler { public string WriteToken(JwtSecurityToken token) => ""; }
}

namespace Microsoft.AspNetCore.Authentication.JwtBearer
{
    using Microsoft.AspNetCore.Authentication;
    using Microsoft.IdentityModel.Tokens;
    public static class JwtBearerDefaults { public const string AuthenticationScheme = "Bearer"; }
    public sealed class JwtBearerOptions : AuthenticationSchemeOptions { public TokenValidationParameters TokenValidationParameters { get; set; } = new(); }
}

namespace Microsoft.Extensions.DependencyInjection
{
    using Microsoft.AspNetCore.Authentication;
    using Microsoft.AspNetCore.Authentication.JwtBearer;
    public static class JwtStubExtensions
    {
        public static AuthenticationBuilder AddJwtBearer(this AuthenticationBuilder builder, Action<JwtBearerOptions> configure) => builder;
        public static IServiceCollection AddOpenApi(this IServiceCollection services) => services;
    }
}

namespace Microsoft.AspNetCore.Builder
{
    using Microsoft.AspNetCore.Routing;
    public static class OpenApiStubExtensions
    {
        public static IEndpointConventionBuilder MapOpenApi(this IEndpointRouteBuilder endpoints, string pattern = "/openapi/{documentName}.json") => null!;
    }
}
