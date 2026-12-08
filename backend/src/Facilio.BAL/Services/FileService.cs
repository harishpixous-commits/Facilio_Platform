using System.Security.Cryptography;
using System.Text;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Entities;

namespace Facilio.BAL.Services;

/// <summary>Settings for uploaded files (appsettings "Files").</summary>
public sealed class FileStorageOptions
{
    /// <summary>Folder for stored files; relative paths are under the app folder.</summary>
    public string Root { get; set; } = "App_Data/files";
    public long MaxBytes { get; set; } = 15 * 1024 * 1024;
    /// <summary>How long a signed download link stays valid.</summary>
    public int LinkMinutes { get; set; } = 30;
    /// <summary>Key for signing links. Empty: a key derived from the JWT secret is used.</summary>
    public string SigningKey { get; set; } = string.Empty;
}

public sealed record FileUpload(Guid Id, string Filename, string MimeType, long SizeBytes, string Url);

/// <summary>
/// Uploaded files (floor plans, asset documents, invoices, work order photos).
/// Stored on disk under {org}/{yyyy}/{MM}/{id}{ext}; metadata in "files".
/// The real type is checked from the first bytes, not trusted from the name;
/// SVG and HTML are refused because they can carry scripts.
/// </summary>
public sealed class FileService(CrudRepository<StoredFile> files, MySqlConnectionFactory factory, FileStorageOptions options)
{
    private static readonly Dictionary<string, string> Types = new(StringComparer.OrdinalIgnoreCase)
    {
        [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg", [".png"] = "image/png", [".webp"] = "image/webp",
        [".gif"] = "image/gif", [".pdf"] = "application/pdf",
        [".docx"] = "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        [".xlsx"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        [".csv"] = "text/csv", [".txt"] = "text/plain"
    };

    public static bool IsImage(string mime) => mime.StartsWith("image/", StringComparison.Ordinal);
    public static bool ShowsInline(string mime) => IsImage(mime) || mime == "application/pdf";

    private string RootPath => Path.IsPathRooted(options.Root) ? options.Root : Path.Combine(AppContext.BaseDirectory, options.Root);

    public async Task<ServiceResult<FileUpload>> SaveAsync(Guid orgId, Guid? userId, Stream content, string filename,
        long length, CancellationToken ct = default)
    {
        var name = Path.GetFileName(filename ?? string.Empty).Trim();
        if (name.Length == 0) return ServiceResult<FileUpload>.Fail("validation", "The file has no name.", 400);
        if (name.Length > 200) name = name[^200..];
        var ext = Path.GetExtension(name);
        if (!Types.TryGetValue(ext, out var mime))
            return ServiceResult<FileUpload>.Fail("file_type",
                "Upload a photo (JPG, PNG, WEBP, GIF), PDF, Word, Excel, CSV or text file.", 415);
        if (length <= 0) return ServiceResult<FileUpload>.Fail("validation", "The file is empty.", 400);
        if (length > options.MaxBytes)
            return ServiceResult<FileUpload>.Fail("too_large", $"Files can be up to {options.MaxBytes / (1024 * 1024)} MB.", 413);

        // Read once: check the signature and hash while copying to a temp file.
        var id = Guid.NewGuid();
        var now = DateTime.UtcNow;
        var key = $"{orgId:N}/{now:yyyy}/{now:MM}/{id:N}{ext.ToLowerInvariant()}";
        var path = Path.Combine(RootPath, key.Replace('/', Path.DirectorySeparatorChar));
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var temp = path + ".part";

        var head = new byte[16];
        long total = 0;
        string checksum;
        try
        {
            await using (var output = File.Create(temp))
            using (var sha = SHA256.Create())
            {
                var buffer = new byte[81920];
                int read;
                while ((read = await content.ReadAsync(buffer, ct)) > 0)
                {
                    if (total < head.Length) Array.Copy(buffer, 0, head, total, (int)Math.Min(read, head.Length - total));
                    total += read;
                    if (total > options.MaxBytes)
                        return ServiceResult<FileUpload>.Fail("too_large", $"Files can be up to {options.MaxBytes / (1024 * 1024)} MB.", 413);
                    sha.TransformBlock(buffer, 0, read, null, 0);
                    await output.WriteAsync(buffer.AsMemory(0, read), ct);
                }
                sha.TransformFinalBlock([], 0, 0);
                checksum = Convert.ToHexString(sha.Hash!).ToLowerInvariant();
            }

            if (!SignatureMatches(mime, head, total))
                return ServiceResult<FileUpload>.Fail("file_type", "The file content does not match its type.", 415);

            File.Move(temp, path, overwrite: false);
        }
        finally
        {
            if (File.Exists(temp)) File.Delete(temp);
        }

        await files.InsertAsync(new StoredFile
        {
            Id = id, OrgId = orgId, CreatedBy = userId, StorageKey = key, Filename = name, MimeType = mime,
            SizeBytes = total, Checksum = checksum, VirusScan = "pending"
        }, ct);
        return ServiceResult<FileUpload>.Success(new FileUpload(id, name, mime, total, SignedUrl(orgId, id)));
    }

    private static bool SignatureMatches(string mime, byte[] head, long length)
    {
        static bool Starts(byte[] h, params byte[] sig) => h.Length >= sig.Length && h.AsSpan(0, sig.Length).SequenceEqual(sig);
        return mime switch
        {
            "image/jpeg" => Starts(head, 0xFF, 0xD8, 0xFF),
            "image/png" => Starts(head, 0x89, 0x50, 0x4E, 0x47),
            "image/gif" => Starts(head, 0x47, 0x49, 0x46, 0x38),
            "image/webp" => Starts(head, 0x52, 0x49, 0x46, 0x46) && length > 12 && Encoding.ASCII.GetString(head, 8, 4) == "WEBP",
            "application/pdf" => Starts(head, 0x25, 0x50, 0x44, 0x46),
            "text/csv" or "text/plain" => !head.Take((int)Math.Min(length, head.Length)).Contains((byte)0),
            _ => Starts(head, 0x50, 0x4B, 0x03, 0x04) // docx, xlsx are zip files
        };
    }

    /// <summary>
    /// Stores a file the system built itself (an export), so the upload size cap
    /// and type sniffing do not apply. Same layout and metadata as an upload.
    /// </summary>
    public async Task<FileUpload> SaveGeneratedAsync(Guid orgId, Guid? userId, byte[] content, string filename,
        CancellationToken ct = default)
    {
        var name = Path.GetFileName(filename).Trim();
        var ext = Path.GetExtension(name);
        if (!Types.TryGetValue(ext, out var mime)) throw new ArgumentException($"Unsupported file type {ext}.", nameof(filename));

        var id = Guid.NewGuid();
        var now = DateTime.UtcNow;
        var key = $"{orgId:N}/{now:yyyy}/{now:MM}/{id:N}{ext.ToLowerInvariant()}";
        var path = Path.Combine(RootPath, key.Replace('/', Path.DirectorySeparatorChar));
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        await File.WriteAllBytesAsync(path, content, ct);

        await files.InsertAsync(new StoredFile
        {
            Id = id, OrgId = orgId, CreatedBy = userId, StorageKey = key, Filename = name, MimeType = mime,
            SizeBytes = content.LongLength, Checksum = Convert.ToHexString(SHA256.HashData(content)).ToLowerInvariant(),
            VirusScan = "clean"
        }, ct);
        return new FileUpload(id, name, mime, content.LongLength, SignedUrl(orgId, id));
    }

    /// <summary>Removes a stored file from disk and its row (links to it are set to NULL by the foreign keys).</summary>
    public async Task DeleteAsync(Guid orgId, Guid id, CancellationToken ct = default)
    {
        var record = await files.GetAsync(orgId, id, ct);
        if (record is null) return;
        var path = Path.GetFullPath(Path.Combine(RootPath, record.StorageKey.Replace('/', Path.DirectorySeparatorChar)));
        if (path.StartsWith(Path.GetFullPath(RootPath), StringComparison.Ordinal) && File.Exists(path)) File.Delete(path);
        await factory.ExecuteAsync("DELETE FROM files WHERE org_id = @OrgId AND id = @Id", new { OrgId = orgId, Id = id }, ct);
    }

    /// <summary>Opens a stored file for download; null when it does not exist.</summary>
    public async Task<(StoredFile File, Stream Content)?> OpenAsync(Guid orgId, Guid id, CancellationToken ct = default)
    {
        var record = await files.GetAsync(orgId, id, ct);
        if (record is null) return null;
        var path = Path.GetFullPath(Path.Combine(RootPath, record.StorageKey.Replace('/', Path.DirectorySeparatorChar)));
        if (!path.StartsWith(Path.GetFullPath(RootPath), StringComparison.Ordinal) || !File.Exists(path)) return null;
        return (record, File.OpenRead(path));
    }

    public Task<Guid?> OrgOfAsync(Guid id, CancellationToken ct = default) =>
        factory.QuerySingleAsync<Guid?>("SELECT org_id FROM files WHERE id = @Id", new { Id = id }, ct);

    // ---------------------------------------------------- signed links

    private byte[] Key => SHA256.HashData(Encoding.UTF8.GetBytes(
        string.IsNullOrEmpty(options.SigningKey) ? "facilio-files:" + SigningFallback : options.SigningKey));

    /// <summary>Set at startup from the JWT secret when no SigningKey is configured.</summary>
    public static string SigningFallback { get; set; } = string.Empty;

    /// <summary>A link that works without the sign-in header (for img src), valid for LinkMinutes.</summary>
    public string SignedUrl(Guid orgId, Guid id)
    {
        var expires = DateTimeOffset.UtcNow.AddMinutes(options.LinkMinutes).ToUnixTimeSeconds();
        return $"/api/v1/files/{id}/content?exp={expires}&sig={Sign(orgId, id, expires)}";
    }

    public string Sign(Guid orgId, Guid id, long expires)
    {
        using var hmac = new HMACSHA256(Key);
        return Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes($"{orgId:N}|{id:N}|{expires}"))).ToLowerInvariant();
    }

    public bool Verify(Guid orgId, Guid id, long expires, string? signature)
    {
        if (string.IsNullOrEmpty(signature) || expires < DateTimeOffset.UtcNow.ToUnixTimeSeconds()) return false;
        var expected = Encoding.ASCII.GetBytes(Sign(orgId, id, expires));
        var given = Encoding.ASCII.GetBytes(signature.ToLowerInvariant());
        return CryptographicOperations.FixedTimeEquals(expected, given);
    }
}
