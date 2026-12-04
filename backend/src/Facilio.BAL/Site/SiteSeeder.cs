using System.Text.Json;
using Facilio.DAL;
using Facilio.Model.Dtos;
using Microsoft.Extensions.Logging;

namespace Facilio.BAL.Site;

/// <summary>
/// Copies backend/database/site into MySQL after migrations. New seed pages are
/// added; seed pages that changed replace the stored copy only while nobody has
/// edited it in the console (updated_by is null), unless Site:ReseedFromFiles.
/// </summary>
public sealed class SiteSeeder(
    MySqlConnectionFactory factory,
    SiteRepository repo,
    SiteSeedStore seeds,
    SiteOptions options,
    ILogger<SiteSeeder> logger)
{
    public async Task SeedAsync(CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(factory.Options.ConnectionString)) return;
        if (!seeds.Exists)
        {
            logger.LogWarning("Site seed folder {Root} not found; the website tables were not seeded.", seeds.Root);
            return;
        }

        var stored = (await repo.PageIndexAsync(ct)).ToDictionary(p => p.Path, StringComparer.Ordinal);
        int added = 0, refreshed = 0, kept = 0;

        foreach (var (path, seed) in seeds.Pages)
        {
            if (!stored.TryGetValue(path, out var existing))
            {
                var record = SiteContentService.FromDocument(seed.Value, Guid.NewGuid(), "published", seed.Hash);
                await repo.InsertPageAsync(record, ct);
                added++;
                continue;
            }

            var untouched = existing.UpdatedBy is null;
            if (existing.SeedHash == seed.Hash && !options.ReseedFromFiles) continue;
            if (!untouched && !options.ReseedFromFiles)
            {
                kept++;
                continue;
            }

            var refreshedRecord = SiteContentService.FromDocument(seed.Value, existing.Id,
                options.ReseedFromFiles ? "published" : existing.Status, seed.Hash);
            refreshedRecord.UpdatedBy = null;
            await repo.UpdatePageAsync(refreshedRecord, existing.Version, ct);
            refreshed++;
        }

        await SeedSettingAsync(SiteSeedStore.SettingsKey, seeds.Settings, ct);
        await SeedSettingAsync(SiteSeedStore.NavigationKey, seeds.Navigation, ct);
        await SeedSettingAsync(SiteSeedStore.MediaKey, seeds.Media, ct);

        if (added + refreshed + kept > 0)
            logger.LogInformation(
                "Website seed: {Added} page(s) added, {Refreshed} refreshed, {Kept} kept because they were edited in the console.",
                added, refreshed, kept);
    }

    private async Task SeedSettingAsync<T>(string key, SiteSeed<T>? seed, CancellationToken ct)
    {
        if (seed is null) return;
        var existing = await repo.SettingAsync(key, ct);
        if (existing is not null)
        {
            if (existing.SeedHash == seed.Hash && !options.ReseedFromFiles) return;
            if (existing.UpdatedBy is not null && !options.ReseedFromFiles) return;
        }

        await repo.UpsertSettingAsync(key, JsonSerializer.Serialize(seed.Value, SiteJson.Options), seed.Hash, null, ct);
    }
}
