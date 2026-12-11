import fs from "node:fs";

const R = "/tmp/orig";
const log = [];

/* ---- 1) MarketplaceSpace: relocate photo state into the main component ---- */
{
  const f = R + "/src/app/MarketplaceSpace/page.tsx";
  let s = fs.readFileSync(f, "utf8");

  const injected = [
    '  const [photo, setPhoto] = useState("");',
    '  const [savingPhoto, setSavingPhoto] = useState(false);',
    '  useEffect(() => { if (s?.passportPhotoUrl) setPhoto(s.passportPhotoUrl); }, [s?.passportPhotoUrl]);',
    '  const savePhoto = async () => {',
    '    if (savingPhoto) return;',
    '    setSavingPhoto(true);',
    '    try {',
    '      await api("/api/spaces?action=update_photo", { method: "POST", body: JSON.stringify({ owner_id: s.ownerId, photo_url: photo }) });',
    '      notify.success("Store photo updated ✓");',
    '      detail.refetch();',
    '    } catch (err) {',
    '      notify.error((err as Error).message);',
    '    } finally {',
    '      setSavingPhoto(false);',
    '    }',
    '  };',
  ].join("\n");

  if (s.includes(injected)) {
    s = s.replace(injected + "\n", "").replace(injected, "");
    log.push("removed misplaced block");
  }

  const anchor = "  const isOwner = Boolean(me && s && me.id === s.ownerId);";
  if (s.includes(anchor) && !s.includes("const savePhoto = async () =>")) {
    const block = [
      anchor,
      "  const isAdminOwner = Boolean(meData?.isAdminOwner);",
      '  const [photo, setPhoto] = useState("");',
      '  const [savingPhoto, setSavingPhoto] = useState(false);',
      "  useEffect(() => {",
      "    if (s?.passportPhotoUrl) setPhoto(s.passportPhotoUrl);",
      "  }, [s?.passportPhotoUrl]);",
      "  const savePhoto = async () => {",
      "    if (savingPhoto || !s) return;",
      "    setSavingPhoto(true);",
      "    try {",
      '      await api("/api/spaces?action=update_photo", { method: "POST", body: JSON.stringify({ owner_id: s.ownerId, photo_url: photo }) });',
      '      notify.success("Store photo updated ✓");',
      "      detail.refetch();",
      '      const mine = await api<{ space: { passportPhotoUrl: string } | null }>("/api/spaces?action=my_space");',
      "      if (mine.space?.passportPhotoUrl) setPhoto(mine.space.passportPhotoUrl);",
      "    } catch (err) {",
      "      notify.error((err as Error).message);",
      "    } finally {",
      "      setSavingPhoto(false);",
      "    }",
      "  };",
    ].join("\n");
    s = s.replace(anchor, block);
    log.push("photo state placed correctly");
  } else log.push("photo state ok/already");

  /* react import needs useEffect */
  if (!/import \{[^}]*useEffect[^}]*\} from "react";/.test(s)) {
    s = s.replace(/import \{([^}]*)\} from "react";/, (m, inner) => {
      const parts = inner.split(",").map((x) => x.trim()).filter(Boolean);
      if (!parts.includes("useEffect")) parts.push("useEffect");
      return "import { " + parts.join(", ") + ' } from "react";';
    });
    log.push("useEffect import");
  }

  fs.writeFileSync(f, s);
}

/* ---- 2) ChatHeads: useCallback import + null-safe filter ---- */
{
  const f = R + "/src/components/ChatHeads.tsx";
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("import { useCallback")) {
    s = s.replace('import { useEffect, useMemo, useRef, useState } from "react";', 'import { useCallback, useEffect, useMemo, useRef, useState } from "react";');
    log.push("chatheads useCallback");
  }
  s = s.replace(
    '      .filter((x): x is { conv: Conv; other: MemberInfo; unread: number } => Boolean(x) && x.unread > 0)',
    '      .filter((x): x is { conv: Conv; other: MemberInfo; unread: number } => x !== null && x.unread > 0)',
  );
  fs.writeFileSync(f, s);
  log.push("chatheads filter");
}

/* ---- 3) Messages: cleaner WhatsApp-style meta labels ---- */
{
  const f = R + "/src/app/Messages/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  const oldMeta = [
    '                            <div className={cx("mt-1 flex items-center gap-1 text-[9.5px]", mine ? "text-white/70" : "text-slate-400")}>',
    "                              {timeAgo(m.createdAt)}",
    "                              {mine && (",
    "                                m.isRead ? (",
    '                                  <span className="inline-flex items-center gap-0.5 font-bold text-sky-200"><CheckCheck className="h-3 w-3" /> Read</span>',
    "                                ) : (",
    '                                  <span className="inline-flex items-center gap-0.5 font-bold"><Check className="h-3 w-3" /> Sent</span>',
    "                                )",
    "                              )}",
    "                            </div>",
  ].join("\n");
  if (s.includes(oldMeta)) {
    s = s.replace(oldMeta, [
      '                            <div className={cx("mt-1 flex items-center justify-end gap-1 text-[9.5px] font-medium tracking-tight", mine ? "text-white/60" : "text-slate-400/90")}>',
      '                              <span className="lowercase">{timeAgo(m.createdAt)}</span>',
      "                              {mine && (",
      "                                m.isRead ? (",
      '                                  <span className="inline-flex items-center" title="Read"><CheckCheck className="h-3.5 w-3.5 text-sky-300" /></span>',
      "                                ) : (",
      '                                  <span className="inline-flex items-center opacity-80" title="Sent"><Check className="h-3 w-3" /></span>',
      "                                )",
      "                              )}",
      "                            </div>",
    ].join("\n"));
    log.push("meta labels restyled");
  } else log.push("meta labels already styled");
  fs.writeFileSync(f, s);
}

console.log("FINAL FIX:", log.join(" | "));
