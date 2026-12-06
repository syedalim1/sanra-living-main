import "server-only";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  getCachedPublicSets,
  getPublicCatalogProducts,
} from "@/lib/catalog/publicCatalogService";
import { productPath } from "@/lib/site";

async function getFeaturedRange() {
  const [products, sets] = await Promise.all([
    getPublicCatalogProducts(),
    getCachedPublicSets(),
  ]);

  const collectionItems = products.slice(0, 3).map((product) => ({
    href: productPath(product.sku),
    name: product.name,
    category: product.category,
    price: product.from_price,
  }));

  const setItems = sets.slice(0, 4).map((set) => ({
    href: `/sets/${encodeURIComponent(set.sku)}`,
    name: set.name,
    category: "Configurable set",
    price: set.from_price,
  }));

  return [...collectionItems, ...setItems];
}

export default async function FeaturedRange() {
  const items = await getFeaturedRange().catch(() => []);
  if (!items.length) return null;

  return (
    <section className="sanra-container sanra-range" aria-labelledby="range-heading">
      <h2 id="range-heading" className="sanra-label">In the factory catalog</h2>
      <ul>
        {items.map(({ href, name, category, price }) => (
          <li key={href}>
            <Link href={href}>
              <span className="sanra-range-product"><strong>{name}</strong><small>{category}</small></span>
              <span className="sanra-range-price">{price == null ? "Request pricing" : `From ₹${price.toLocaleString("en-IN")}`}</span>
              <ArrowUpRight size={19} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
