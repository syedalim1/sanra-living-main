"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  Camera,
  ChevronDown,
  ClipboardList,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  History,
  Home,
  Images,
  IndianRupee,
  Kanban,
  Layers,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  Users,
  X,
  BookOpen,
  Cog,
} from "lucide-react";
import { logoutAction } from "@/app/admin/login/actions";

const PRIMARY_NAV_ITEMS = [
  { label: "Home", href: "/admin", icon: Home, exact: true },
  { label: "Products", href: "/admin/products", icon: Package, exact: true },
  { label: "Add Product", href: "/admin/products/quick-add", icon: Plus },
  { label: "Prices", href: "/admin/products/pricing-manager", icon: IndianRupee },
  { label: "Business", href: "/admin/business", icon: Briefcase, badgeKey: "leads" as const },
];

const BUSINESS_SUB_ITEMS = [
  { label: "Enquiries", href: "/admin/leads", icon: Users, badgeKey: "leads" as const },
  { label: "Orders", href: "/admin/orders", icon: ClipboardList },
  { label: "Lead Pipeline", href: "/admin/pipeline", icon: Kanban },
  { label: "Pricing Health", href: "/admin/products/health", icon: ShieldAlert },
];

const SECONDARY_NAV_ITEMS = [
  { label: "Categories & Materials", href: "/admin/options", icon: SlidersHorizontal },
  { label: "Pricing Rules", href: "/admin/pricing-rules", icon: FileSpreadsheet },
  { label: "Quick Price Editor", href: "/admin/products/quick-prices", icon: IndianRupee },
  { label: "Bulk CSV Import", href: "/admin/products/bulk", icon: FileSpreadsheet },
  { label: "Cost Import", href: "/admin/cost-import", icon: FileSpreadsheet },
  { label: "Dining Sets", href: "/admin/sets", icon: Layers },
  { label: "Media Library", href: "/admin/media", icon: Camera },
  { label: "Projects", href: "/admin/projects", icon: Images },
  { label: "SEO", href: "/admin/seo", icon: Search },
  { label: "Website CMS", href: "/admin/cms", icon: FileText },
  { label: "Knowledge Centre", href: "/admin/knowledge", icon: BookOpen },
  { label: "Change History", href: "/admin/audit", icon: History },
  { label: "Business Settings", href: "/admin/settings", icon: Cog },
];

