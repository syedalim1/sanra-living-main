import "server-only";

import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import BulkCatalogClient from "./BulkCatalogClient";

export const metadata = {
  title: "Bulk Catalogue Upload | SANRA Internal",
};

export const instant = false;

export default async function AdminBulkProductsPage() {
  await connection();
  await requireAdmin();

  return (
    <div className="space-y-6 pb-12">
      <div className="space-y-2">
        <Link
          href="/admin/products"
          className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-500 hover:text-black"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to products
        </Link>
        <h1 className="text-2xl font-black text-[#111111] tracking-tight">
          Bulk Catalogue Upload
        </h1>
        <p className="text-xs text-neutral-500 max-w-2xl">
          Create or update multiple draft products, variants, configurable warranties, and manufacturing costs from a single CSV sheet.
        </p>
      </div>

      <BulkCatalogClient />
    </div>
  );
}
