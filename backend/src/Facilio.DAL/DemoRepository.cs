using Facilio.Model.Entities;

namespace Facilio.DAL;

public sealed class DemoRepository(DbConnectionFactory factory)
{
    public Task<IReadOnlyList<DemoAccount>> AccountsAsync(CancellationToken ct = default) =>
        factory.QueryAsync<DemoAccount>(
            "SELECT * FROM demo_accounts ORDER BY role, full_name", ct: ct);

    public Task<DemoAccount?> AccountAsync(string email, CancellationToken ct = default) =>
        factory.QuerySingleAsync<DemoAccount>(
            "SELECT * FROM demo_accounts WHERE email = @Email LIMIT 1", new { Email = email }, ct);

    public Task InsertRequestAsync(DemoRequest request, CancellationToken ct = default) =>
        factory.ExecuteAsync("""
            INSERT INTO demo_requests
              (id, org_id, first_name, last_name, email, phone, company, source, interest, note,
               status, created_at)
            VALUES
              (@Id, @OrgId, @FirstName, @LastName, @Email, @Phone, @Company, @Source, @Interest, @Note,
               @Status, @CreatedAt)
            """, request, ct);

    public Task<IReadOnlyList<DemoRequest>> RequestsAsync(Guid orgId, CancellationToken ct = default) =>
        factory.QueryAsync<DemoRequest>(
            "SELECT * FROM demo_requests WHERE org_id = @OrgId ORDER BY created_at DESC",
            new { OrgId = orgId }, ct);

    public Task<DemoRequest?> RequestAsync(Guid orgId, Guid id, CancellationToken ct = default) =>
        factory.QuerySingleAsync<DemoRequest>(
            "SELECT * FROM demo_requests WHERE org_id = @OrgId AND id = @Id LIMIT 1",
            new { OrgId = orgId, Id = id }, ct);

    public Task<DemoRequest?> RequestByCodeHashAsync(string hash, CancellationToken ct = default) =>
        factory.QuerySingleAsync<DemoRequest>(
            "SELECT * FROM demo_requests WHERE access_code_hash = @Hash LIMIT 1",
            new { Hash = hash }, ct);

    public Task<int> ScheduleAsync(Guid orgId, Guid id, string accountEmail, DateTime scheduledAt,
        string codeHash, DateTime expiresAt, CancellationToken ct = default) =>
        factory.ExecuteAsync("""
            UPDATE demo_requests
            SET status = 'scheduled', account_email = @AccountEmail, scheduled_at = @ScheduledAt,
                access_code_hash = @CodeHash, access_expires_at = @ExpiresAt, access_used_at = NULL
            WHERE org_id = @OrgId AND id = @Id
            """,
            new
            {
                OrgId = orgId, Id = id, AccountEmail = accountEmail, ScheduledAt = scheduledAt,
                CodeHash = codeHash, ExpiresAt = expiresAt
            }, ct);

    public Task<int> ReissueAsync(Guid orgId, Guid id, string codeHash, DateTime expiresAt,
        CancellationToken ct = default) =>
        factory.ExecuteAsync("""
            UPDATE demo_requests
            SET status = 'scheduled', access_code_hash = @CodeHash,
                access_expires_at = @ExpiresAt, access_used_at = NULL
            WHERE org_id = @OrgId AND id = @Id
            """,
            new { OrgId = orgId, Id = id, CodeHash = codeHash, ExpiresAt = expiresAt }, ct);

    public Task<int> SetRequestStatusAsync(Guid orgId, Guid id, string status,
        CancellationToken ct = default) =>
        factory.ExecuteAsync(
            "UPDATE demo_requests SET status = @Status WHERE org_id = @OrgId AND id = @Id",
            new { OrgId = orgId, Id = id, Status = status }, ct);

    public Task<int> ConsumeAccessAsync(Guid id, CancellationToken ct = default) =>
        factory.ExecuteAsync("""
            UPDATE demo_requests
            SET status = 'completed', access_used_at = (NOW() AT TIME ZONE 'UTC')
            WHERE id = @Id AND access_used_at IS NULL
              AND access_code_hash IS NOT NULL AND status = 'scheduled'
            """, new { Id = id }, ct);

