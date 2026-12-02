using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Logging;

namespace Facilio.Utils.Mail;

public sealed class MailOptions
{
    public bool Enabled { get; set; }
    public string Host { get; set; } = "localhost";
    public int Port { get; set; } = 587;
    public bool UseSsl { get; set; } = true;
    public string? User { get; set; }
    public string? Password { get; set; }
    public string FromAddress { get; set; } = "no-reply@facilio.local";
    public string FromName { get; set; } = "Facilio";
}

public interface IEmailSender
{
    Task SendAsync(string to, string subject, string htmlBody, CancellationToken ct = default);
}

/// <summary>
/// SMTP sender. When mail is not configured the message is written to the log,
/// which keeps invites and reset links usable during development without
/// pretending an email was delivered.
/// </summary>
public sealed class MailHelper(MailOptions options, ILogger<MailHelper> logger) : IEmailSender
{
    public async Task SendAsync(string to, string subject, string htmlBody, CancellationToken ct = default)
    {
        if (!options.Enabled)
        {
            logger.LogInformation("Mail disabled. To: {To} | Subject: {Subject}\n{Body}", to, subject, htmlBody);
            return;
        }

        using var message = new MailMessage
        {
            From = new MailAddress(options.FromAddress, options.FromName),
            Subject = subject,
            Body = htmlBody,
            IsBodyHtml = true
        };
        message.To.Add(to);

        using var client = new SmtpClient(options.Host, options.Port) { EnableSsl = options.UseSsl };
        if (!string.IsNullOrWhiteSpace(options.User))
            client.Credentials = new NetworkCredential(options.User, options.Password);

        try
        {
            await client.SendMailAsync(message, ct);
            logger.LogInformation("Mail sent to {To} ({Subject})", to, subject);
        }
        catch (Exception ex)
        {
            // Never fail the caller's request because mail is down; log for support.
            logger.LogError(ex, "Mail delivery failed for {To} ({Subject})", to, subject);
        }
    }

    public static string Layout(string heading, string bodyHtml, string? actionText = null, string? actionUrl = null)
    {
        var action = actionText is null || actionUrl is null
            ? string.Empty
            : $"""<p style="margin:24px 0"><a href="{actionUrl}" style="background:#0e3aab;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-family:Inter,Arial,sans-serif">{actionText}</a></p>""";

        return $"""
            <div style="font-family:Inter,Arial,sans-serif;color:#111827;max-width:560px;margin:0 auto">
              <h2 style="color:#0e3aab">{heading}</h2>
              {bodyHtml}
              {action}
              <p style="color:#6b7280;font-size:12px">Facilio by PIXOUS Technologies</p>
            </div>
            """;
    }
}
