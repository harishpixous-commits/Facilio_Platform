using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.Model.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facilio.API.Controllers;

/// <summary>Uploads and downloads (floor plans, documents, invoices, photos).</summary>
[ApiController]
[Route("api/v1/files")]
public sealed class FilesController(FileService files, FileStorageOptions options) : ControllerBase
{
    /// <summary>Upload one file (multipart field "file"). Any signed-in user may upload; records decide who sees it.</summary>
    [Authorize]
    [HttpPost]
    [RequestSizeLimit(64 * 1024 * 1024)]
    public async Task<IActionResult> Upload(IFormFile? file, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId))
            return ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
        if (file is null) return BadRequest(new ApiError { Code = "validation", Message = "Choose a file to upload." });
        if (file.Length > options.MaxBytes)
            return StatusCode(413, new ApiError { Code = "too_large", Message = $"Files can be up to {options.MaxBytes / (1024 * 1024)} MB." });
        await using var stream = file.OpenReadStream();
        return ApiResult.From(await files.SaveAsync(orgId, userId, stream, file.FileName, file.Length, ct), 201);
    }

    /// <summary>A fresh signed link for a file of the caller's organisation.</summary>
    [Authorize]
    [HttpGet("{id:guid}/url")]
    public async Task<IActionResult> Url(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId))
            return ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
        if (await files.OrgOfAsync(id, ct) != orgId) return NotFound();
        return Ok(new { Url = files.SignedUrl(orgId, id) });
    }

    /// <summary>Download through a signed link (no sign-in header needed, so it works in img src).</summary>
    [AllowAnonymous]
    [HttpGet("{id:guid}/content")]
    public async Task<IActionResult> Content(Guid id, [FromQuery] long exp, [FromQuery] string? sig, [FromQuery] bool download,
        CancellationToken ct)
    {
        var orgId = await files.OrgOfAsync(id, ct);
        if (orgId is null || !files.Verify(orgId.Value, id, exp, sig)) return NotFound();
        var opened = await files.OpenAsync(orgId.Value, id, ct);
        if (opened is null) return NotFound();
        var (record, stream) = opened.Value;
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        Response.Headers["Content-Security-Policy"] = "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox";
        Response.Headers.CacheControl = "private, max-age=600";
        var inline = !download && FileService.ShowsInline(record.MimeType);
        return File(stream, record.MimeType, inline ? null : record.Filename, enableRangeProcessing: true);
    }
}
