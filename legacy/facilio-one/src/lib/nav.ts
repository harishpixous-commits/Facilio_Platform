import {
  LayoutDashboard,
  Building2,
  LayoutGrid,
  ClipboardList,
  Receipt,
  Users,
  Car,
  FileSignature,
  Wallet,
  Package,
  Wrench,
  LifeBuoy,
  HardHat,
  UtensilsCrossed,
  BarChart3,
  Workflow,
  Settings,
  Home,
  FileText,
  Building,
  Bell,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  key: string;
  label: string;
  href: string;
  icon: LucideIcon;
  phase: number; // 1 = functional, >1 = designed/labeled future-state
  section: string;
  perm?: string; // permission gate (org-wide)
};

export const OPERATOR_NAV: NavItem[] = [
  { key: "overview", label: "Overview", href: "/app", icon: LayoutDashboard, phase: 1, section: "Operate" },
  { key: "properties", label: "Properties", href: "/app/properties", icon: Building2, phase: 1, section: "Operate", perm: "property:read" },
  { key: "spaces", label: "Spaces & 3D", href: "/app/spaces", icon: LayoutGrid, phase: 1, section: "Operate", perm: "space:read" },
  { key: "leasing", label: "Applications", href: "/app/applications", icon: ClipboardList, phase: 1, section: "Commercial", perm: "application:read" },
  { key: "companies", label: "Companies", href: "/app/companies", icon: Users, phase: 1, section: "Commercial", perm: "company_directory:read" },
  { key: "rate_cards", label: "Rate cards", href: "/app/rate-cards", icon: Receipt, phase: 1, section: "Commercial", perm: "rate_card:read" },
  { key: "contracts", label: "Contracts", href: "/app/contracts", icon: FileSignature, phase: 2, section: "Commercial" },
  { key: "billing", label: "Billing", href: "/app/billing", icon: Wallet, phase: 2, section: "Commercial" },
  { key: "parking", label: "Parking", href: "/app/parking", icon: Car, phase: 2, section: "Operations" },
  { key: "assets", label: "Assets", href: "/app/assets", icon: Package, phase: 3, section: "Operations" },
  { key: "maintenance", label: "Maintenance", href: "/app/maintenance", icon: Wrench, phase: 3, section: "Operations" },
  { key: "helpdesk", label: "Helpdesk", href: "/app/helpdesk", icon: LifeBuoy, phase: 3, section: "Operations" },
  { key: "staff_vendors", label: "Staff & vendors", href: "/app/staff", icon: HardHat, phase: 3, section: "Operations" },
  { key: "cafeteria", label: "Cafeteria", href: "/app/cafeteria", icon: UtensilsCrossed, phase: 3, section: "Operations" },
  { key: "reports", label: "Reports", href: "/app/reports", icon: BarChart3, phase: 3, section: "Intelligence" },
  { key: "automation", label: "Automation", href: "/app/automation", icon: Workflow, phase: 4, section: "Intelligence" },
  { key: "settings", label: "Settings", href: "/app/settings", icon: Settings, phase: 1, section: "System" },
];

export const TENANT_NAV: NavItem[] = [
  { key: "overview", label: "Overview", href: "/portal", icon: Home, phase: 1, section: "Company" },
  { key: "company", label: "Company profile", href: "/portal/company", icon: Building, phase: 1, section: "Company" },
  { key: "users", label: "Users & roles", href: "/portal/users", icon: Users, phase: 1, section: "Company" },
  { key: "spaces", label: "Spaces", href: "/portal/spaces", icon: LayoutGrid, phase: 1, section: "Company" },
  { key: "documents", label: "Documents", href: "/portal/documents", icon: FileText, phase: 1, section: "Company" },
  { key: "expansion", label: "Expansion", href: "/portal/expansion", icon: Building2, phase: 1, section: "Company" },
  { key: "parking", label: "Parking", href: "/portal/parking", icon: Car, phase: 2, section: "Services" },
  { key: "invoices", label: "Invoices", href: "/portal/invoices", icon: Wallet, phase: 2, section: "Services" },
  { key: "requests", label: "Requests", href: "/portal/requests", icon: LifeBuoy, phase: 3, section: "Services" },
  { key: "announcements", label: "Announcements", href: "/portal/announcements", icon: Bell, phase: 3, section: "Services" },
];

export const OPERATOR_SECTIONS = ["Operate", "Commercial", "Operations", "Intelligence", "System"];
export const TENANT_SECTIONS = ["Company", "Services"];
