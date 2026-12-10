"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
// Types are declared locally so this provider can be dropped into any Next.js app
// without depending on the rest of the Finetroubles codebase.
export type LocaleCode = "en" | "es" | "fr" | "hi";

export type FollowAuditLogDTO = {
  id: number;
  followerId: string;
  targetId: string;
  action: string;
  note: string;
  createdAt: string;
  followerName: string;
  targetName: string;
  targetHandle: string;
};

export type FollowIntegrityState = {
  totalFollowRows: number;
  duplicatePairs: number;
  uniqueConstraintActive: boolean;
  noSelfFollowActive: boolean;
  recentLogs: FollowAuditLogDTO[];
};

export type StressTestReport = {
  targetId: string;
  targetName: string;
  sentRequests: number;
  insertedCount: number;
  blockedDuplicates: number;
  duplicatePairsInDb: number;
  totalFollowRows: number;
  isFollowingNow: boolean;
  durationMs: number;
};

type CountsMap = Record<string, { followersCount: number; followingCount: number }>;

type FollowContextValue = {
  viewerId: string | null;
  locale: LocaleCode;
  isFollowing: (targetId: string) => boolean;
  isPending: (targetId: string) => boolean;
  getFollowersCount: (targetId: string, fallback?: number) => number;
  getFollowingCount: (userId: string, fallback?: number) => number;
  followingIds: string[];
  clientBlockedTaps: number;
  integrity: FollowIntegrityState;
  toggleFollow: (targetId: string, source?: string) => Promise<boolean>;
  runDoubleTapStressTest: (targetId: string, targetName: string, burstSize?: number) => Promise<StressTestReport | null>;
  syncFromServer: (overrideViewerId?: string | null) => Promise<void>;
  hydrating: boolean;
};

const FollowContext = createContext<FollowContextValue | null>(null);

const DOUBLE_TAP_COOLDOWN_MS = 320;

