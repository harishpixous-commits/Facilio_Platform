using System.Security.Cryptography;
using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.DAL;
using Facilio.Utils.Mail;
using Facilio.Utils.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Options;

var builder = WebApplication.CreateBuilder(args);

// ── Options ────────────────────────────────────────────────────────────────
builder.Services.Configure<DatabaseOptions>(builder.Configuration.GetSection("Database"));
builder.Services.Configure<AuthOptions>(builder.Configuration.GetSection("Auth"));
builder.Services.Configure<MailOptions>(builder.Configuration.GetSection("Mail"));
builder.Services.Configure<AiOptions>(builder.Configuration.GetSection("Ai"));

// JWT is resolved once so the signer and the validator always share a key.
var jwt = builder.Configuration.GetSection("Jwt").Get<JwtOptions>() ?? new JwtOptions();
var ephemeralJwt = jwt.Secret.Length < 32;
if (ephemeralJwt)
{
    jwt = new JwtOptions
    {
        Secret = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48)),
        Issuer = jwt.Issuer,
        Audience = jwt.Audience,
        AccessTokenMinutes = jwt.AccessTokenMinutes
    };
}

builder.Services.AddSingleton(sp => sp.GetRequiredService<IOptions<DatabaseOptions>>().Value);
builder.Services.AddSingleton(sp => sp.GetRequiredService<IOptions<AuthOptions>>().Value);
builder.Services.AddSingleton(sp => sp.GetRequiredService<IOptions<MailOptions>>().Value);
builder.Services.AddSingleton(sp => sp.GetRequiredService<IOptions<AiOptions>>().Value);
builder.Services.AddSingleton(jwt);

// ── Data access ──────────────────────────────────────────────────────────
builder.Services.AddSingleton<MySqlConnectionFactory>();
builder.Services.AddSingleton<DatabaseMigrator>();
builder.Services.AddScoped(typeof(CrudRepository<>));
builder.Services.AddScoped<AuthRepository>();
builder.Services.AddScoped<LedgerRepository>();
builder.Services.AddScoped<DemoRepository>();

// ── Services ────────────────────────────────────────────────────────────
builder.Services.AddScoped<AuditService>();
builder.Services.AddScoped<NotificationService>();
builder.Services.AddScoped<NumberingService>();
builder.Services.AddScoped<IEmailSender, MailHelper>();
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<LedgerService>();
builder.Services.AddScoped<DirectoryService>();
builder.Services.AddScoped<AllocationService>();
builder.Services.AddScoped<ApprovalService>();
builder.Services.AddScoped<LeadService>();
builder.Services.AddScoped<QuotationService>();
builder.Services.AddScoped<BillingService>();
builder.Services.AddScoped<MaintenanceService>();
builder.Services.AddScoped<AiService>();
builder.Services.AddScoped<ReportService>();
builder.Services.AddScoped<DashboardService>();
builder.Services.AddScoped<DemoService>();
builder.Services.AddScoped<StartupSeeder>();
builder.Services.AddHttpClient();

// ── HTTP ────────────────────────────────────────────────────────────────
builder.Services.AddScoped<PermissionFilter>();
builder.Services
    .AddControllers(options => options.Filters.Add<PermissionFilter>())
    .AddJsonOptions(o => o.JsonSerializerOptions.PropertyNamingPolicy = null);

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options => options.TokenValidationParameters = TokenHelper.ValidationParameters(jwt));
builder.Services.AddAuthorization();

var consoleOrigin = builder.Configuration["Auth:ConsoleOrigin"] ?? "http://localhost:4200";
var consoleOrigins = new[] { consoleOrigin, "http://127.0.0.1:4200", "http://localhost:4200" }
    .Distinct(StringComparer.OrdinalIgnoreCase)
    .ToArray();
builder.Services.AddCors(options => options.AddDefaultPolicy(policy => policy
    .WithOrigins(consoleOrigins)
    .AllowAnyHeader()
    .AllowAnyMethod()));

builder.Services.AddOpenApi();

var app = builder.Build();

if (ephemeralJwt)
{
    app.Logger.LogWarning(
        "Jwt:Secret is not configured (needs 32+ characters) — this process uses an ephemeral key, so sessions end on restart.");
}

app.UseMiddleware<ApiExceptionMiddleware>();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

if (app.Environment.IsDevelopment()) app.MapOpenApi();

app.MapControllers();
app.MapGet("/health", () => Results.Ok(new
{
    status = "ok",
    service = "facilio-api",
    environment = app.Environment.EnvironmentName,
    time = DateTime.UtcNow
}));

// ── Schema + seed on boot ───────────────────────────────────────────────
using (var scope = app.Services.CreateScope())
{
    var options = scope.ServiceProvider.GetRequiredService<DatabaseOptions>();
    if (string.IsNullOrWhiteSpace(options.ConnectionString))
    {
        app.Logger.LogWarning(
            "Database:ConnectionString is not set — the API can serve but nothing is persisted.");
    }
    else if (options.RunMigrationsOnStartup)
    {
        try
        {
            var migrator = scope.ServiceProvider.GetRequiredService<DatabaseMigrator>();
            var ran = await migrator.MigrateAsync(app.Environment.ContentRootPath);
            app.Logger.LogInformation("Applied {Count} migration(s): {Versions}", ran.Count,
                string.Join(", ", ran));

            var seeder = scope.ServiceProvider.GetRequiredService<StartupSeeder>();
            await seeder.SeedAsync();
        }
        catch (Exception ex)
        {
            app.Logger.LogError(ex,
                "Database bootstrap failed. Start MySQL, then restart the API to migrate and seed.");
        }
    }
}

app.Run();
