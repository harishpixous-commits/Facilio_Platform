using System.Security.Cryptography;
using Facilio.API.Infrastructure;
using Facilio.BAL.Jobs;
using Facilio.BAL.Services;
using Facilio.BAL.Site;
using Facilio.Model.Common;
using Facilio.DAL;
using Facilio.Utils.Mail;
using Facilio.Utils.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Facilio.API.Hubs;
using Microsoft.AspNetCore.ResponseCompression;
using Microsoft.Extensions.Options;

var builder = WebApplication.CreateBuilder(args);

// ── Options ────────────────────────────────────────────────────────────────
builder.Services.Configure<DatabaseOptions>(builder.Configuration.GetSection("Database"));
builder.Services.Configure<AuthOptions>(builder.Configuration.GetSection("Auth"));
builder.Services.Configure<MailOptions>(builder.Configuration.GetSection("Mail"));
builder.Services.Configure<AiOptions>(builder.Configuration.GetSection("Ai"));
builder.Services.Configure<SiteOptions>(builder.Configuration.GetSection("Site"));
builder.Services.Configure<SpaOptions>(builder.Configuration.GetSection("Spa"));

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
builder.Services.AddSingleton(sp => sp.GetRequiredService<IOptions<SiteOptions>>().Value);
builder.Services.AddSingleton(sp => sp.GetRequiredService<IOptions<SpaOptions>>().Value);
builder.Services.AddSingleton(jwt);
FileService.SigningFallback = jwt.Secret;

// ── Data access ──────────────────────────────────────────────────────────
builder.Services.AddSingleton<MySqlConnectionFactory>();
builder.Services.AddSingleton<DatabaseMigrator>();
builder.Services.AddScoped(typeof(CrudRepository<>));
builder.Services.AddScoped<AuthRepository>();
builder.Services.AddScoped<LedgerRepository>();
builder.Services.AddScoped<DemoRepository>();
builder.Services.AddScoped<SiteRepository>();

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
builder.Services.AddScoped<WorkOrderService>();
builder.Services.AddScoped<PreventivePlanService>();
builder.Services.AddSingleton(builder.Configuration.GetSection("Files").Get<FileStorageOptions>() ?? new FileStorageOptions());
builder.Services.AddScoped<FileService>();
builder.Services.AddScoped<AssetService>();
builder.Services.AddScoped<InspectionService>();
builder.Services.AddScoped<VendorService>();
builder.Services.AddScoped<MaintenanceReportService>();
builder.Services.AddScoped<VisitorService>();
builder.Services.AddScoped<BookingService>();
builder.Services.AddScoped<OrgAdminService>();
builder.Services.AddScoped<ServicePortalService>();
builder.Services.AddScoped<InventoryService>();
builder.Services.AddScoped<PurchasingService>();

// ── Background jobs (MySQL leases, so several instances never double-run) ───
var jobOptions = builder.Configuration.GetSection("Jobs").Get<JobOptions>() ?? new JobOptions();
if (string.IsNullOrWhiteSpace(builder.Configuration["Database:ConnectionString"])) jobOptions.Enabled = false;
builder.Services.AddSingleton(jobOptions);
builder.Services.AddScoped<JobStore>();
builder.Services.AddBackgroundJob<OverdueWorkOrdersJob>("maintenance.overdue");
builder.Services.AddBackgroundJob<PreventiveGeneratorJob>("maintenance.pm");
builder.Services.AddBackgroundJob<SlaWatchJob>("maintenance.sla");
builder.Services.AddBackgroundJob<AssetExpiryJob>("assets.expiry");
builder.Services.AddBackgroundJob<ReorderJob>("inventory.reorder");
builder.Services.AddBackgroundJob<NotificationDigestJob>("notifications.digest");
builder.Services.AddBackgroundJob<NotificationEmailJob>("notifications.email");
builder.Services.AddBackgroundJob<MaintenanceReportJob>("maintenance.report");
builder.Services.AddBackgroundJob<VisitorsCloseDayJob>("visitors.close_day");
builder.Services.AddBackgroundJob<NightlyStatusJob>("billing.nightly");
builder.Services.AddBackgroundJob<MonthlyBillJob>("billing.generate");
builder.Services.AddBackgroundJob<PaymentReminderJob>("billing.reminders");
builder.Services.AddBackgroundJob<FollowUpEscalationJob>("quotations.escalate");
builder.Services.AddBackgroundJob<ArchivePurgeJob>("archive.purge");
builder.Services.AddBackgroundJob<ExportBuildJob>("reports.exports");
builder.Services.AddBackgroundJob<RecurringInspectionsJob>("inspections.recurring");
builder.Services.AddHostedService<JobRunnerService>();
builder.Services.AddScoped<AiService>();
builder.Services.AddScoped<ReportService>();
builder.Services.AddScoped<DashboardService>();
builder.Services.AddScoped<DemoService>();
builder.Services.AddScoped<StartupSeeder>();
builder.Services.AddHttpClient();
builder.Services.AddMemoryCache();
builder.Services.AddSignalR();
builder.Services.AddScoped<IRealtimePush, SignalRPush>();

