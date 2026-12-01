import "server-only";

import { unstable_cache } from "next/cache";
import { connection } from "next/server";
import AdminShell from "@/components/admin/AdminShell";
import { requireAdmin } from "@/lib/admin/auth";
import { supabaseServer } from "@/lib/supabase/server";

export const instant = false;

const getCachedNewLeadCount = unstable_cache(
  async (): Promise<number> => {
    try {
      const { count } = await supabaseServer
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("status", "NEW")
        .eq("archived", false);

      return count ?? 0;
    } catch {
      return 0;
    }
  },
  ["sanra-admin-new-lead-count"],
  { revalidate: 60, tags: ["sanra-admin-leads-count"] }
);

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const [session, newLeadCount] = await Promise.all([
    requireAdmin(),
    getCachedNewLeadCount(),
  ]);

  return (
    <AdminShell email={session.email} newLeadCount={newLeadCount}>
      {children}
    </AdminShell>
  );
}
