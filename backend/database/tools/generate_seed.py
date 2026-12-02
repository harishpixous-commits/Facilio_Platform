#!/usr/bin/env python3
"""Generates the Facilio seed migrations (V008 lookups/permissions, V009 demo data).

Source of truth: FAC-ADM-05 section 4 permission matrix and FAC-DB-04 section 8.
Run from backend/database:  python tools/generate_seed.py
"""
import os
import uuid

ORG = "11111111-1111-4111-8111-111111111111"
OWNER = "22222222-2222-4222-8222-222222222222"
ADMIN = "22222222-2222-4222-8222-222222222223"
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MIGRATIONS = os.path.join(HERE, "migrations")

# module -> display label
MODULES = [
    ("dashboard", "Dashboard"),
    ("leads", "Business Hub"),
    ("lead_import", "Lead upload and import"),
    ("buildings", "Buildings"),
    ("spaces", "Spaces"),
    ("allocations", "Space allocation"),
    ("parking", "Parking"),
    ("companies", "Companies"),
    ("assets", "Assets"),
    ("maintenance", "Maintenance"),
    ("quotations", "Quotations"),
    ("billing", "Billing"),
    ("payments", "Payments"),
    ("reports", "Reports"),
    ("notifications", "Notifications"),
    ("ai", "AI search"),
    ("settings_building", "Settings: Building profile"),
    ("settings_users", "Settings: Users"),
    ("settings_roles", "Settings: Roles and privileges"),
    ("settings_approval", "Settings: Approval workflow"),
    ("settings_channels", "Settings: Channels and notifications"),
    ("settings_spaces", "Settings: Space and parking configuration"),
    ("settings_billing", "Settings: Billing configuration"),
    ("settings_audit", "Settings: Audit logs"),
    ("archive", "Archive and restore"),
]

ACTIONS = [("view", "V"), ("create", "C"), ("edit", "E"),
           ("delete", "D"), ("approve", "A"), ("export", "X")]

# permission letters per role per module (FAC-ADM-05 section 4)
MATRIX = {
    "dashboard":           {"Owner": "VCEDAX", "Admin": "VCEDAX", "FM": "VX", "Acct": "VX", "Tech": "V", "Viewer": "V"},
    "leads":               {"Owner": "VCEDAX", "Admin": "VCEDAX", "FM": "V", "Acct": "V", "Tech": "", "Viewer": ""},
    "lead_import":         {"Owner": "VCEDAX", "Admin": "VCEDAX"},
    "buildings":           {"Owner": "VCEDAX", "Admin": "VCEDAX", "FM": "VCEX", "Acct": "V"},
    "spaces":              {"Owner": "VCEDAX", "Admin": "VCEDAX", "FM": "VCEX", "Acct": "V"},
    "allocations":         {"Owner": "VCEDAX", "Admin": "VCEDAX", "FM": "VCE", "Acct": "V"},
    "parking":             {"Owner": "VCEDAX", "Admin": "VCEDAX", "FM": "VCEAX", "Acct": "V"},
    "companies":           {"Owner": "VCEDAX", "Admin": "VCEDAX", "FM": "VEX", "Acct": "V"},
    "assets":              {"Owner": "VCEDAX", "Admin": "VCEDAX", "FM": "VCEDX", "Acct": "V", "Tech": "V"},
    "maintenance":         {"Owner": "VCEDAX", "Admin": "VCEDAX", "FM": "VCEDAX", "Acct": "V", "Tech": "VE"},
    "quotations":          {"Owner": "VCEDAX", "Admin": "VCEDAX", "FM": "V", "Acct": "VCEDAX"},
    "billing":             {"Owner": "VCEDAX", "Admin": "VCEDAX", "FM": "V", "Acct": "VCEDAX"},
    "payments":            {"Owner": "VCEDAX", "Admin": "VCEDAX", "FM": "V", "Acct": "VCEDAX"},
    "reports":             {"Owner": "VCEDAX", "Admin": "VCEDAX", "FM": "VX", "Acct": "VX", "Viewer": "V"},
    "notifications":       {"Owner": "VCEDAX", "Admin": "VCEDAX", "FM": "V", "Acct": "V", "Tech": "V", "Viewer": "V"},
    "ai":                  {"Owner": "VCEDAX", "Admin": "VCEDAX", "FM": "V", "Acct": "V"},
    "settings_building":   {"Owner": "VCEDAX", "Admin": "VCEDAX", "FM": "V", "Acct": "V"},
    "settings_users":      {"Owner": "VCEDAX", "Admin": "VCE"},
    "settings_roles":      {"Owner": "VCEDAX", "Admin": "V"},
    "settings_approval":   {"Owner": "VCEDAX", "Admin": "VCEDAX"},
    "settings_channels":   {"Owner": "VCEDAX", "Admin": "VCEDAX", "FM": "V", "Acct": "V"},
    "settings_spaces":     {"Owner": "VCEDAX", "Admin": "VCEDAX", "FM": "VE", "Acct": "V"},
    "settings_billing":    {"Owner": "VCEDAX", "Admin": "VCEDAX", "Acct": "VE"},
    "settings_audit":      {"Owner": "VCEDAX", "Admin": "VCEDAX", "FM": "V", "Acct": "V"},
    "archive":             {"Owner": "VCEDAX", "Admin": "VCEDAX", "FM": "V", "Acct": "V"},
}

