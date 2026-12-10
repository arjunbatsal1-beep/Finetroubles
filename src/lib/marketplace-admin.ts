import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  adminSettings,
  marketplaceSpaces,
  notifications,
  spaceRentRequests,
  users,
} from "@/db/schema";
import { ensureSeeded } from "@/db/seed";

export type PaymentMethod = {
  id: string;
  label: string;
  detail?: string;
  kind?: "bank" | "card" | "crypto" | "paypal" | "other";
};

export type MarketplaceAdminData = {
  paymentsEnabled: boolean;
  showMethods: boolean;
  instructions: string;
  methods: PaymentMethod[];
  spaces: Array<{
    id: string;
    title: string;
    description: string;
    location: string;
    priceCents: number;
    imageUrl: string;
    status: string;
    ownerName: string;
  }>;
};

const DEFAULT_METHODS: PaymentMethod[] = [
  { id: "bank-ng", label: "Nigerian Bank Transfer", detail: "GTBank · 0123456789", kind: "bank" },
  { id: "bank-int", label: "International Wire", detail: "USD · SWIFT GTBINGLA", kind: "bank" },
  { id: "card", label: "Card Payment", detail: "Visa / Mastercard", kind: "card" },
  { id: "crypto", label: "Crypto (USDT)", detail: "TRC-20", kind: "crypto" },
  { id: "paypal", label: "PayPal", detail: "pay@finetroubles.com", kind: "paypal" },
];

export async function getMarketplaceAdminData(): Promise<MarketplaceAdminData> {
  await ensureSeeded();

  const settingsRows = await db.select().from(adminSettings).limit(1);
  const settings = settingsRows[0];

  let methods: PaymentMethod[] = DEFAULT_METHODS;
  if (settings && Array.isArray(settings.methods) && settings.methods.length > 0) {
    methods = settings.methods as PaymentMethod[];
  }

  const spaceRows = await db
    .select({ space: marketplaceSpaces, owner: users })
    .from(marketplaceSpaces)
    .innerJoin(users, eq(marketplaceSpaces.ownerId, users.id))
    .orderBy(desc(marketplaceSpaces.createdAt));

  return {
    paymentsEnabled: settings ? settings.marketplacePaymentsEnabled : true,
    showMethods: settings ? settings.marketplaceShowMethods : true,
    instructions: settings?.marketplacePaymentInstructions ?? "",
    methods,
    spaces: spaceRows.map((r) => ({
      id: r.space.id,
      title: r.space.title,
      description: r.space.description,
      location: r.space.location,
      priceCents: r.space.priceCents,
      imageUrl: r.space.imageUrl,
      status: r.space.status,
      ownerName: r.owner.displayName,
    })),
  };
}

export async function ensureMarketplaceSpaces() {
  const demoSpaces = [
    {
      id: "space-1",
      ownerId: "usr-ftbot",
      title: "Verified Shop Space — Austin Studio",
      description: "Bright corner in a shared creator studio. Shelves, signage and Wi-Fi included.",
      location: "Austin, USA",
      priceCents: 3200,
      imageUrl: "/images/post-studio.jpg",
    },
    {
      id: "space-2",
      ownerId: "usr-ftbot",
      title: "Marketplace Slot — Portland Pop-Up",
      description: "Weekend pop-up slot with a foldable oak display and card reader.",
      location: "Portland, USA",
      priceCents: 3200,
      imageUrl: "/images/post-ceramics.jpg",
    },
    {
      id: "space-3",
      ownerId: "usr-ftbot",
      title: "Creator Corner — Lisbon Atelier",
      description: "Small atelier desk for photography, prints and handmade goods.",
      location: "Lisbon, Portugal",
      priceCents: 3200,
      imageUrl: "/images/post-camera.jpg",
    },
  ];
  await db.insert(marketplaceSpaces).values(demoSpaces).onConflictDoNothing();

  const hasSettings = await db.select({ id: adminSettings.id }).from(adminSettings).limit(1);
  if (hasSettings.length === 0) {
    await db.insert(adminSettings).values({
      settingKey: "main",
      methods: DEFAULT_METHODS,
      marketplacePaymentsEnabled: true,
      marketplaceShowMethods: true,
      marketplacePaymentInstructions:
        "Choose a payment method below, then send your payment and confirm. The admin approves your space after the payment is verified.",
    });
  }
}

/**
 * A member asks to rent a space.
 * Writes the request AND notifies the admins (their admin panel reads `notifications`).
 */
export async function requestSpaceRent(params: {
  spaceId: string;
  requesterId: string;
  requesterName: string;
  paymentMethod: string;
  months: number;
}) {
  const spaceRows = await db
    .select()
    .from(marketplaceSpaces)
    .where(eq(marketplaceSpaces.id, params.spaceId))
    .limit(1);
  const space = spaceRows[0];
  if (!space) {
    throw new Error("That space does not exist.");
  }

  const months = Math.max(1, Math.min(12, Math.round(params.months || 1)));
  const amountCents = space.priceCents * months;

  const [request] = await db
    .insert(spaceRentRequests)
    .values({
      spaceId: space.id,
      requesterId: params.requesterId,
      requesterName: params.requesterName,
      paymentMethod: params.paymentMethod,
      months,
      amountCents,
      status: "pending",
    })
    .returning();

  // Notify every admin + moderator, exactly like other admin alerts in the app.
  const staff = await db
    .select({ id: users.id })
    .from(users)
    .where(sql`${users.role} IN ('admin','moderator')`);

  if (staff.length > 0) {
    await db.insert(notifications).values(
      staff.map((s) => ({
        userId: s.id,
        actorId: params.requesterId,
        kind: "system",
        message: `${params.requesterName} wants to rent "${space.title}" for ${months} month(s) via ${params.paymentMethod}.`,
      }))
    );
  }

  return {
    ...request,
    createdAt: request.createdAt.toISOString(),
    amountCents,
    spaceTitle: space.title,
  };
}

export async function listSpaceRentRequests() {
  const rows = await db
    .select({
      request: spaceRentRequests,
      space: marketplaceSpaces,
    })
    .from(spaceRentRequests)
    .innerJoin(marketplaceSpaces, eq(spaceRentRequests.spaceId, marketplaceSpaces.id))
    .orderBy(desc(spaceRentRequests.createdAt))
    .limit(50);

  return rows.map((r) => ({
    id: r.request.id,
    spaceTitle: r.space.title,
    requesterName: r.request.requesterName,
    paymentMethod: r.request.paymentMethod,
    months: r.request.months,
    amountCents: r.request.amountCents,
    status: r.request.status,
    createdAt: r.request.createdAt.toISOString(),
  }));
}

export async function markRentRequestStatus(id: number, status: "approved" | "paid" | "rejected") {
  await db.update(spaceRentRequests).set({ status }).where(eq(spaceRentRequests.id, id));
  return { ok: true, id, status };
}
