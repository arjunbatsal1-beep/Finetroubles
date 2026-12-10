import React from "react";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { marketplaceListings, users } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { ensureMarketplaceCatalog } from "@/lib/marketplace-catalog";
import {
  ensureMarketplaceSpaces,
  getMarketplaceAdminData,
} from "@/lib/marketplace-admin";
import { getCurrentUser } from "@/lib/auth";
import { MarketplacePage, type MarketProduct } from "@/components/marketplace/MarketplacePage";
import type { CurrencyCode } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Marketplace — Finetroubles",
  description:
    "Shop handmade goods from verified creators. Sellers rent a marketplace space for $32/month.",
};

export default async function MarketplaceRoute() {
  await ensureSeeded();
  await ensureMarketplaceCatalog();
  await ensureMarketplaceSpaces();

  const viewer = await getCurrentUser();
  const currency = ((viewer?.preferredCurrency as CurrencyCode) ?? "USD") as CurrencyCode;

  const [rows, allUsers] = await Promise.all([
    db.select().from(marketplaceListings).orderBy(desc(marketplaceListings.createdAt)),
    db.select().from(users),
  ]);

  const userById = new Map(allUsers.map((u) => [u.id, u]));

  const products: MarketProduct[] = rows
    .filter((row) => userById.has(row.sellerId))
    .map((row) => {
      const seller = userById.get(row.sellerId)!;
      return {
        id: row.id,
        title: row.title,
        description: row.description,
        priceCents: row.priceCents,
        category: row.category,
        imageUrl: row.imageUrl,
        sellerName: seller.displayName,
        sellerHandle: seller.handle,
        sellerVerified: seller.isVerified,
      };
    });

  const adminData = await getMarketplaceAdminData();

  return (
    <MarketplacePage
      products={products}
      currency={currency}
      paymentMethods={adminData.methods}
      spaces={adminData.spaces}
      instructions={adminData.instructions}
      paymentsEnabled={adminData.paymentsEnabled}
      showMethods={adminData.showMethods}
    />
  );
}
