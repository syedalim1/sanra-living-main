"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  X,
  LayoutDashboard,
  SlidersHorizontal,
  Package,
  Layers,
  FileSpreadsheet,
  Images,
  Camera,
  ClipboardList,
  Users,
  Search,
  Settings,
  History,
  LogOut,
  ExternalLink,
  Kanban,
  FileText,
  BookOpen,
  ChevronDown,
} from "lucide-react";
import { logoutAction } from "@/app/admin/login/actions";

const PRIMARY_NAV_ITEMS = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard, exact: true },
  { label: "Products", href: "/admin/products", icon: Package },
  { label: "Pricing Manager", href: "/admin/products/pricing-manager", icon: FileSpreadsheet },
  { label: "Quick Prices", href: "/admin/products/quick-prices", icon: SlidersHorizontal },
  { label: "Enquiries", href: "/admin/leads", icon: Users, badgeKey: "leads" },
  { label: "Orders", href: "/admin/orders", icon: ClipboardList },
  { label: "Settings", href: "/admin/options", icon: Settings },
];

const ADVANCED_NAV_ITEMS = [
  { label: "Cost Import", href: "/admin/cost-import", icon: FileSpreadsheet },
  { label: "Pricing Rules", href: "/admin/pricing-rules", icon: SlidersHorizontal },
  { label: "Dining Sets", href: "/admin/sets", icon: Layers },
  { label: "Lead Pipeline", href: "/admin/pipeline", icon: Kanban },
  { label: "Projects", href: "/admin/projects", icon: Images },
  { label: "Website CMS", href: "/admin/cms", icon: FileText },
  { label: "Knowledge Centre", href: "/admin/knowledge", icon: BookOpen },
  { label: "Media", href: "/admin/media", icon: Camera },
  { label: "SEO", href: "/admin/seo", icon: Search },
  { label: "Audit History", href: "/admin/audit", icon: History },
];

function SidebarContent({
  email,
  newLeadCount,
  onNavigate,
}: {
  email: string;
  newLeadCount: number;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  return (
    <div className="h-full flex flex-col bg-[#111111] text-neutral-300">
      <div className="px-5 py-5 border-b border-neutral-800">
        <p className="text-base font-black tracking-tight text-white uppercase">SANRA LIVING</p>
        <p className="text-[10px] font-semibold uppercase tracking-widest text-neutral-500 mt-1">
          Factory Console
        </p>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {PRIMARY_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const isPending = pendingHref === item.href && !active;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => {
                setPendingHref(item.href);
                onNavigate?.();
              }}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors ${
                active
                  ? "bg-white text-black"
                  : isPending
                    ? "bg-neutral-800 text-white"
                    : "text-neutral-300 hover:bg-neutral-900 hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
              {item.badgeKey === "leads" && newLeadCount > 0 && (
                <span className="ml-auto min-w-5 h-5 px-1.5 rounded-full bg-emerald-500 text-[9px] font-black text-white flex items-center justify-center">
                  {newLeadCount > 99 ? "99+" : newLeadCount}
                </span>
              )}
            </Link>
          );
        })}

        <details
          className="pt-4 mt-4 border-t border-neutral-800 group"
          open={ADVANCED_NAV_ITEMS.some(
            (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
          )}
        >
          <summary className="flex items-center justify-between px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-neutral-400 hover:text-white cursor-pointer list-none">
            <span>Business Tools</span>
            <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-1 space-y-1">
            {ADVANCED_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              const isPending = pendingHref === item.href && !active;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    setPendingHref(item.href);
                    onNavigate?.();
                  }}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg text-[11px] font-semibold tracking-wider transition-colors ${
                    active
                      ? "bg-white text-black"
                      : isPending
                        ? "bg-neutral-800 text-white"
                        : "text-neutral-400 hover:bg-neutral-900 hover:text-white"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </details>
      </nav>

      <div className="px-3 py-4 border-t border-neutral-800 space-y-3">
        <div className="px-3">
          <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">
            Signed in as
          </p>
          <p className="text-xs text-neutral-200 truncate mt-1">{email}</p>
        </div>

        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-[11px] font-semibold uppercase tracking-wider text-neutral-400 hover:bg-neutral-900 hover:text-white transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Back to site
        </Link>

        <form action={logoutAction}>
          <button
            type="submit"
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[11px] font-semibold uppercase tracking-wider text-neutral-400 hover:bg-neutral-900 hover:text-white transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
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
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F5F5F7] overflow-x-hidden">
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-64 z-40">
        <SidebarContent email={email} newLeadCount={newLeadCount} />
      </aside>

      <header className="lg:hidden sticky top-0 z-40 bg-white border-b border-neutral-200">
        <div className="flex items-center justify-between px-4 h-14">
          <div>
            <p className="text-sm font-black uppercase tracking-tight text-[#111111]">SANRA LIVING</p>
            <p className="text-[9px] font-semibold uppercase tracking-widest text-neutral-500">
              Factory Console
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open staff menu"
            className="p-2 rounded-md text-neutral-700 hover:bg-neutral-100"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <button
            type="button"
            aria-label="Close staff menu"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 bg-black/40"
          />
          <div className="absolute inset-y-0 left-0 w-72 shadow-xl">
            <div className="absolute top-3 right-3 z-10">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close staff menu"
                className="p-2 rounded-md text-neutral-300 hover:bg-neutral-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <SidebarContent email={email} newLeadCount={newLeadCount} onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}

      <main className="lg:pl-64 min-w-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-10 min-w-0">{children}</div>
      </main>
    </div>
  );
}
