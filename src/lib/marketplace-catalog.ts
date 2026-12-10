import { db } from "@/db";
import { marketplaceListings } from "@/db/schema";

/**
 * Demo catalog for the rebuilt marketplace.
 * Idempotent: inserts only the products that are not there yet.
 */
const DEMO_PRODUCTS = [
  {
    id: "lst-101",
    sellerId: "usr-maya",
    title: "Speckled Stoneware Mug Set (2pc)",
    description: "Wheel-thrown 12oz mugs finished with a food-safe matte oat glaze.",
    priceCents: 3800,
    category: "Home & Craft",
    imageUrl: "/images/post-ceramics.jpg",
  },
  {
    id: "lst-102",
    sellerId: "usr-marcus",
    title: "Selvedge Indigo Chore Jacket",
    description: "13oz Japanese cotton canvas chore coat with reinforced studio pockets.",
    priceCents: 14500,
    category: "Apparel",
    imageUrl: "/images/post-jacket.jpg",
  },
  {
    id: "lst-103",
    sellerId: "usr-elena",
    title: "Restored 35mm Classic Film Camera",
    description: "Clean light seals, calibrated shutter, includes a braided wrist strap.",
    priceCents: 29000,
    category: "Photography",
    imageUrl: "/images/post-camera.jpg",
  },
  {
    id: "lst-104",
    sellerId: "usr-maya",
    title: "Hand-Glazed Ceramic Pour-Over Set",
    description: "A dripper, server, and two cups thrown in small batches every Friday.",
    priceCents: 6400,
    category: "Home & Craft",
    imageUrl: "/images/post-coffee.jpg",
  },
  {
    id: "lst-105",
    sellerId: "usr-marcus",
    title: "Heavyweight Workshop Apron",
    description: "Waxed canvas apron with cross-back straps and a deep front pocket.",
    priceCents: 7200,
    category: "Apparel",
    imageUrl: "/images/post-studio.jpg",
  },
  {
    id: "lst-106",
    sellerId: "usr-elena",
    title: "Golden Hour Print — Lisbon Tram 28",
    description: "Archival matte print, 30x40cm, signed and numbered by the photographer.",
    priceCents: 4500,
    category: "Photography",
    imageUrl: "/images/post-camera.jpg",
  },
  {
    id: "lst-107",
    sellerId: "usr-priya",
    title: "Weekend Pop-Up Display Kit",
    description: "Foldable oak shelf, price tags, and a QR gift-card stand for markets.",
    priceCents: 9800,
    category: "Shop Tools",
    imageUrl: "/images/post-studio.jpg",
  },
  {
    id: "lst-108",
    sellerId: "usr-maya",
    title: "Mini Bud Vase Trio",
    description: "Three matte stoneware bud vases in oat, sand, and speckled grey.",
    priceCents: 2700,
    category: "Home & Craft",
    imageUrl: "/images/post-ceramics.jpg",
  },
];

export async function ensureMarketplaceCatalog() {
  await db.insert(marketplaceListings).values(DEMO_PRODUCTS).onConflictDoNothing();
}
