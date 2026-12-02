using Facilio.Model.Entities;

namespace Facilio.Model.Dtos;

public sealed class QuotationDetail
{
    public Quotation Quotation { get; set; } = new();
    public IReadOnlyList<QuotationItem> Items { get; set; } = [];
    public string? CustomerName { get; set; }
    public string? SpaceCode { get; set; }
}

public sealed class InvoiceDetail
{
    public Invoice Invoice { get; set; } = new();
    public IReadOnlyList<InvoiceItem> Items { get; set; } = [];
    public string? CustomerName { get; set; }
    public string? BuildingName { get; set; }
}

public sealed class QuotationTotals
{
    public decimal Subtotal { get; set; }
    public decimal DiscountPct { get; set; }
    public decimal TaxPct { get; set; }
    public decimal TaxAmount { get; set; }
    public decimal Total { get; set; }
}