    public Task InsertOrderAsync(DemoOrder order, CancellationToken ct = default) =>
        factory.ExecuteAsync("""
            INSERT INTO demo_orders
              (id, org_id, item_id, item_name, unit, seats, unit_price, total, contact_name, email,
               company, payment_provider, payment_ref, status, created_at)
            VALUES
              (@Id, @OrgId, @ItemId, @ItemName, @Unit, @Seats, @UnitPrice, @Total, @ContactName,
               @Email, @Company, @PaymentProvider, @PaymentRef, @Status, @CreatedAt)
            """, order, ct);

    public Task<IReadOnlyList<DemoOrder>> OrdersAsync(Guid orgId, CancellationToken ct = default) =>
        factory.QueryAsync<DemoOrder>(
            "SELECT * FROM demo_orders WHERE org_id = @OrgId ORDER BY created_at DESC",
            new { OrgId = orgId }, ct);

    public Task<DemoOrder?> OrderAsync(Guid orgId, Guid id, CancellationToken ct = default) =>
        factory.QuerySingleAsync<DemoOrder>(
            "SELECT * FROM demo_orders WHERE org_id = @OrgId AND id = @Id LIMIT 1",
            new { OrgId = orgId, Id = id }, ct);

    public Task<DemoOrder?> OrderByAnyIdAsync(Guid id, CancellationToken ct = default) =>
        factory.QuerySingleAsync<DemoOrder>(
            "SELECT * FROM demo_orders WHERE id = @Id LIMIT 1", new { Id = id }, ct);

    public Task SetRazorpayOrderAsync(Guid id, string razorpayOrderId, CancellationToken ct = default) =>
        factory.ExecuteAsync(
            "UPDATE demo_orders SET razorpay_order_id = @RazorpayOrderId WHERE id = @Id",
            new { Id = id, RazorpayOrderId = razorpayOrderId }, ct);

    public Task MarkPaidAsync(Guid id, string reference, CancellationToken ct = default) =>
        factory.ExecuteAsync("""
            UPDATE demo_orders
            SET status = 'paid', payment_ref = @Reference, paid_at = (NOW() AT TIME ZONE 'UTC')
            WHERE id = @Id
            """, new { Id = id, Reference = reference }, ct);

    public Task<int> SetOrderStatusAsync(Guid orgId, Guid id, string status,
        CancellationToken ct = default) =>
        factory.ExecuteAsync("""
            UPDATE demo_orders
            SET status = @Status,
                paid_at = CASE WHEN @Status = 'paid' THEN (NOW() AT TIME ZONE 'UTC') ELSE paid_at END
            WHERE org_id = @OrgId AND id = @Id
            """, new { OrgId = orgId, Id = id, Status = status }, ct);

    public Task<DemoPaymentSettings?> SettingsAsync(Guid orgId, CancellationToken ct = default) =>
        factory.QuerySingleAsync<DemoPaymentSettings>(
            "SELECT * FROM demo_payment_settings WHERE org_id = @OrgId LIMIT 1",
            new { OrgId = orgId }, ct);

    public Task SaveSettingsAsync(DemoPaymentSettings settings, CancellationToken ct = default) =>
        factory.ExecuteAsync("""
            INSERT INTO demo_payment_settings
              (org_id, provider, key_id, key_secret, payment_link, currency, demo_minutes,
               business_name, support_email, notes, prices, updated_at)
            VALUES
              (@OrgId, @Provider, @KeyId, @KeySecret, @PaymentLink, @Currency, @DemoMinutes,
               @BusinessName, @SupportEmail, @Notes, @Prices, @UpdatedAt)
            ON CONFLICT (org_id) DO UPDATE SET
              provider = EXCLUDED.provider, key_id = EXCLUDED.key_id, key_secret = EXCLUDED.key_secret,
              payment_link = EXCLUDED.payment_link, currency = EXCLUDED.currency,
              demo_minutes = EXCLUDED.demo_minutes, business_name = EXCLUDED.business_name,
              support_email = EXCLUDED.support_email, notes = EXCLUDED.notes,
              prices = EXCLUDED.prices, updated_at = EXCLUDED.updated_at
            """, settings, ct);
}
