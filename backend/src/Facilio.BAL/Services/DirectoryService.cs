using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Entities;

namespace Facilio.BAL.Services;

/// <summary>
/// Straight CRUD for the master-data directories (buildings, spaces,
/// companies, vendors, assets, leases) plus read lists for the documents whose
/// business rules live in their own services (quotations, invoices, payments).
/// </summary>
public sealed class DirectoryService(
    CrudRepository<Building> buildings,
    CrudRepository<Space> spaces,
    CrudRepository<Customer> companies,
    CrudRepository<Vendor> vendors,
    CrudRepository<Asset> assets,
    CrudRepository<Lease> leases,
    CrudRepository<Quotation> quotations,
    CrudRepository<Invoice> invoices,
    CrudRepository<Payment> payments,
    AuditService audit)
{
    // ── Buildings ──────────────────────────────────────────────────────
    public Task<PagedResult<Building>> ListBuildingsAsync(Guid orgId, ListQuery query,
        CancellationToken ct = default) => buildings.ListAsync(orgId, query, ct: ct);

    public Task<Building?> GetBuildingAsync(Guid orgId, Guid id, CancellationToken ct = default) =>
        buildings.GetAsync(orgId, id, ct);

    public async Task<ServiceResult<Building>> CreateBuildingAsync(Guid orgId, Guid userId, Building input,
        CancellationToken ct = default)
    {
        input.Id = Guid.NewGuid();
        input.OrgId = orgId;
        input.CreatedBy = userId;
        var saved = await buildings.InsertAsync(input, ct);
        await audit.WriteAsync(orgId, userId, "buildings", "created", "buildings", saved.Id,
            "Added a building", ct: ct);
        return ServiceResult<Building>.Success(saved);
    }

    public async Task<ServiceResult<Building>> UpdateBuildingAsync(Guid orgId, Guid userId, Guid id,
        Building input, CancellationToken ct = default)
    {
        if (await buildings.GetAsync(orgId, id, ct) is null)
            return ServiceResult<Building>.Fail("not_found", "Building not found.", 404);

        input.Id = id;
        input.OrgId = orgId;
        var saved = await buildings.UpdateAsync(input, ct);
        await audit.WriteAsync(orgId, userId, "buildings", "updated", "buildings", id,
            "Edited a building", ct: ct);
        return ServiceResult<Building>.Success(saved!);
    }

    // ── Spaces ────────────────────────────────────────────────────────
    public Task<PagedResult<Space>> ListSpacesAsync(Guid orgId, ListQuery query,
        CancellationToken ct = default) => spaces.ListAsync(orgId, query, ct: ct);

    public Task<Space?> GetSpaceAsync(Guid orgId, Guid id, CancellationToken ct = default) =>
        spaces.GetAsync(orgId, id, ct);

    public async Task<ServiceResult<Space>> CreateSpaceAsync(Guid orgId, Guid userId, Space input,
        CancellationToken ct = default)
    {
        input.Id = Guid.NewGuid();
        input.OrgId = orgId;
        input.CreatedBy = userId;
        var saved = await spaces.InsertAsync(input, ct);
        await audit.WriteAsync(orgId, userId, "spaces", "created", "spaces", saved.Id,
            "Added a space", ct: ct);
        return ServiceResult<Space>.Success(saved);
    }

    public async Task<ServiceResult<Space>> UpdateSpaceAsync(Guid orgId, Guid userId, Guid id, Space input,
        CancellationToken ct = default)
    {
        if (await spaces.GetAsync(orgId, id, ct) is null)
            return ServiceResult<Space>.Fail("not_found", "Space not found.", 404);

        input.Id = id;
        input.OrgId = orgId;
        var saved = await spaces.UpdateAsync(input, ct);
        await audit.WriteAsync(orgId, userId, "spaces", "updated", "spaces", id,
            "Edited a space", ct: ct);
        return ServiceResult<Space>.Success(saved!);
    }

    // ── Companies (customers) ────────────────────────────────────────
    public Task<PagedResult<Customer>> ListCompaniesAsync(Guid orgId, ListQuery query,
        CancellationToken ct = default) => companies.ListAsync(orgId, query, ct: ct);

    public Task<Customer?> GetCompanyAsync(Guid orgId, Guid id, CancellationToken ct = default) =>
        companies.GetAsync(orgId, id, ct);

    public async Task<ServiceResult<Customer>> CreateCompanyAsync(Guid orgId, Guid userId, Customer input,
        CancellationToken ct = default)
    {
        input.Id = Guid.NewGuid();
        input.OrgId = orgId;
        input.CreatedBy = userId;
        var saved = await companies.InsertAsync(input, ct);
        await audit.WriteAsync(orgId, userId, "companies", "created", "customers", saved.Id,
            "Added a company", ct: ct);
        return ServiceResult<Customer>.Success(saved);
    }

    public async Task<ServiceResult<Customer>> UpdateCompanyAsync(Guid orgId, Guid userId, Guid id,
        Customer input, CancellationToken ct = default)
    {
        if (await companies.GetAsync(orgId, id, ct) is null)
            return ServiceResult<Customer>.Fail("not_found", "Company not found.", 404);

        input.Id = id;
        input.OrgId = orgId;
        var saved = await companies.UpdateAsync(input, ct);
        await audit.WriteAsync(orgId, userId, "companies", "updated", "customers", id,
            "Edited a company", ct: ct);
        return ServiceResult<Customer>.Success(saved!);
    }

    // ── Vendors ──────────────────────────────────────────────────────
    public Task<PagedResult<Vendor>> ListVendorsAsync(Guid orgId, ListQuery query,
        CancellationToken ct = default) => vendors.ListAsync(orgId, query, ct: ct);

    public async Task<ServiceResult<Vendor>> CreateVendorAsync(Guid orgId, Guid userId, Vendor input,
        CancellationToken ct = default)
    {
        input.Id = Guid.NewGuid();
        input.OrgId = orgId;
        input.CreatedBy = userId;
        var saved = await vendors.InsertAsync(input, ct);
        await audit.WriteAsync(orgId, userId, "vendors", "created", "vendors", saved.Id,
            "Added a vendor", ct: ct);
        return ServiceResult<Vendor>.Success(saved);
    }

    public async Task<ServiceResult<Vendor>> UpdateVendorAsync(Guid orgId, Guid userId, Guid id, Vendor input,
        CancellationToken ct = default)
    {
        if (await vendors.GetAsync(orgId, id, ct) is null)
            return ServiceResult<Vendor>.Fail("not_found", "Vendor not found.", 404);

        input.Id = id;
        input.OrgId = orgId;
        var saved = await vendors.UpdateAsync(input, ct);
        await audit.WriteAsync(orgId, userId, "vendors", "updated", "vendors", id,
            "Edited a vendor", ct: ct);
        return ServiceResult<Vendor>.Success(saved!);
    }

    public Task<Vendor?> GetVendorAsync(Guid orgId, Guid id, CancellationToken ct = default) =>
        vendors.GetAsync(orgId, id, ct);

    public async Task<ServiceResult<bool>> DeleteVendorAsync(Guid orgId, Guid userId, Guid id,
        CancellationToken ct = default)
    {
        if (await vendors.GetAsync(orgId, id, ct) is null)
            return ServiceResult<bool>.Fail("not_found", "Vendor not found.", 404);

        var ok = await vendors.SoftDeleteAsync(orgId, id, ct);
        if (ok) await audit.WriteAsync(orgId, userId, "vendors", "deleted", "vendors", id,
            "Deleted a vendor", ct: ct);
        return ok ? ServiceResult<bool>.Success(true) : ServiceResult<bool>.Fail("not_found", "Vendor not found.", 404);
    }

    // ── Assets ───────────────────────────────────────────────────────
    public Task<PagedResult<Asset>> ListAssetsAsync(Guid orgId, ListQuery query,
        CancellationToken ct = default) => assets.ListAsync(orgId, query, ct: ct);

    public Task<Asset?> GetAssetAsync(Guid orgId, Guid id, CancellationToken ct = default) =>
        assets.GetAsync(orgId, id, ct);

    public async Task<ServiceResult<Asset>> CreateAssetAsync(Guid orgId, Guid userId, Asset input,
        CancellationToken ct = default)
    {
        input.Id = Guid.NewGuid();
        input.OrgId = orgId;
        input.CreatedBy = userId;
        var saved = await assets.InsertAsync(input, ct);
        await audit.WriteAsync(orgId, userId, "assets", "created", "assets", saved.Id,
            "Added an asset", ct: ct);
        return ServiceResult<Asset>.Success(saved);
    }

    public async Task<ServiceResult<Asset>> UpdateAssetAsync(Guid orgId, Guid userId, Guid id, Asset input,
        CancellationToken ct = default)
    {
        if (await assets.GetAsync(orgId, id, ct) is null)
            return ServiceResult<Asset>.Fail("not_found", "Asset not found.", 404);

        input.Id = id;
        input.OrgId = orgId;
        var saved = await assets.UpdateAsync(input, ct);
        await audit.WriteAsync(orgId, userId, "assets", "updated", "assets", id,
            "Edited an asset", ct: ct);
        return ServiceResult<Asset>.Success(saved!);
    }

    // ── Leases ──────────────────────────────────────────────────────
    public Task<PagedResult<Lease>> ListLeasesAsync(Guid orgId, ListQuery query,
        CancellationToken ct = default) => leases.ListAsync(orgId, query, ct: ct);

    public Task<Lease?> GetLeaseAsync(Guid orgId, Guid id, CancellationToken ct = default) =>
        leases.GetAsync(orgId, id, ct);

    public async Task<ServiceResult<Lease>> CreateLeaseAsync(Guid orgId, Guid userId, Lease input,
        CancellationToken ct = default)
    {
        input.Id = Guid.NewGuid();
        input.OrgId = orgId;
        input.CreatedBy = userId;
        var saved = await leases.InsertAsync(input, ct);
        await audit.WriteAsync(orgId, userId, "leases", "created", "leases", saved.Id,
            "Added a lease", ct: ct);
        return ServiceResult<Lease>.Success(saved);
    }

    // ── Document lists (rules live in the owning service) ────────────
    public Task<PagedResult<Quotation>> ListQuotationsAsync(Guid orgId, ListQuery query,
        CancellationToken ct = default) => quotations.ListAsync(orgId, query, ct: ct);

    public Task<PagedResult<Invoice>> ListInvoicesAsync(Guid orgId, ListQuery query,
        CancellationToken ct = default) => invoices.ListAsync(orgId, query, ct: ct);

    public Task<PagedResult<Payment>> ListPaymentsAsync(Guid orgId, ListQuery query,
        CancellationToken ct = default) => payments.ListAsync(orgId, query, ct: ct);
}
