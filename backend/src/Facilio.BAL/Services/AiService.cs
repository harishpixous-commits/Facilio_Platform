using System.Text;
using System.Text.Json;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;

namespace Facilio.BAL.Services;

public sealed class AiOptions
{
    public bool Enabled { get; set; }
    /// <summary>Key is read from configuration only; never logged or returned.</summary>
    public string? ApiKey { get; set; }
    public string BaseUrl { get; set; } = "https://freebuff.com/api/v1/paid";
    public string Model { get; set; } = "gpt-4o-mini";
    public int MonthlyCostCapRupees { get; set; } = 2000;
}

/// <summary>
/// AI search (doc 06: POST /ai/ask, GET /ai/suggestions, GET /ai/insights).
/// Every answer is derived from org-scoped queries first, so the feature works
/// without an AI provider. When a provider key is configured the grounded facts
/// are passed as context and the provider only writes the sentence.
/// </summary>
public sealed class AiService(
    CrudRepository<AiQuery> queries,
    CrudRepository<AiInsight> insights,
    MySqlConnectionFactory factory,
    AiOptions options)
{
    public static readonly string[] QuickPrompts =
    [
        "Which invoices are overdue?",
        "How much rent is outstanding?",
        "What did we collect this month?",
        "Which leases expire in the next 90 days?",
        "How many spaces are available?",
        "Which maintenance tasks are overdue?",
        "What is our lead pipeline worth?",
        "Which companies owe the most?"
    ];

    public Task<IReadOnlyList<string>> SuggestionsAsync() => Task.FromResult<IReadOnlyList<string>>(QuickPrompts);

    public async Task<AiAskResponse> AskAsync(Guid orgId, Guid userId, AiAskRequest request,
        CancellationToken ct = default)
    {
        var question = request.Question.Trim();
        var response = await AnswerAsync(orgId, question, ct);

        await queries.InsertAsync(new AiQuery
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            UserId = userId,
            Question = question,
            Answer = response.Answer,
            ToolsUsed = JsonSerializer.Serialize(response.ToolsUsed),
            AskedAt = DateTime.UtcNow
        }, ct);

        return response;
    }

    private async Task<AiAskResponse> AnswerAsync(Guid orgId, string question, CancellationToken ct)
    {
        var q = question.ToLowerInvariant();
        var facts = new List<AiFact>();
        var tools = new List<string>();
        var answer = new StringBuilder();
        string? link = null;

        if (q.Contains("overdue") && (q.Contains("invoice") || q.Contains("rent") || q.Contains("outstanding") || q.Contains("due")))
        {
            tools.Add("invoices");
            const string sql = """
                SELECT COUNT(1) AS Count, COALESCE(SUM(balance_due), 0) AS Amount
                FROM invoices WHERE org_id = @OrgId AND deleted_at IS NULL AND status = 'overdue'
                """;
            var row = await factory.QuerySingleAsync<(int Count, decimal Amount)>(sql, new { OrgId = orgId }, ct);
            facts.Add(new AiFact { Label = "Overdue invoices", Value = row.Count.ToString() });
            facts.Add(new AiFact { Label = "Amount overdue", Value = "₹" + row.Amount.ToString("N0") });
            answer.Append($"There {(row.Count == 1 ? "is" : "are")} {row.Count} overdue invoice(s) worth ₹{row.Amount:N0}. ");
            link = "/billing";
        }
        else if (q.Contains("collect") || q.Contains("collected") || q.Contains("revenue"))
        {
            tools.Add("payments");
            const string sql = """
                SELECT COUNT(1) AS Count, COALESCE(SUM(amount), 0) AS Amount
                FROM payments
                WHERE org_id = @OrgId AND deleted_at IS NULL AND status = 'paid'
                  AND paid_on >= DATE_FORMAT(UTC_DATE(), '%Y-%m-01')
                """;
            var row = await factory.QuerySingleAsync<(int Count, decimal Amount)>(sql, new { OrgId = orgId }, ct);
            facts.Add(new AiFact { Label = "Payments this month", Value = row.Count.ToString() });
            facts.Add(new AiFact { Label = "Collected", Value = "₹" + row.Amount.ToString("N0") });
            answer.Append($"₹{row.Amount:N0} has been collected this month across {row.Count} payment(s). ");
            link = "/payments";
        }
        else if (q.Contains("lease") && (q.Contains("expir") || q.Contains("renew")))
        {
            tools.Add("leases");
            const string sql = """
                SELECT COUNT(1) AS Count, COALESCE(SUM(monthly_rent), 0) AS Rent
                FROM leases WHERE org_id = @OrgId AND deleted_at IS NULL
                  AND status IN ('active','expiring')
                  AND end_date BETWEEN UTC_DATE() AND DATE_ADD(UTC_DATE(), INTERVAL 90 DAY)
                """;
            var row = await factory.QuerySingleAsync<(int Count, decimal Rent)>(sql, new { OrgId = orgId }, ct);
            facts.Add(new AiFact { Label = "Leases expiring in 90 days", Value = row.Count.ToString() });
            facts.Add(new AiFact { Label = "Monthly rent at risk", Value = "₹" + row.Rent.ToString("N0") });
            answer.Append($"{row.Count} lease(s) end within 90 days, representing ₹{row.Rent:N0} of monthly rent. ");
            link = "/companies";
        }
        else if (q.Contains("space") && (q.Contains("available") || q.Contains("vacant") || q.Contains("occupan")))
        {
            tools.Add("spaces");
            const string sql = """
                SELECT COUNT(1) AS Total,
                       SUM(status = 'available') AS Available,
                       SUM(status = 'occupied') AS Occupied,
                       COALESCE(SUM(area_sqft), 0) AS Area
                FROM spaces WHERE org_id = @OrgId AND deleted_at IS NULL
                """;
            var row = await factory.QuerySingleAsync<(int Total, int Available, int Occupied, decimal Area)>(sql,
                new { OrgId = orgId }, ct);
            var occupancy = row.Total == 0 ? 0 : Math.Round(row.Occupied * 100m / row.Total, 1);
            facts.Add(new AiFact { Label = "Total spaces", Value = row.Total.ToString() });
            facts.Add(new AiFact { Label = "Available", Value = row.Available.ToString() });
            facts.Add(new AiFact { Label = "Occupancy", Value = occupancy + "%" });
            answer.Append($"Occupancy is {occupancy}%: {row.Occupied} of {row.Total} spaces are let and {row.Available} are available. ");
            link = "/spaces";
        }
        else if (q.Contains("task") || (q.Contains("maintenance") && q.Contains("overdue")))
        {
            tools.Add("maintenance_tasks");
            const string sql = """
                SELECT COUNT(1) AS Count, COALESCE(SUM(estimated_cost), 0) AS Cost
                FROM maintenance_tasks WHERE org_id = @OrgId AND deleted_at IS NULL
                  AND status IN ('scheduled','in_progress','overdue') AND due_date < UTC_DATE()
                """;
            var row = await factory.QuerySingleAsync<(int Count, decimal Cost)>(sql, new { OrgId = orgId }, ct);
            facts.Add(new AiFact { Label = "Overdue tasks", Value = row.Count.ToString() });
            facts.Add(new AiFact { Label = "Estimated cost", Value = "₹" + row.Cost.ToString("N0") });
            answer.Append($"{row.Count} maintenance task(s) are past their due date, with ₹{row.Cost:N0} of estimated cost. ");
            link = "/maintenance";
        }
        else if (q.Contains("lead") || q.Contains("pipeline") || q.Contains("prospect"))
        {
            tools.Add("leads");
            const string sql = """
                SELECT COUNT(1) AS Count, COALESCE(SUM(estimated_value), 0) AS Value
                FROM leads WHERE org_id = @OrgId AND deleted_at IS NULL AND stage NOT IN ('won','lost')
                """;
            var row = await factory.QuerySingleAsync<(int Count, decimal Value)>(sql, new { OrgId = orgId }, ct);
            facts.Add(new AiFact { Label = "Active leads", Value = row.Count.ToString() });
            facts.Add(new AiFact { Label = "Pipeline value", Value = "₹" + row.Value.ToString("N0") });
            answer.Append($"The pipeline holds {row.Count} active lead(s) worth ₹{row.Value:N0}. ");
            link = "/business-hub";
        }
        else if (q.Contains("owe") || q.Contains("top") || q.Contains("customer"))
        {
            tools.Add("invoices");
            const string sql = """
                SELECT c.name AS Name, COALESCE(SUM(i.balance_due), 0) AS Amount
                FROM invoices i JOIN customers c ON c.id = i.customer_id
                WHERE i.org_id = @OrgId AND i.deleted_at IS NULL AND i.balance_due > 0
                GROUP BY c.id, c.name ORDER BY Amount DESC LIMIT 5
                """;
            var rows = await factory.QueryAsync<(string Name, decimal Amount)>(sql, new { OrgId = orgId }, ct);
            foreach (var (name, amount) in rows)
                facts.Add(new AiFact { Label = name, Value = "₹" + amount.ToString("N0") });
            answer.Append(rows.Count == 0
                ? "No company currently owes anything. "
                : $"The largest balances are with {string.Join(", ", rows.Select(r => $"{r.Name} (₹{r.Amount:N0})"))}. ");
            link = "/companies";
        }
        else
        {
            answer.Append("I can answer questions about occupancy, collections, outstanding rent, leases, " +
                          "maintenance and the lead pipeline. Try one of the suggestions.");
        }

        if (options.Enabled && !string.IsNullOrWhiteSpace(options.ApiKey) && facts.Count > 0)
        {
            var polished = await TryPolishAsync(question, answer.ToString(), facts, ct);
            if (!string.IsNullOrWhiteSpace(polished)) answer.Clear().Append(polished);
        }

        return new AiAskResponse
        {
            Answer = answer.ToString().Trim(),
            ToolsUsed = tools,
            Facts = facts,
            Link = link
        };
    }

    /// <summary>Optional provider call. Failure falls back to the deterministic answer.</summary>
    private async Task<string?> TryPolishAsync(string question, string grounded, List<AiFact> facts,
        CancellationToken ct)
    {
        try
        {
            using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(12) };
            client.DefaultRequestHeaders.Authorization =
                new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", options.ApiKey);
            var context = string.Join("; ", facts.Select(f => $"{f.Label}: {f.Value}"));
            var payload = JsonSerializer.Serialize(new
            {
                model = options.Model,
                temperature = 0,
                messages = new object[]
                {
                    new { role = "system", content = "Answer using only the supplied facts. One short paragraph. Indian rupees." },
                    new { role = "user", content = $"Question: {question}\nFacts: {context}\nDraft: {grounded}" }
                }
            });
            using var content = new StringContent(payload, Encoding.UTF8, "application/json");
            using var response = await client.PostAsync($"{options.BaseUrl.TrimEnd('/')}/chat/completions", content, ct);
            if (!response.IsSuccessStatusCode) return null;

            using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(ct));
            return document.RootElement.GetProperty("choices")[0].GetProperty("message")
                .GetProperty("content").GetString();
        }
        catch (Exception)
        {
            return null;
        }
    }

    public async Task<IReadOnlyList<AiInsight>> InsightsAsync(Guid orgId, string? module, CancellationToken ct = default)
    {
        var paged = await insights.ListAsync(orgId, new ListQuery { PageSize = 20, Sort = "generated_at", Dir = "desc" },
            module is null ? null : "module = @Module", new { Module = module }, ct);
        return paged.Items;
    }

    /// <summary>Nightly/refresh job: rebuild the insight cards for the org.</summary>
    public async Task<int> RefreshInsightsAsync(Guid orgId, CancellationToken ct = default)
    {
        await factory.ExecuteAsync("DELETE FROM ai_insights WHERE org_id = @OrgId", new { OrgId = orgId }, ct);

        const string sql = """
            SELECT 'billing' AS Module,
                   CONCAT(COUNT(1), ' invoices are overdue') AS Title,
                   CONCAT('₹', FORMAT(COALESCE(SUM(balance_due), 0), 0), ' needs collecting.') AS Detail,
                   'high' AS Severity, '/billing' AS ActionLink
            FROM invoices WHERE org_id = @OrgId AND deleted_at IS NULL AND status = 'overdue'
            HAVING COUNT(1) > 0
            """;
        var found = await factory.QueryAsync<(string Module, string Title, string Detail, string Severity, string ActionLink)>(
            sql, new { OrgId = orgId }, ct);

        var created = 0;
        foreach (var (module, title, detail, _, link) in found)
        {
            await insights.InsertAsync(new AiInsight
            {
                Id = Guid.NewGuid(),
                OrgId = orgId,
                Module = module,
                Title = title,
                Detail = detail,
                ActionLink = link,
                GeneratedAt = DateTime.UtcNow,
                ExpiresAt = DateTime.UtcNow.AddDays(1)
            }, ct);
            created++;
        }
        return created;
    }
}