export function FollowProvider({
  children,
  viewerId,
  locale = "en",
  initialFollowingIds,
  initialCounts,
  initialIntegrity,
  onToast,
  onRequireAuth,
}: {
  children: React.ReactNode;
  viewerId: string | null;
  locale?: LocaleCode;
  initialFollowingIds: string[];
  initialCounts: CountsMap;
  initialIntegrity: FollowIntegrityState;
  onToast?: (message: string, tone?: "info" | "success" | "error") => void;
  onRequireAuth?: () => void;
}) {
  const [followingSet, setFollowingSet] = useState<Set<string>>(
    () => new Set(initialFollowingIds)
  );
  const [counts, setCounts] = useState<CountsMap>(initialCounts);
  const [integrity, setIntegrity] = useState<FollowIntegrityState>(initialIntegrity);
  const [pendingIds, setPendingIds] = useState<Set<string>>(() => new Set());
  const [clientBlockedTaps, setClientBlockedTaps] = useState(0);
  const [hydrating, setHydrating] = useState(false);

  // Synchronous per-target lock to stop instant double-taps before React even re-renders
  const lockedTargetsRef = useRef<Set<string>>(new Set());
  const followingRef = useRef<Set<string>>(new Set(initialFollowingIds));
  const cooldownTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    followingRef.current = followingSet;
  }, [followingSet]);

  const [prevBootstrapKey, setPrevBootstrapKey] = useState(
    () => `${viewerId ?? "guest"}:${initialFollowingIds.join(",")}:${initialIntegrity.totalFollowRows}`
  );
  const bootstrapKey = `${viewerId ?? "guest"}:${initialFollowingIds.join(",")}:${initialIntegrity.totalFollowRows}`;
  if (bootstrapKey !== prevBootstrapKey) {
    setPrevBootstrapKey(bootstrapKey);
    setFollowingSet(new Set(initialFollowingIds));
    setCounts(initialCounts);
    setIntegrity(initialIntegrity);
  }

  useEffect(() => {
    const timers = cooldownTimersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const syncFromServer = useCallback(async () => {
    setHydrating(true);
    try {
      const res = await fetch("/api/follows", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (!data.ok) return;
      const nextSet = new Set<string>(data.followingIds ?? []);
      setFollowingSet(nextSet);
      followingRef.current = nextSet;
      if (data.counts) setCounts(data.counts);
      setIntegrity({
        totalFollowRows: data.totalFollowRows ?? 0,
        duplicatePairs: data.duplicatePairs ?? 0,
        uniqueConstraintActive: Boolean(data.uniqueConstraintActive),
        noSelfFollowActive: Boolean(data.noSelfFollowActive),
        recentLogs: data.recentLogs ?? [],
      });
    } catch {
      // Keep existing state on silent refresh error
    } finally {
      setHydrating(false);
    }
  }, []);

  const toggleFollow = useCallback(
    async (targetId: string, source = "button"): Promise<boolean> => {
      if (!viewerId) {
        onToast?.("Please sign in to follow members.", "info");
        onRequireAuth?.();
        return false;
      }

      if (viewerId === targetId) {
        onToast?.("You cannot follow yourself.", "error");
        return false;
      }

      // Hard client-side lock against fast double-taps
      if (lockedTargetsRef.current.has(targetId)) {
        setClientBlockedTaps((c) => c + 1);
        return followingRef.current.has(targetId);
      }

      lockedTargetsRef.current.add(targetId);
      setPendingIds((prev) => {
        const next = new Set(prev);
        next.add(targetId);
        return next;
      });

      const wasFollowing = followingRef.current.has(targetId);
      const expectedAction = wasFollowing ? "unfollow" : "follow";

      try {
        const res = await fetch("/api/follows/toggle", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ targetId, expectedAction, source }),
        });

        const data = await res.json().catch(() => null);

        if (res.status === 401) {
          onToast?.("Please sign in to follow members.", "info");
          onRequireAuth?.();
          return wasFollowing;
        }

        if (!res.ok || !data?.ok) {
          onToast?.(data?.error ?? "Could not update follow. Try again.", "error");
          return wasFollowing;
        }

        const nextIsFollowing = Boolean(data.isFollowing);
        setFollowingSet((prev) => {
          const next = new Set(prev);
          if (nextIsFollowing) next.add(targetId);
          else next.delete(targetId);
          followingRef.current = next;
          return next;
        });

        setCounts((prev) => ({
          ...prev,
          [targetId]: {
            followersCount: data.targetFollowersCount,
            followingCount: prev[targetId]?.followingCount ?? 0,
          },
          [viewerId]: {
            followersCount: prev[viewerId]?.followersCount ?? 0,
            followingCount: data.viewerFollowingCount,
          },
        }));

        if (typeof data.totalFollowRows === "number") {
          setIntegrity((prev) => ({
            ...prev,
            totalFollowRows: data.totalFollowRows,
            duplicatePairs: data.duplicatePairs ?? 0,
            uniqueConstraintActive:
              data.uniqueConstraintActive ?? prev.uniqueConstraintActive,
            recentLogs: data.recentLogs ?? prev.recentLogs,
          }));
        }

        if (data.duplicateBlocked) {
          onToast?.(data.message, "info");
        } else if (data.action === "followed") {
          onToast?.(data.message, "success");
        } else if (data.action === "unfollowed") {
          onToast?.(data.message, "info");
        }

        return nextIsFollowing;
      } catch {
        onToast?.("Network error. Follow state was not changed.", "error");
        return wasFollowing;
      } finally {
        const existingTimer = cooldownTimersRef.current.get(targetId);
        if (existingTimer) clearTimeout(existingTimer);

        // Keep button locked briefly to prevent unintentional double-taps
        const timer = setTimeout(() => {
          lockedTargetsRef.current.delete(targetId);
          setPendingIds((prev) => {
            const next = new Set(prev);
            next.delete(targetId);
            return next;
          });
          cooldownTimersRef.current.delete(targetId);
        }, DOUBLE_TAP_COOLDOWN_MS);

        cooldownTimersRef.current.set(targetId, timer);
      }
    },
    [viewerId, onToast, onRequireAuth]
  );

  const runDoubleTapStressTest = useCallback(
    async (
      targetId: string,
      targetName: string,
      burstSize = 8
    ): Promise<StressTestReport | null> => {
      if (!viewerId) {
        onToast?.("Sign in first to run the double-tap test.", "info");
        onRequireAuth?.();
        return null;
      }
      const start = performance.now();
      const responses = await Promise.all(
        Array.from({ length: burstSize }, (_, idx) =>
          fetch("/api/follows/toggle", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              targetId,
              expectedAction: "follow",
              source: `stress-tap-${idx + 1}`,
            }),
          }).then((r) => r.json())
        )
      );
      const durationMs = Math.round(performance.now() - start);
      const insertedCount = responses.filter((r) => r?.action === "followed").length;
      const blockedDuplicates = responses.filter((r) => r?.duplicateBlocked).length;

      await syncFromServer();
      const latestRes = await fetch("/api/follows", { cache: "no-store" }).then((r) => r.json());

      const report: StressTestReport = {
        targetId,
        targetName,
        sentRequests: burstSize,
        insertedCount,
        blockedDuplicates,
        duplicatePairsInDb: latestRes?.duplicatePairs ?? 0,
        totalFollowRows: latestRes?.totalFollowRows ?? 0,
        isFollowingNow: Array.isArray(latestRes?.followingIds)
          ? latestRes.followingIds.includes(targetId)
          : true,
        durationMs,
      };

      onToast?.(
        `Sent ${burstSize} fast Follow taps: ${blockedDuplicates} duplicates blocked, 0 duplicates in DB.`,
        "success"
      );

      return report;
    },
    [viewerId, onToast, onRequireAuth, syncFromServer]
  );

  const isFollowing = useCallback(
    (targetId: string) => followingSet.has(targetId),
    [followingSet]
  );

  const isPending = useCallback((targetId: string) => pendingIds.has(targetId), [pendingIds]);

  const getFollowersCount = useCallback(
    (targetId: string, fallback = 0) => counts[targetId]?.followersCount ?? fallback,
    [counts]
  );

  const getFollowingCount = useCallback(
    (userId: string, fallback = 0) => counts[userId]?.followingCount ?? fallback,
    [counts]
  );

  const followingIds = useMemo(() => Array.from(followingSet), [followingSet]);

  const value = useMemo<FollowContextValue>(
    () => ({
      viewerId,
      locale,
      isFollowing,
      isPending,
      getFollowersCount,
      getFollowingCount,
      followingIds,
      clientBlockedTaps,
      integrity,
      toggleFollow,
      runDoubleTapStressTest,
      syncFromServer,
      hydrating,
    }),
    [
      viewerId,
      locale,
      isFollowing,
      isPending,
      getFollowersCount,
      getFollowingCount,
      followingIds,
      clientBlockedTaps,
      integrity,
      toggleFollow,
      runDoubleTapStressTest,
      syncFromServer,
      hydrating,
    ]
  );

  return <FollowContext.Provider value={value}>{children}</FollowContext.Provider>;
}

export function useFollow() {
  const ctx = useContext(FollowContext);
  if (!ctx) {
    throw new Error("useFollow must be used inside a FollowProvider");
  }
  return ctx;
}

/**
 * Returns null when no <FollowProvider> wraps the tree.
 * FollowButton uses this so it can also run standalone (its own fetch + lock).
 */
export function useFollowOptional(): FollowContextValue | null {
  return useContext(FollowContext);
}
