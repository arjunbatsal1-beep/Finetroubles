# Finetroubles — integration kit

Everything here is ready to drop into your app. Nothing else in your app changes:
same database, same members, same accounts, same login.

## Why I could not publish this for you

Your app's source code is not reachable by me:

- `Finetrouble/Citybankplclogin` (the repo your Vercel project deploys from) is **empty**
- `arjunbatsal1-beep/Finetroubles` holds my rebuild, not your app
- Vercel only keeps the **built output**, and its API exposes only `src` / `out` folders
  with no downloadable files

Your app was uploaded with the `vercel` CLI and never committed, so the only copy of the
code is on the machine that built it.

If I deployed my build to `finetroubles.vercel.app` it would **replace** your app, and my
build reads a different database schema — your 10 members would look like they vanished.
That is exactly what you asked me to avoid, so I did not do it.

## What to send me (pick one)

1. **ZIP of the project** — upload it here, or
2. **Push the code** to `Finetrouble/Citybankplclogin` and tell me, or
3. **Tell me the tool that built it** (v0, Lovable, Bolt, Cursor, Replit) so you can export it

Then I integrate only the pieces below and deploy to your same link.

---

## 1. Member profile page (more mature, user friendly)

Copy `ProfileView.tsx` into `src/components/`, then point your profile route at it.

What it adds: cover photo, verified ring, joined date, location, three-stat card
(Followers / Following / Posts), tabs for Posts / Shop / About, Message / Share / More
actions, and friendly empty states.

```tsx
// src/app/profile/[handle]/page.tsx  (or your existing profile route)
import { ProfileView } from "@/components/ProfileView";

export default async function ProfilePage({ params }) {
  const { handle } = await params;
  // load the member, their posts and listings from YOUR database
  return (
    <ProfileView
      profile={member}
      viewer={currentUser}
      initialPosts={posts}
      listings={listings}
      initialFollowingIds={[]}
      initialCounts={{}}
      initialIntegrity={{
        totalFollowRows: 0, duplicatePairs: 0,
        uniqueConstraintActive: true, noSelfFollowActive: true, recentLogs: [],
      }}
    />
  );
}
```

The profile page reads whatever member object you already load, so accounts are untouched.

## 2. Notification dropdown close button

Your dropdown has no way to close it. Add these four things to the component that owns it:

```tsx
const [notifOpen, setNotifOpen] = useState(false);
const notifRef = useRef<HTMLDivElement>(null);

useEffect(() => {
  if (!notifOpen) return;
  const outside = (e: MouseEvent | TouchEvent) => {
    if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setNotifOpen(false); };
  document.addEventListener("mousedown", outside);
  document.addEventListener("touchstart", outside);
  document.addEventListener("keydown", onKey);
  return () => {
    document.removeEventListener("mousedown", outside);
    document.removeEventListener("touchstart", outside);
    document.removeEventListener("keydown", onKey);
  };
}, [notifOpen]);
```

```tsx
<div className="relative" ref={notifRef}>
  <button onClick={() => setNotifOpen(o => !o)} aria-expanded={notifOpen}>Bell</button>

  {notifOpen && (
    <div className="absolute right-0 top-11 w-80 rounded-2xl border bg-white shadow-xl">
      <div className="flex items-center justify-between px-4 py-2.5 border-b">
        <span className="text-xs font-bold">Notifications</span>

        {/* THE CLOSE BUTTON */}
        <button
          type="button"
          onClick={() => setNotifOpen(false)}
          aria-label="Close notifications"
          className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-slate-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="max-h-72 overflow-y-auto overscroll-contain">
        {/* your notifications */}
      </div>
    </div>
  )}
</div>
```

## 3. Replace the old bot with the new voice assistant

Copy `VanessaAssistant.tsx` into `src/components/assistant/`, then mount it once,
in your app layout or your main page:

```tsx
import { VanessaAssistant } from "@/components/assistant/VanessaAssistant";

<VanessaAssistant viewer={currentUser} onNavigate={(view) => router.push(view)} />
```

Then delete your old bot component and its launcher button.

What the new bot does:

- greets the member by name, out loud
- **talk back** with the mic button (speech recognition) or type
- spoken replies you can mute
- voice in **EN, YO, FR, ES, AR, HI**
- shows its thinking in steps: *Heard you → Thinking → Checking → Preparing*
- **action cards that wait for your OK** before doing anything
- suggests the next step after every answer
- knows the marketplace, the $32 space rental, payment methods, follows and gift cards

It has no server dependency — it runs in the browser, so it cannot affect accounts or data.

## 4. Marketplace (already built)

Payment methods from `admin_settings.methods`, `marketplace_payment_instructions`,
`marketplace_payments_enabled`, `marketplace_show_methods`, plus a rent-a-space flow that
writes a request and notifies every admin and moderator. Files:

- `src/app/marketplace/page.tsx`
- `src/components/marketplace/MarketplacePage.tsx`
- `src/components/marketplace/CartDrawer.tsx`
- `src/components/marketplace/RentSpaceModal.tsx`
- `src/components/marketplace/RentRequestsPanel.tsx`
- `src/lib/marketplace-admin.ts`

The cart is fixed to the screen (`100dvh`, internal scroll, safe-area padding), so it can
never grow past a phone screen again.

---

## Safety checklist before any deploy

1. Back up the database (Neon branch or `pg_dump`).
2. Deploy to a **preview** deployment first and check `/` and the profile page.
3. Only then promote to production.
4. Keep the previous production deployment so you can roll back in one click.
