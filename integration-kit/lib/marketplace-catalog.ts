import { db } from "@/db";
import { marketplaceListings } from "@/db/schema";

/**
 * Demo catalog for the rebuilt marketplace.
 * Categories mirror the live app: Electronics, Fashion, Property, Services, Others.
 * Idempotent: inserts only the products that are not there yet.
 */
const DEMO_PRODUCTS = [
  {
    id: "lst-201",
    sellerId: "usr-elena",
    title: "Restored 35mm Film Camera",
    description: "Serviced shutter, new light seals, braided wrist strap included.",
    priceCents: 29000,
    category: "Electronics",
    imageUrl: "/images/post-camera.jpg",
  },
  {
    id: "lst-202",
    sellerId: "usr-marcus",
    title: "Studio LED Panel Light",
    description: "Bi-colour dimmable panel with soft diffuser, ideal for creator setups.",
    priceCents: 8500,
    category: "Electronics",
    imageUrl: "/images/post-studio.jpg",
  },
  {
    id: "lst-203",
    sellerId: "usr-marcus",
    title: "Selvedge Indigo Chore Jacket",
    description: "13oz Japanese cotton canvas chore coat with reinforced studio pockets.",
    priceCents: 14500,
    category: "Fashion",
    imageUrl: "/images/post-jacket.jpg",
  },
  {
    id: "lst-204",
    sellerId: "usr-maya",
    title: "Heavyweight Workshop Apron",
    description: "Waxed canvas apron with cross-back straps and a deep front pocket.",
    priceCents: 7200,
    category: "Fashion",
    imageUrl: "/images/post-studio.jpg",
  },
  {
    id: "lst-205",
    sellerId: "usr-priya",
    title: "Creator Studio Corner (Monthly)",
    description: "A bright corner desk in a shared studio, all utilities included.",
    priceCents: 32000,
    category: "Property",
    imageUrl: "/images/post-studio.jpg",
  },
  {
    id: "lst-206",
    sellerId: "usr-priya",
    title: "Weekend Pop-Up Display Kit",
    description: "Foldable oak shelf, price tags and a QR gift-card stand for markets.",
    priceCents: 9800,
    category: "Services",
    imageUrl: "/images/post-coffee.jpg",
  },
  {
    id: "lst-207",
    sellerId: "usr-elena",
    title: "Brand Photo Session (2 Hours)",
    description: "Golden-hour product shoot with 12 edited photos delivered in 48 hours.",
    priceCents: 12000,
    category: "Services",
    imageUrl: "/images/post-camera.jpg",
  },
  {
    id: "lst-208",
    sellerId: "usr-maya",
    title: "Speckled Stoneware Mug Set (2pc)",
    description: "Wheel-thrown 12oz mugs finished with a food-safe matte oat glaze.",
    priceCents: 3800,
    category: "Others",
    imageUrl: "/images/post-ceramics.jpg",
  },
];

export async function ensureMarketplaceCatalog() {
  await db.insert(marketplaceListings).values(DEMO_PRODUCTS).onConflictDoNothing();
}
