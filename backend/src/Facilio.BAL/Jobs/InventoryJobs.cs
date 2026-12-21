using Facilio.BAL.Services;
using Facilio.DAL;

namespace Facilio.BAL.Jobs;

/// <summary>
/// Daily 04:00: items whose free stock plus what is already on order has fallen
/// to the reorder level go onto one draft purchase request per organisation
/// (source "reorder"), unless they are already on an open request. The people
/// who can raise purchases are told; nothing is bought without a person
/// submitting and approving the request.
/// </summary>
public sealed class ReorderJob(DbConnectionFactory factory, NumberingService numbering, NotificationService notifications) : IBackgroundJob
{
    public string Key => "inventory.reorder";

    private sealed class LowItem
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Sku { get; set; } = string.Empty;
        public string Unit { get; set; } = "pcs";
        public decimal UnitCost { get; set; }
        public decimal ReorderLevel { get; set; }
        public decimal ReorderQty { get; set; }
        public decimal Available { get; set; }
        public decimal OnOrder { get; set; }
        public Guid? StoreId { get; set; }
    }

    public async Task<JobResult> RunAsync(CancellationToken ct)
    {
        var requests = 0;
        var lines = 0;
        foreach (var org in await OrgList.AllAsync(factory, ct))
        {
            var low = await factory.QueryAsync<LowItem>("""
                SELECT i.id, i.name, i.sku, i.unit, i.unit_cost, i.reorder_level, i.reorder_qty,
                       COALESCE(s.available, 0) AS available, COALESCE(o.on_order, 0) AS on_order,
                       (SELECT x.store_id FROM item_stock x JOIN stores st ON st.id = x.store_id AND st.active = 1
                         WHERE x.item_id = i.id ORDER BY x.on_hand DESC LIMIT 1) AS store_id
                FROM inventory_items i
                LEFT JOIN (SELECT item_id, SUM(on_hand - reserved) AS available FROM item_stock GROUP BY item_id) s ON s.item_id = i.id
                LEFT JOIN (SELECT l.item_id, SUM(l.quantity - l.received_qty) AS on_order FROM purchase_order_lines l
                           JOIN purchase_orders po ON po.id = l.po_id
                           WHERE po.status IN ('draft','sent','partially_received') AND l.item_id IS NOT NULL GROUP BY l.item_id) o ON o.item_id = i.id
                WHERE i.org_id = @OrgId AND i.deleted_at IS NULL AND i.active = 1 AND i.reorder_level > 0
                  AND COALESCE(s.available, 0) + COALESCE(o.on_order, 0) <= i.reorder_level
                  AND NOT EXISTS (SELECT 1 FROM purchase_request_lines rl JOIN purchase_requests r ON r.id = rl.pr_id
                                  WHERE rl.item_id = i.id AND r.status IN ('draft','submitted','approved'))
                ORDER BY i.name
                LIMIT 200
                """, new { OrgId = org.Id }, ct);
            if (low.Count == 0) continue;

            var storeId = low.Select(l => l.StoreId).FirstOrDefault(s => s is not null)
                ?? await factory.ScalarAsync<Guid?>("SELECT id FROM stores WHERE org_id = @OrgId AND active = 1 ORDER BY name LIMIT 1", new { OrgId = org.Id }, ct);
            var prId = Guid.NewGuid();
            var prNo = await numbering.NextAsync(org.Id, "purchase_requests", "pr_no", "PR", 5, false, ct);
            var planned = low.Select(item => new
            {
                Item = item,
                // Order the agreed reorder quantity, or enough to get back to twice the reorder level.
                Quantity = item.ReorderQty > 0 ? item.ReorderQty : Math.Max(1, item.ReorderLevel * 2 - item.Available - item.OnOrder)
            }).ToList();

            await using (var db = await factory.OpenAsync(ct))
            await using (var tx = await db.BeginTransactionAsync(ct))
            {
                await Dapper.SqlMapper.ExecuteAsync(db, """
                    INSERT INTO purchase_requests (id, org_id, pr_no, store_id, status, source, reason, total_estimate)
                    VALUES (@Id, @OrgId, @No, @StoreId, 'draft', 'reorder', @Reason, @Total)
                    """, new
                {
                    Id = prId, OrgId = org.Id, No = prNo, StoreId = storeId,
                    Reason = $"Reorder check: {planned.Count} item(s) at or below their reorder level.",
                    Total = planned.Sum(p => p.Quantity * p.Item.UnitCost)
                }, tx);
                var order = 0;
                foreach (var p in planned)
                    await Dapper.SqlMapper.ExecuteAsync(db, """
                        INSERT INTO purchase_request_lines (id, org_id, pr_id, item_id, description, quantity, unit, est_unit_cost, sort_order)
                        VALUES (gen_random_uuid()::text, @OrgId, @PrId, @ItemId, @Description, @Quantity, @Unit, @Cost, @Order)
                        """, new
                    {
                        OrgId = org.Id, PrId = prId, ItemId = p.Item.Id, Description = $"{p.Item.Name} ({p.Item.Sku})",
                        p.Quantity, p.Item.Unit, Cost = p.Item.UnitCost, Order = ++order
                    }, tx);
                await tx.CommitAsync(ct);
            }

            var buyers = await factory.QueryAsync<Guid>("""
                SELECT DISTINCT u.id FROM users u
                JOIN user_building_roles ubr ON ubr.user_id = u.id
                JOIN role_permissions rp ON rp.role_id = ubr.role_id
                JOIN permissions p ON p.id = rp.permission_id
                WHERE u.org_id = @OrgId AND u.status = 'active' AND u.deleted_at IS NULL AND p.perm_key = 'inventory.create'
                """, new { OrgId = org.Id }, ct);
            foreach (var person in buyers)
                await notifications.NotifyAsync(org.Id, person, "operations", $"{planned.Count} item(s) need reordering",
                    $"Draft purchase request {prNo} lists them. Check the quantities and submit it.", "purchase_requests", prId, ct);
            requests++;
            lines += planned.Count;
        }
        return new JobResult(lines, requests == 0
            ? "Nothing is at or below its reorder level (or it is already on a request)."
            : $"{requests} draft purchase request(s) with {lines} item(s).");
    }
}
