"use client";

/**
 * ============================================================================
 *  Finetroubles — replacement FollowButton for your LIVE app
 *  (https://finetroubles.vercel.app)
 * ----------------------------------------------------------------------------
 *  Drop this ONE file into:  src/components/FollowButton.tsx
 *  (or components/FollowButton.tsx if your project has no src/ folder).
 *
 *  It keeps using YOUR EXISTING backend endpoint exactly as recovered from
 *  your live bundle:
 *      POST /api/social?action=connect
 *      body: { target_id, type: "follow" }
 *
 *  Fixes included in this file:
 *   1. Tap Follow  -> shows "Following".
 *      Tap Following -> calls the same connect action once more (unfollow
 *      on your current server toggle) and shows "Follow" again.
 *   2. A synchronous per-person lock + 450ms cooldown BLOCKS fast double
 *      taps before React even re-renders, so two quick taps can never fire
 *      two racing requests.
 *   3. The click sends the explicit intent (expected_action:
 *      "follow" | "unfollow") as an EXTRA field. Your current server simply
 *      ignores the extra field; the optional server patch in this folder
 *      uses it to make the action idempotent.
 *   4. Optimistic UI with automatic rollback on network/server error.
 *   5. Uses your existing ft_token / ft_tok auth (same logic as your
 *      bundled `api()` helper) and your CSS variables / brand color.
 *
 *  Usage in app/Profile/page.tsx (replace the old <Button onClick={...connect...}>):
 *
 *      import { FollowButton } from "@/components/FollowButton";
 *
 *      const relations = data?.relations ?? [];
 *      const isFollowing = relations.some((r: any) => r.connectionType === "follow");
 *
 *      <FollowButton
 *        targetId={user.id}
 *        targetName={user.fullName}
 *        initialFollowing={isFollowing}
 *        onChanged={() => refetch()}   // your React Query refetch()
 *      />
 * ============================================================================
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Loader2, UserMinus, UserPlus } from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Auth token — mirrors your live helper (localStorage ft_token, then         */
/*  sessionStorage, then the ft_tok cookie).                                   */
/* -------------------------------------------------------------------------- */
function readFinetroublesToken(): string | null {
  try {
    const fromLocal = window.localStorage.getItem("ft_token");
    if (fromLocal) return fromLocal;
    const fromSession = window.sessionStorage.getItem("ft_token");
    if (fromSession) return fromSession;
    const match = document.cookie.match(/(?:^|;\s*)ft_tok=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

export type FollowChangedState = {
  following: boolean;
  targetId: number | string;
};

export type FollowButtonProps = {
  /** The profile/user id — your live API uses numeric ids (e.g. user.id = 1). */
  targetId: number | string;
  /** Server truth on first render: relations.some(r => r.connectionType === "follow") */
  initialFollowing?: boolean;
  targetName?: string;
  size?: "sm" | "md";
  /** After a successful change — pass your React Query `refetch` or cache update. */
  onChanged?: (next: FollowChangedState) => void;
  onError?: (message: string) => void;
  className?: string;
};

/** Keep the button locked briefly after each request so an accidental
 *  double-tap / bouncing finger cannot trigger a second toggle. */
const POST_REQUEST_COOLDOWN_MS = 450;

export function FollowButton({
  targetId,
  initialFollowing = false,
  targetName,
  size = "sm",
  onChanged,
  onError,
  className = "",
}: FollowButtonProps) {
  const [following, setFollowing] = useState<boolean>(initialFollowing);
  const [busy, setBusy] = useState<boolean>(false);
  const [hovered, setHovered] = useState<boolean>(false);

  // Synchronous lock — unlike state, a ref is visible to the NEXT click
  // inside the same frame, which is what actually stops fast double taps.
  const lockedRef = useRef<boolean>(false);
  const cooldownRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // If the parent refetches the profile and passes a new server value,
  // reconcile to the database truth (React "adjust state during render").
  const previousInitialRef = useRef<boolean>(initialFollowing);
  if (previousInitialRef.current !== initialFollowing) {
    previousInitialRef.current = initialFollowing;
    setFollowing(initialFollowing);
  }

  useEffect(() => {
    return () => {
      if (cooldownRef.current) clearTimeout(cooldownRef.current);
    };
  }, []);

  const handleClick = useCallback(
    async (event: React.MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.stopPropagation();

      // HARD double-tap / double-click block.
      if (lockedRef.current || busy) return;
      if (targetId === null || targetId === undefined || targetId === "") return;

      lockedRef.current = true;
      setBusy(true);

      const wasFollowing = following;
      const expectedAction: "follow" | "unfollow" = wasFollowing ? "unfollow" : "follow";

      // Optimistic update from the CURRENT render state (never from a stale
      // closure of the old onClick handler).
      setFollowing(!wasFollowing);

      try {
        const token = readFinetroublesToken();

        // Your helper appends ?t=<token> to /api calls; replicate it.
        const query = new URLSearchParams({ action: "connect" });
        if (token) query.set("t", token);

        const response = await fetch(`/api/social?${query.toString()}`, {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            ...(token
              ? { Authorization: `Bearer ${token}`, "x-ft-token": token }
              : {}),
          },
          body: JSON.stringify({
            target_id: targetId,
            type: "follow", // your existing contract
            expected_action: expectedAction, // used by the optional server patch
          }),
        });

        const data: {
          error?: string;
          isFollowing?: boolean;
          following?: boolean;
          connected?: boolean;
        } = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(data?.error || `Request failed (${response.status})`);
        }

        // Prefer the server's authoritative answer; your current endpoint
        // returns no body fields, so fall back to the intended next state
        // (one click = one toggle, guaranteed by the lock).
        const serverFollowing =
          typeof data.isFollowing === "boolean"
            ? data.isFollowing
            : typeof data.following === "boolean"
              ? data.following
              : typeof data.connected === "boolean"
                ? data.connected
                : !wasFollowing;

        setFollowing(serverFollowing);
        previousInitialRef.current = serverFollowing;
        onChanged?.({ following: serverFollowing, targetId });
      } catch (error) {
        // Roll back the optimistic flip so the UI never lies about the DB.
        setFollowing(wasFollowing);
        previousInitialRef.current = wasFollowing;
        const message =
          error instanceof Error ? error.message : "Could not update Follow. Please try again.";
        onError?.(message);
      } finally {
        if (cooldownRef.current) clearTimeout(cooldownRef.current);
        cooldownRef.current = setTimeout(() => {
          lockedRef.current = false;
          setBusy(false);
          cooldownRef.current = null;
        }, POST_REQUEST_COOLDOWN_MS);
      }
    },
    [busy, following, onChanged, onError, targetId]
  );

  const showUnfollowHover = following && hovered && !busy;

  const sizing =
    size === "md"
      ? "h-10 min-w-[132px] px-5 text-[13px] gap-1.5"
      : "h-9 min-w-[116px] px-4 text-[12.5px] gap-1.5";

  return (
    <button
      type="button"
      onClick={(e) => void handleClick(e)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      disabled={busy}
      aria-pressed={following}
      aria-busy={busy}
      aria-label={
        targetName
          ? following
            ? `Unfollow ${targetName}`
            : `Follow ${targetName}`
          : following
            ? "Unfollow"
            : "Follow"
      }
      data-follow-target={String(targetId)}
      data-follow-state={busy ? "pending" : following ? "following" : "not_following"}
      className={[
        "inline-flex select-none items-center justify-center whitespace-nowrap rounded-lg font-bold",
        "transition-all duration-150 active:scale-[0.97] cursor-pointer",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ft-brand,#1c5d99)]/40",
        "disabled:cursor-wait",
        sizing,
        busy
          ? following
            ? "border border-[var(--ft-border,#e4e9f0)] bg-[var(--ft-card,#ffffff)] text-[var(--ft-muted,#5f6f84)] opacity-80"
            : "bg-[var(--ft-brand,#1c5d99)] text-white opacity-80"
          : showUnfollowHover
            ? "border border-rose-200 bg-rose-50 text-rose-600"
            : following
              ? "border border-[var(--ft-border,#e4e9f0)] bg-[var(--ft-card,#ffffff)] text-[var(--ft-ink,#16283f)] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
              : "bg-[var(--ft-brand,#1c5d99)] text-white shadow-[0_1px_2px_rgba(22,40,63,0.22)] hover:brightness-110",
        className,
      ].join(" ")}
    >
      {busy ? (
        <>
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
          <span>…</span>
        </>
      ) : showUnfollowHover ? (
        <>
          <UserMinus className="h-4 w-4 shrink-0" />
          <span>Unfollow</span>
        </>
      ) : following ? (
        <>
          <Check className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>Following</span>
        </>
      ) : (
        <>
          <UserPlus className="h-4 w-4 shrink-0" />
          <span>Follow</span>
        </>
      )}
    </button>
  );
}

export default FollowButton;
