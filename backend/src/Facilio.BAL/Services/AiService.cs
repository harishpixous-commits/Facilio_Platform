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
    /// <summary>openai, azure, anthropic, gemini, openrouter, freebuff, ollama or custom.</summary>
    public string Provider { get; set; } = "openai";
    /// <summary>Key is read from configuration only; never logged or returned.</summary>
    public string? ApiKey { get; set; }
    public string BaseUrl { get; set; } = "https://freebuff.com/api/v1/paid";
    public string Model { get; set; } = "gpt-4o-mini";
    public double Temperature { get; set; }
    public string SystemPrompt { get; set; } =
        "You are Facilio AI. Answer only from the supplied facility facts. One short paragraph, Indian rupees.";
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
    DbConnectionFactory factory,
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

    public bool IsEnabled => options.Enabled && !string.IsNullOrWhiteSpace(options.ApiKey);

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
                  AND paid_on >= date_trunc('month', ((NOW() AT TIME ZONE 'UTC')::date))::date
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
                  AND end_date BETWEEN (NOW() AT TIME ZONE 'UTC')::date AND ((NOW() AT TIME ZONE 'UTC')::date + (90) * INTERVAL '1 day')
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
                       SUM((status = 'available')::int) AS Available,
                       SUM((status = 'occupied')::int) AS Occupied,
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
                  AND status IN ('scheduled','in_progress','overdue') AND due_date < (NOW() AT TIME ZONE 'UTC')::date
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
        else if (IsEnabled)
        {
            tools.Add("ai");
            var orgContext = await GatherOrgContextAsync(orgId, ct);
            var freeAnswer = await TryFreeAskAsync(question, orgContext, ct);
            if (!string.IsNullOrWhiteSpace(freeAnswer))
                answer.Append(freeAnswer);
            else
                answer.Append("I can answer questions about occupancy, collections, outstanding rent, leases, " +
                              "maintenance and the lead pipeline. Try one of the suggestions.");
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

    /// <summary>Multi-turn chat: accepts message history and sends the full conversation to Claude.</summary>
    public async Task<AiAskResponse> ChatAsync(Guid orgId, Guid userId, List<AiChatMessage> history,
        CancellationToken ct = default)
    {
        if (!IsEnabled)
            return new AiAskResponse
            {
                Answer = "AI is not configured. Ask your administrator to add a Claude API key.",
                ToolsUsed = [], Facts = [], Link = null
            };

        var provider = Ai.AiProviderFactory.Create(options);
        if (provider is null)
            return new AiAskResponse
            {
                Answer = "AI provider is not available.",
                ToolsUsed = [], Facts = [], Link = null
            };

        var orgContext = await GatherOrgContextAsync(orgId, ct);
        var systemPrompt = options.SystemPrompt + "\n\nCurrent facility data:\n" + orgContext;

        var messages = history.Select(m => new Ai.ChatMessage(m.Role, m.Content)).ToList();

        var reply = await provider.ChatAsync(
            new Ai.AiChatRequest(systemPrompt, messages, options.Temperature), ct);

        var lastQuestion = history.LastOrDefault(m => m.Role == "user")?.Content ?? "";
        await queries.InsertAsync(new AiQuery
        {
            Id = Guid.NewGuid(), OrgId = orgId, UserId = userId,
            Question = lastQuestion, Answer = reply ?? "", ToolsUsed = "[\"ai\"]",
            AskedAt = DateTime.UtcNow
        }, ct);

        return new AiAskResponse
        {
            Answer = reply?.Trim() ?? "I could not generate a response. Please try again.",
            ToolsUsed = ["ai"], Facts = [], Link = null
        };
    }

    private async Task<string> GatherOrgContextAsync(Guid orgId, CancellationToken ct)
    {
        var parts = new List<string>();
        try
        {
            var spaceSql = "SELECT COUNT(1) AS Total, SUM((status='available')::int) AS Avail, SUM((status='occupied')::int) AS Occ FROM spaces WHERE org_id=@O AND deleted_at IS NULL";
            var s = await factory.QuerySingleAsync<(int Total, int Avail, int Occ)>(spaceSql, new { O = orgId }, ct);
            parts.Add($"Spaces: {s.Total} total, {s.Occ} occupied, {s.Avail} available");
        } catch { /* skip */ }
        try
        {
            var invSql = "SELECT COUNT(1) AS C, COALESCE(SUM(balance_due),0) AS A FROM invoices WHERE org_id=@O AND deleted_at IS NULL AND status='overdue'";
            var i = await factory.QuerySingleAsync<(int C, decimal A)>(invSql, new { O = orgId }, ct);
            if (i.C > 0) parts.Add($"Overdue invoices: {i.C} totalling ₹{i.A:N0}");
        } catch { /* skip */ }
        try
        {
            var woSql = "SELECT COUNT(1) AS C FROM maintenance_tasks WHERE org_id=@O AND deleted_at IS NULL AND status IN ('scheduled','in_progress','overdue') AND due_date < (NOW() AT TIME ZONE 'UTC')::date";
            var w = await factory.QuerySingleAsync<int>(woSql, new { O = orgId }, ct);
            if (w > 0) parts.Add($"Overdue maintenance tasks: {w}");
        } catch { /* skip */ }
        try
        {
            var leaseSql = "SELECT COUNT(1) AS C FROM leases WHERE org_id=@O AND deleted_at IS NULL AND status IN ('active','expiring') AND end_date BETWEEN (NOW() AT TIME ZONE 'UTC')::date AND ((NOW() AT TIME ZONE 'UTC')::date + (90) * INTERVAL '1 day')";
            var l = await factory.QuerySingleAsync<int>(leaseSql, new { O = orgId }, ct);
            if (l > 0) parts.Add($"Leases expiring in 90 days: {l}");
        } catch { /* skip */ }
        try
        {
            var leadSql = "SELECT COUNT(1) AS C, COALESCE(SUM(estimated_value),0) AS V FROM leads WHERE org_id=@O AND deleted_at IS NULL AND stage NOT IN ('won','lost')";
            var le = await factory.QuerySingleAsync<(int C, decimal V)>(leadSql, new { O = orgId }, ct);
            if (le.C > 0) parts.Add($"Active leads: {le.C} worth ₹{le.V:N0}");
        } catch { /* skip */ }
        return parts.Count > 0 ? string.Join("\n", parts) : "No facility data loaded yet.";
    }

    private async Task<string?> TryFreeAskAsync(string question, string orgContext, CancellationToken ct)
    {
        try
        {
            var provider = Ai.AiProviderFactory.Create(options);
            if (provider is null) return null;
            var systemPrompt = options.SystemPrompt + "\n\nCurrent facility data:\n" + orgContext;
            return await provider.CompleteAsync(
                new Ai.AiCompletion(systemPrompt, question, options.Temperature), ct);
        }
        catch { return null; }
    }

    /// <summary>
    /// Optional provider call. One contract covers every provider; a null client
    /// or a failure falls back to the deterministic, grounded answer.
    /// </summary>
    private async Task<string?> TryPolishAsync(string question, string grounded, List<AiFact> facts,
        CancellationToken ct)
    {
        try
        {
            var provider = Ai.AiProviderFactory.Create(options);
            if (provider is null) return null;

            var context = string.Join("; ", facts.Select(f => $"{f.Label}: {f.Value}"));
            var request = new Ai.AiCompletion(
                options.SystemPrompt,
                $"Question: {question}\nFacts: {context}\nDraft: {grounded}",
                options.Temperature);
            return await provider.CompleteAsync(request, ct);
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
                   CONCAT('₹', to_char(COALESCE(SUM(balance_due), 0), 'FM999,999,999,990'), ' needs collecting.') AS Detail,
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