// ── Public website (Angular site + Site content editor) ─────────────────
builder.Services.AddSingleton(sp => new SiteSeedStore(
    sp.GetRequiredService<SiteOptions>(),
    builder.Environment.ContentRootPath,
    sp.GetRequiredService<ILogger<SiteSeedStore>>()));
builder.Services.AddScoped<SiteContentService>();
builder.Services.AddScoped<SiteSeeder>();
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy(SiteRateLimits.Forms, context => SiteRateLimits.PerClient(context, permits: 8));
    options.AddPolicy(SiteRateLimits.Assistant, context => SiteRateLimits.PerClient(context, permits: 30));
    options.OnRejected = (context, ct) => new ValueTask(context.HttpContext.Response.WriteAsJsonAsync(new ApiError
    {
        Code = "too_many_requests",
        Message = "Too many requests from this connection. Wait a minute and try again."
    }, ct));
});
builder.Services.AddResponseCompression(options =>
{
    // HTML, scripts and styles only: API JSON can carry tokens, so it stays uncompressed (BREACH).
    options.EnableForHttps = true;
    options.MimeTypes = ["text/html", "text/css", "text/javascript", "application/javascript",
        "image/svg+xml", "application/xml", "text/plain"];
    options.Providers.Add<BrotliCompressionProvider>();
    options.Providers.Add<GzipCompressionProvider>();
});

// ── HTTP ────────────────────────────────────────────────────────────────
builder.Services.AddScoped<PermissionFilter>();
builder.Services
    .AddControllers(options => options.Filters.Add<PermissionFilter>())
    .AddJsonOptions(o => o.JsonSerializerOptions.PropertyNamingPolicy = null);

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = TokenHelper.ValidationParameters(jwt);
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                var token = context.Request.Query["access_token"];
                if (!string.IsNullOrEmpty(token) &&
                    context.HttpContext.Request.Path.StartsWithSegments("/hub"))
                    context.Token = token;
                return Task.CompletedTask;
            }
        };
    });
builder.Services.AddAuthorization();

var consoleOrigin = builder.Configuration["Auth:ConsoleOrigin"] ?? "http://localhost:4200";
var consoleOrigins = new[] { consoleOrigin, "http://127.0.0.1:4200", "http://localhost:4200" }
    .Distinct(StringComparer.OrdinalIgnoreCase)
    .ToArray();
builder.Services.AddCors(options => options.AddDefaultPolicy(policy => policy
    .WithOrigins(consoleOrigins)
    .AllowAnyHeader()
    .AllowAnyMethod()
    .AllowCredentials()));

builder.Services.AddOpenApi();

var app = builder.Build();

if (ephemeralJwt)
{
    app.Logger.LogWarning(
        "Jwt:Secret is not configured (needs 32+ characters) — this process uses an ephemeral key, so sessions end on restart.");
}

app.UseMiddleware<ApiExceptionMiddleware>();
app.UseResponseCompression();
var hostsSpa = app.UseSpaFiles();
app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

if (app.Environment.IsDevelopment()) app.MapOpenApi();

app.MapControllers();
app.MapHub<NotificationHub>("/hub/notifications");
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

            var siteSeeder = scope.ServiceProvider.GetRequiredService<SiteSeeder>();
            await siteSeeder.SeedAsync();
        }
        catch (Exception ex)
        {
            app.Logger.LogError(ex,
                "Database bootstrap failed. Start MySQL, then restart the API to migrate and seed.");
        }
    }
}

// The Angular website and console, when a build is present (Spa:RootPath).
if (hostsSpa) app.MapSpaFallback();

app.Run();