ROLES = [
    ("Owner", "Full access to every module including billing, roles and settings."),
    ("Admin", "Manages day-to-day operations across all modules. Cannot edit billing configuration."),
    ("Facility Manager", "Manages buildings, spaces, parking, assets and maintenance requests."),
    ("Accountant", "Manages billing, payments and quotations. Read-only elsewhere."),
    ("Technician", "Views and updates assigned maintenance tasks only."),
    ("Viewer", "Read-only access to reports and dashboards."),
]
ROLE_KEYS = {"Owner": "Owner", "Admin": "Admin", "Facility Manager": "FM",
             "Accountant": "Acct", "Technician": "Tech", "Viewer": "Viewer"}

SCOPE = {"Technician": "assigned"}


def q(value):
    if value is None:
        return "NULL"
    return "'" + str(value).replace("\\", "\\\\").replace("'", "''") + "'"


def main():
    role_ids = {}
    lines = []
    add = lines.append
    add("-- ============================================================================")
    add("-- Facilio | V008 - Lookups, roles, permissions and defaults (generated)")
    add("-- Generated by tools/generate_seed.py from FAC-ADM-05 section 4 and FAC-DB-04 section 8.")
    add("-- Do not edit by hand: change the generator and rerun it.")
    add("-- ============================================================================")
    add("")
    add("INSERT IGNORE INTO organizations (id, name, timezone, currency, plan, status) VALUES")
    add(f"  ({q(ORG)}, 'PIXOUS Technologies', 'Asia/Kolkata', 'INR', 'enterprise', 'active');")
    add("")

    # users: owner + admin, password set on first startup by SeedService
    add("INSERT IGNORE INTO users (id, org_id, email, full_name, phone, password_hash, title, status) VALUES")
    add(f"  ({q(OWNER)}, {q(ORG)}, 'owner@facilio.local', 'Harish Pixous', '+91 98400 00001', NULL, 'Owner', 'active'),")
    add(f"  ({q(ADMIN)}, {q(ORG)}, 'admin@facilio.local', 'Divya Raman', '+91 98400 00002', NULL, 'Building Admin', 'active');")
    add("")

    # roles
    add("INSERT IGNORE INTO roles (id, org_id, name, description, is_system, scope) VALUES")
    role_rows = []
    for i, (name, desc) in enumerate(ROLES):
        rid = str(uuid.UUID(int=1000 + i))
        role_ids[name] = rid
        role_rows.append(f"  ({q(rid)}, {q(ORG)}, {q(name)}, {q(desc)}, 1, 'organization')")
    add(",\n".join(role_rows) + ";")
    add("")

    # user_building_roles for the two seeded users (organization-wide, building_id NULL)
    add("INSERT IGNORE INTO user_building_roles (id, org_id, user_id, building_id, role_id) VALUES")
    add(f"  ({q(str(uuid.UUID(int=2001)))}, {q(ORG)}, {q(OWNER)}, NULL, {q(role_ids['Owner'])}),")
    add(f"  ({q(str(uuid.UUID(int=2002)))}, {q(ORG)}, {q(ADMIN)}, NULL, {q(role_ids['Admin'])});")
    add("")

    # permissions
    add("INSERT IGNORE INTO permissions (id, org_id, module, action, perm_key, label) VALUES")
    perm_ids = {}
    rows = []
    for module, label in MODULES:
        for action, _letter in ACTIONS:
            key = f"{module}.{action}"
            pid = str(uuid.uuid5(uuid.NAMESPACE_URL, "facilio-perm-" + key))
            perm_ids[key] = pid
            rows.append(f"  ({q(pid)}, {q(ORG)}, {q(module)}, {q(action)}, {q(key)}, {q(label + ' - ' + action)})")
    add(",\n".join(rows) + ";")
    add("")

    # role_permissions from the matrix
    add("INSERT IGNORE INTO role_permissions (id, org_id, role_id, permission_id, scope_rule) VALUES")
    rows = []
    for module, _label in MODULES:
        grants = MATRIX.get(module, {})
        for role_code, letters in grants.items():
            role_name = role_code if role_code in role_ids else next(
                name for name, code in ROLE_KEYS.items() if code == role_code)
            scope = SCOPE.get(role_name, "all")
            for action, letter in ACTIONS:
                if letter in letters:
                    key = f"{module}.{action}"
                    row_id = str(uuid.uuid5(uuid.NAMESPACE_URL,
                                            f"facilio-rp-{role_name}-{key}"))
                    rows.append(f"  ({q(row_id)}, {q(ORG)}, {q(role_ids[role_name])}, {q(perm_ids[key])}, {q(scope)})")
    add(",\n".join(rows) + ";")
    add("")

    # space types
    add("INSERT IGNORE INTO space_types (id, org_id, name, default_rate_per_sqft) VALUES")
    st = [("Office", 45.00), ("Retail", 65.00), ("Warehouse", 28.00), ("Co-working", 55.00)]
    rows = []
    for i, (name, rate) in enumerate(st):
        rows.append(f"  ({q(str(uuid.UUID(int=3000 + i)))}, {q(ORG)}, {q(name)}, {rate})")
    add(",\n".join(rows) + ";")
    add("")

    # asset categories
    add("INSERT IGNORE INTO asset_categories (id, org_id, name, default_service_days) VALUES")
    cats = ["IT equipment", "Security", "HVAC", "AV media", "Appliance",
            "Safety", "Furniture", "Power", "Networking", "Mechanical"]
    rows = []
    for i, name in enumerate(cats):
        rows.append(f"  ({q(str(uuid.UUID(int=3100 + i)))}, {q(ORG)}, {q(name)}, {180})")
    add(",\n".join(rows) + ";")
    add("")

    # lead sources
    add("INSERT IGNORE INTO lead_sources (id, org_id, name, channel) VALUES")
    sources = [("WhatsApp", "whatsapp"), ("Instagram", "social"), ("Email", "email"),
               ("Walk-in", "walk_in"), ("Business card", "offline"), ("Referral", "referral")]
    rows = []
    for i, (name, channel) in enumerate(sources):
        rows.append(f"  ({q(str(uuid.UUID(int=3200 + i)))}, {q(ORG)}, {q(name)}, {q(channel)})")
    add(",\n".join(rows) + ";")
    add("")

    # approval rules - exist but off until the Owner switches them on
    add("INSERT IGNORE INTO approval_rules (id, org_id, rule_type, threshold_value, approver_role_id, enabled) VALUES")
    rules = [("quotation_discount", 10, "Admin"), ("maintenance_expense", 10000, "Facility Manager"),
             ("refund", 5000, "Accountant"), ("space_reallocation", 0, "Admin")]
    rows = []
    for i, (rule_type, threshold, role) in enumerate(rules):
        rows.append(f"  ({q(str(uuid.UUID(int=3300 + i)))}, {q(ORG)}, {q(rule_type)}, {threshold}, {q(role_ids[role])}, 0)")
    add(",\n".join(rows) + ";")
    add("")

    with open(os.path.join(MIGRATIONS, "V008__seed_lookups_permissions.sql"), "w", encoding="utf-8", newline="\n") as fh:
        fh.write("\n".join(lines))
    print("wrote V008 with", len(perm_ids), "permission keys")


if __name__ == "__main__":
    main()
