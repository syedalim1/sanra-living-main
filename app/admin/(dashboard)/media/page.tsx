import { connection } from "next/server";
import MediaTools from "./MediaTools";
import MediaRegistryManager from "@/components/admin/MediaRegistryManager";
import { listMediaRegistry } from "@/lib/media/registry";

export const instant = false;

export default async function MediaPage() {
  await connection();
  const assets = await listMediaRegistry();

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold">Website Visuals &amp; Photo Protection</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Replace any public marketing image or video without code edits. Catalogue product photography remains separately managed under Products.
        </p>
      </header>
      <MediaRegistryManager assets={assets} />
      <MediaTools />
    </div>
  );
}