function isNavActive(pathname: string, href: string, exact?: boolean): boolean {
  if (exact) {
    if (href === "/admin/products") {
      return (
        pathname === "/admin/products" ||
        (/^\/admin\/products\/[0-9a-f-]{36}$/i.test(pathname) ||
          pathname === "/admin/products/new")
      );
    }
    return pathname === href;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarContent({
  email,
  newLeadCount,
  collapsed,
  onToggleCollapse,
  onNavigate,
}: {
  email: string;
  newLeadCount: number;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const secondaryOpenDefault = SECONDARY_NAV_ITEMS.some((item) =>
    isNavActive(pathname, item.href)
  );

  return (
    <div className="h-full flex flex-col bg-white border-r border-neutral-200 text-neutral-700">
      <div className="px-4 h-14 border-b border-neutral-200 flex items-center justify-between gap-2 shrink-0">
        {!collapsed && (
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-neutral-950 truncate">
              SANRA Console
            </p>
            <p className="text-[10px] font-medium text-neutral-500 truncate">
              Business V2
            </p>
          </div>
        )}
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="p-1.5 rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 shrink-0 cursor-pointer"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        )}
      </div>

      <nav className="flex-1 px-2.5 py-3 space-y-1 overflow-y-auto">
        {PRIMARY_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isNavActive(pathname, item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              title={collapsed ? item.label : undefined}
              className={`flex items-center gap-2.5 px-2.5 py-2.5 rounded-lg text-[13px] font-medium transition-colors ${
                active
                  ? "bg-neutral-950 text-white"
                  : "text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950"
              } ${collapsed ? "justify-center" : ""}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
              {!collapsed && item.badgeKey === "leads" && newLeadCount > 0 && (
                <span className="ml-auto min-w-5 h-5 px-1.5 rounded-full bg-emerald-600 text-[10px] font-bold text-white flex items-center justify-center">
                  {newLeadCount > 99 ? "99+" : newLeadCount}
                </span>
              )}
            </Link>
          );
        })}

        {!collapsed && (
          <>
            <div className="pt-3 mt-3 border-t border-neutral-100 space-y-0.5">
              <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                Operations
              </p>
              {BUSINESS_SUB_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                      active
                        ? "bg-neutral-100 text-neutral-950 font-semibold"
                        : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-950"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                    {item.badgeKey === "leads" && newLeadCount > 0 && (
                      <span className="ml-auto text-[10px] font-bold text-emerald-700">
                        {newLeadCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>

            <details className="pt-3 mt-3 border-t border-neutral-100 group" open={secondaryOpenDefault}>
              <summary className="flex items-center justify-between px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 hover:text-neutral-700 cursor-pointer list-none">
                <span>Tools &amp; Settings</span>
                <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180" />
              </summary>
              <div className="mt-1 space-y-0.5">
                {SECONDARY_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = isNavActive(pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onNavigate}
                      className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                        active
                          ? "bg-neutral-100 text-neutral-950 font-semibold"
                          : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-950"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </details>
          </>
        )}
      </nav>

      <div className="px-2.5 py-3 border-t border-neutral-200 space-y-1 shrink-0">
        {!collapsed && (
          <p className="px-2.5 pb-1 text-[11px] text-neutral-500 truncate" title={email}>
            {email}
          </p>
        )}
        <Link
          href="/"
          onClick={onNavigate}
          title="View Storefront"
          className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 ${
            collapsed ? "justify-center" : ""
          }`}
        >
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          {!collapsed && <span>View Storefront</span>}
        </Link>
        <form action={logoutAction}>
          <button
            type="submit"
            title="Logout"
            className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 cursor-pointer ${
              collapsed ? "justify-center" : ""
            }`}
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function AdminShell({
  email,
  newLeadCount,
  children,
}: {
  email: string;
  newLeadCount: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const mobileTabs = [
    { label: "Home", href: "/admin", icon: Home, exact: true },
    { label: "Products", href: "/admin/products", icon: Package, exact: true },
    { label: "Add", href: "/admin/products/quick-add", icon: Plus },
    { label: "Prices", href: "/admin/products/pricing-manager", icon: IndianRupee },
    { label: "Business", href: "/admin/business", icon: Briefcase, badge: newLeadCount },
  ];

  return (
    <div className="min-h-screen bg-[#F6F6F4] overflow-x-hidden">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block fixed inset-y-0 left-0 z-40 transition-all duration-150 ${
          collapsed ? "w-16" : "w-60"
        }`}
      >
        <SidebarContent
          email={email}
          newLeadCount={newLeadCount}
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((v) => !v)}
        />
      </aside>

      {/* Mobile Compact Header */}
      <header className="lg:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-neutral-200">
        <div className="flex items-center justify-between px-4 h-13">
          <Link href="/admin" className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-bold tracking-tight text-neutral-950 truncate">
              SANRA Console
            </span>
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600">
              V2
            </span>
          </Link>
          <div className="flex items-center gap-1">
            <Link
              href="/admin/settings"
              aria-label="Business Settings"
              className="p-2 rounded-lg text-neutral-600 hover:bg-neutral-100"
            >
              <Settings className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open more menu"
              className="p-2 rounded-lg text-neutral-700 hover:bg-neutral-100"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer for Secondary Tools */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 bg-black/40"
          />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-xl bg-white">
            <div className="absolute top-2.5 right-2.5 z-10">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <SidebarContent
              email={email}
              newLeadCount={newLeadCount}
              onNavigate={() => setDrawerOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Main Content */}
      <main
        className={`min-w-0 transition-all duration-150 ${
          collapsed ? "lg:pl-16" : "lg:pl-60"
        }`}
      >
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-10 min-w-0">
          {children}
        </div>
      </main>

      {/* Persistent Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Primary admin navigation"
        className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white border-t border-neutral-200 px-1 pt-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] grid grid-cols-5 shadow-[0_-2px_12px_rgba(0,0,0,0.05)]"
      >
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          const active = isNavActive(pathname, tab.href, tab.exact);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex flex-col items-center justify-center min-h-[48px] rounded-lg text-[10px] font-medium transition-colors ${
                active ? "text-neutral-950 font-semibold" : "text-neutral-500"
              }`}
            >
              <span
                className={`p-1 rounded-md ${
                  tab.label === "Add"
                    ? "bg-neutral-950 text-white"
                    : active
                      ? "bg-neutral-100 text-neutral-950"
                      : ""
                }`}
              >
                <Icon className="w-4 h-4" />
              </span>
              <span className="mt-0.5 leading-none">{tab.label}</span>
              {tab.badge && tab.badge > 0 ? (
                <span className="absolute top-1 right-3 min-w-4 h-4 px-1 rounded-full bg-emerald-600 text-[9px] font-bold text-white flex items-center justify-center">
                  {tab.badge > 9 ? "9+" : tab.badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
