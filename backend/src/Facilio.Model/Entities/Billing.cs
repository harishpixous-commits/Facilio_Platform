using Facilio.Model.Common;

namespace Facilio.Model.Entities;

[Table("billing_settings", EntityTraits.OrgScoped | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class BillingSetting : Entity
{
    public Guid BuildingId { get; set; }
    public string BillingCycle { get; set; } = "monthly";
    public string InvoicePrefix { get; set; } = "INV";
    public int NextInvoiceNo { get; set; } = 1;
    public int PaymentDueDays { get; set; } = 10;
    public decimal LateFeePct { get; set; }
    public decimal GstPct { get; set; } = 18;
    public bool AutoReminders { get; set; } = true;
    public int RemindBeforeDays { get; set; } = 3;
    /// <summary>JSON array of accepted payment methods.</summary>
    public string? AcceptedMethods { get; set; }
}

[Table("invoices", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy | EntityTraits.Numbered)]
public sealed class Invoice : Entity
{
    public string InvoiceNo { get; set; } = string.Empty;
    public Guid CustomerId { get; set; }
    public Guid BuildingId { get; set; }
    public Guid? LeaseId { get; set; }
    public string Status { get; set; } = "draft";
    public DateTime BillDate { get; set; }
    public DateTime DueDate { get; set; }
    public DateTime? PeriodStart { get; set; }
    public DateTime? PeriodEnd { get; set; }
    public decimal Subtotal { get; set; }
    public decimal DiscountPct { get; set; }
    public decimal TaxAmount { get; set; }
    public decimal PreviousDue { get; set; }
    public decimal GrandTotal { get; set; }
    public decimal AmountPaid { get; set; }
    public decimal BalanceDue { get; set; }
    public string? NotesInternal { get; set; }
    public Guid? PdfFileId { get; set; }
    public Guid? ApprovedBy { get; set; }
}

[Table("invoice_items", EntityTraits.OrgScoped | EntityTraits.Audit)]
public sealed class InvoiceItem : Entity
{
    public Guid InvoiceId { get; set; }
    public string ChargeType { get; set; } = "rent";
    public string Description { get; set; } = string.Empty;
    public decimal Quantity { get; set; }
    public decimal Rate { get; set; }
    public string Frequency { get; set; } = "monthly";
    public decimal Amount { get; set; }
    public Guid? SpaceId { get; set; }
    public int SortOrder { get; set; }
}

[Table("payments", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy | EntityTraits.Numbered)]
public sealed class Payment : Entity
{
    public string PaymentNo { get; set; } = string.Empty;
    public Guid? InvoiceId { get; set; }
    public Guid CustomerId { get; set; }
    public string PaymentFor { get; set; } = "monthly_rent";
    public string Method { get; set; } = "bank_transfer";
    public decimal Amount { get; set; }
    public string Status { get; set; } = "pending";
    public DateTime? PaidOn { get; set; }
    public string? TransactionRef { get; set; }
    public string? GatewayRef { get; set; }
    public string? NotesInternal { get; set; }
    public Guid? RecordedBy { get; set; }
}

[Table("receipts", EntityTraits.OrgScoped | EntityTraits.Audit | EntityTraits.CreatedBy | EntityTraits.Numbered)]
public sealed class Receipt : Entity
{
    public Guid PaymentId { get; set; }
    public string ReceiptNo { get; set; } = string.Empty;
    public Guid? PdfFileId { get; set; }
}

[Table("payment_reminders", EntityTraits.OrgScoped | EntityTraits.Audit)]
public sealed class PaymentReminder : Entity
{
    public Guid InvoiceId { get; set; }
    public string Channel { get; set; } = "email";
    public short NoticeNo { get; set; } = 1;
    public Guid? AssignedTo { get; set; }
    public DateTime? SentAt { get; set; }
    public string Status { get; set; } = "pending";
}

[Table("refunds", EntityTraits.OrgScoped | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class Refund : Entity
{
    public Guid PaymentId { get; set; }
    public decimal Amount { get; set; }
    public string Reason { get; set; } = string.Empty;
    public Guid? ApprovalRequestId { get; set; }
    public string Status { get; set; } = "pending";
}
