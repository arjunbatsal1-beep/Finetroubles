import fs from "node:fs";

const f = "/app/deliverables/deploy/apply-all.mjs";
let s = fs.readFileSync(f, "utf8");

const start = s.indexOf("/* settings: message privacy + chat heads */");
const end = s.indexOf("/* messages: labels, receipts, emoji groups, stickers, presence, buzz */");
if (start < 0 || end < 0) {
  console.error("markers missing");
  process.exit(2);
}

const settingsBlock = [
  "/* settings: message privacy + chat heads */",
  "const Q = (str) => JSON.stringify(str);",
  "{",
  '  const f = path.join(R, "src/app/Settings/page.tsx");',
  '  let s = fs.readFileSync(f, "utf8");',
  '  if (!s.includes("message_privacy")) {',
  "    s = s.replace(",
  "      Q('        privacy_wall_view: p.privacyWallView || \"everyone\",\\n      });'),",
  "      Q('        privacy_wall_view: p.privacyWallView || \"everyone\",\\n        message_privacy: p.messagePrivacy || \"everyone\",\\n      });'),",
  "    );",
  "    const rows = Q(",
  "      '                  [\"privacy_wall_view\", \"Wall visibility\", \"Who can read what\\'s on your wall.\"],\\n                ].map(([key, label, hint]) => (',",
  "    );",
  "    if (s.includes(rows)) {",
  "      const rep = Q(",
  "        '                  [\"privacy_wall_view\", \"Wall visibility\", \"Who can read what\\'s on your wall.\"],\\n                  [\"message_privacy\", \"Who can message me\", \"Members outside your friends list can only chat if this is Everyone.\"],\\n                ].map(([key, label, hint]) => (',",
  "      );",
  "      s = s.replace(rows, rep);",
  "    }",
  "  }",
  "  const nb = Q(",
  "    '              <Button className=\"mt-4\" loading={busy} onClick={() => save({ ...notif, notification_sound: sound })}>\\n                Save notification settings\\n              </Button>',",
  "  );",
  '  if (s.includes(nb) && !s.includes("Floating chat heads")) {',
  "    const card = Q(",
  "      '              <div className=\"card mt-4 p-4\">\\n                <SectionLabel>Chat display</SectionLabel>\\n                <p className=\"mt-1.5 text-[11.5px] leading-relaxed text-slate-500\">Floating chat heads show unread conversations as small avatar bubbles you can open or dismiss anywhere in the app.</p>\\n                <label className=\"mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-100 p-3 dark:border-slate-800\">\\n                  <span className=\"text-[12.5px] font-bold text-slate-800 dark:text-slate-100\">Floating chat heads</span>\\n                  <input type=\"checkbox\" defaultChecked={typeof window !== \"undefined\" && localStorage.getItem(\"ft_chat_heads\") !== \"off\"} onChange={(e) => { localStorage.setItem(\"ft_chat_heads\", e.target.checked ? \"on\" : \"off\"); window.dispatchEvent(new Event(\"ft-chat-heads-change\")); }} className=\"h-5 w-5 cursor-pointer accent-sky-500\" />\\n                </label>\\n              </div>\\n',",
  "    );",
  "    s = s.replace(nb, card + nb);",
  "  }",
  "  fs.writeFileSync(f, s);",
  '  log.push("settings");',
  "}",
  "",
].join("\n");

s = s.slice(0, start) + settingsBlock + s.slice(end);
fs.writeFileSync(f, s);
console.log("settings section rewritten with JSON.stringify helpers");
