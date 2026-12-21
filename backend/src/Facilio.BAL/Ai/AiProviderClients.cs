using System.Text;
using System.Text.Json;
using Facilio.BAL.Services;

namespace Facilio.BAL.Ai;

public sealed record AiCompletion(string SystemPrompt, string UserPrompt, double Temperature);

public sealed record ChatMessage(string Role, string Content);
public sealed record AiChatRequest(string SystemPrompt, List<ChatMessage> Messages, double Temperature);

public interface IAiProvider
{
    string Name { get; }
    Task<string?> CompleteAsync(AiCompletion request, CancellationToken ct);
    Task<string?> ChatAsync(AiChatRequest request, CancellationToken ct) => CompleteAsync(
        new AiCompletion(request.SystemPrompt, request.Messages.LastOrDefault()?.Content ?? "", request.Temperature), ct);
}

/// <summary>OpenAI-shaped chat completions: OpenAI, Azure, OpenRouter, Ollama, gateways.</summary>
public sealed class ChatCompletionsProvider(string name, string baseUrl, string model, string apiKey,
    bool useApiVersion) : IAiProvider
{
    public string Name => name;

    public async Task<string?> CompleteAsync(AiCompletion request, CancellationToken ct)
    {
        using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(20) };
        if (!string.IsNullOrWhiteSpace(apiKey))
            client.DefaultRequestHeaders.Add("api-key", apiKey);

        var url = useApiVersion
            ? $"{baseUrl.TrimEnd('/')}/openai/deployments/{model}/chat/completions?api-version=2024-08-01-preview"
            : $"{baseUrl.TrimEnd('/')}/chat/completions";

        if (!useApiVersion && !string.IsNullOrWhiteSpace(apiKey))
            client.DefaultRequestHeaders.Authorization =
                new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", apiKey);

        var payload = JsonSerializer.Serialize(new
        {
            model,
            temperature = request.Temperature,
            messages = new object[]
            {
                new { role = "system", content = request.SystemPrompt },
                new { role = "user", content = request.UserPrompt }
            }
        });

        using var content = new StringContent(payload, Encoding.UTF8, "application/json");
        using var response = await client.PostAsync(url, content, ct);
        if (!response.IsSuccessStatusCode) return null;

        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(ct));
        return document.RootElement.GetProperty("choices")[0].GetProperty("message")
            .GetProperty("content").GetString();
    }
}

/// <summary>Anthropic Messages API.</summary>
public sealed class AnthropicProvider(string baseUrl, string model, string apiKey) : IAiProvider
{
    public string Name => "anthropic";

    public async Task<string?> CompleteAsync(AiCompletion request, CancellationToken ct)
    {
        return await ChatAsync(new AiChatRequest(request.SystemPrompt,
            [new ChatMessage("user", request.UserPrompt)], request.Temperature), ct);
    }

    public async Task<string?> ChatAsync(AiChatRequest request, CancellationToken ct)
    {
        using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(30) };
        client.DefaultRequestHeaders.Add("x-api-key", apiKey);
        client.DefaultRequestHeaders.Add("anthropic-version", "2023-06-01");

        var messages = request.Messages.Select(m => new { role = m.Role, content = m.Content }).ToArray();

        var payload = JsonSerializer.Serialize(new
        {
            model,
            max_tokens = 1024,
            temperature = request.Temperature,
            system = request.SystemPrompt,
            messages
        });

        using var content = new StringContent(payload, Encoding.UTF8, "application/json");
        using var response = await client.PostAsync($"{baseUrl.TrimEnd('/')}/v1/messages", content, ct);
        if (!response.IsSuccessStatusCode) return null;

        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(ct));
        return document.RootElement.GetProperty("content")[0].GetProperty("text").GetString();
    }
}

/// <summary>Google Gemini generateContent API.</summary>
public sealed class GeminiProvider(string baseUrl, string model, string apiKey) : IAiProvider
{
    public string Name => "gemini";

    public async Task<string?> CompleteAsync(AiCompletion request, CancellationToken ct)
    {
        using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(20) };

        var payload = JsonSerializer.Serialize(new
        {
            systemInstruction = new { parts = new[] { new { text = request.SystemPrompt } } },
            contents = new object[]
            {
                new { role = "user", parts = new[] { new { text = request.UserPrompt } } }
            },
            generationConfig = new { temperature = request.Temperature }
        });

        using var content = new StringContent(payload, Encoding.UTF8, "application/json");
        var url = $"{baseUrl.TrimEnd('/')}/v1beta/models/{model}:generateContent?key={apiKey}";
        using var response = await client.PostAsync(url, content, ct);
        if (!response.IsSuccessStatusCode) return null;

        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(ct));
        return document.RootElement.GetProperty("candidates")[0].GetProperty("content")
            .GetProperty("parts")[0].GetProperty("text").GetString();
    }
}

/// <summary>
/// Builds the client for the configured provider. Every provider shares one
/// contract, so swapping providers never changes a call site.
/// </summary>
public static class AiProviderFactory
{
    /// <summary>Providers this build can call directly, by configuration value.</summary>
    public static readonly string[] Supported =
    [
        "openai", "azure", "anthropic", "gemini", "openrouter", "freebuff", "ollama", "custom"
    ];

    public static IAiProvider? Create(AiOptions options)
    {
        if (!options.Enabled || string.IsNullOrWhiteSpace(options.ApiKey))
        {
            if (!string.Equals(options.Provider, "ollama", StringComparison.OrdinalIgnoreCase) ||
                string.IsNullOrWhiteSpace(options.BaseUrl)) return null;
        }

        var provider = (options.Provider ?? "openai").Trim().ToLowerInvariant();
        var baseUrl = string.IsNullOrWhiteSpace(options.BaseUrl)
            ? provider switch
            {
                "anthropic" => "https://api.anthropic.com",
                "gemini" => "https://generativelanguage.googleapis.com",
                "openrouter" => "https://openrouter.ai/api/v1",
                "ollama" => "http://127.0.0.1:11434/v1",
                "freebuff" => "https://freebuff.com/api/v1/paid",
                _ => "https://api.openai.com/v1"
            }
            : options.BaseUrl;

        return provider switch
        {
            "anthropic" => new AnthropicProvider(baseUrl, options.Model, options.ApiKey ?? ""),
            "gemini" => new GeminiProvider(baseUrl, options.Model, options.ApiKey ?? ""),
            "azure" => new ChatCompletionsProvider("azure", baseUrl, options.Model, options.ApiKey ?? "",
                useApiVersion: true),
            "ollama" => new ChatCompletionsProvider("ollama", baseUrl, options.Model, "", false),
            _ => new ChatCompletionsProvider(provider, baseUrl, options.Model, options.ApiKey ?? "", false)
        };
    }
}
