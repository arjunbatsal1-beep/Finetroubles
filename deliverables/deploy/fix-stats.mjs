import fs from "node:fs";

const f = "/tmp/orig/src/app/NewsFeed/page.tsx";
let s = fs.readFileSync(f, "utf8");

const anchor = [
  "  return (",
  "    <div",
  '      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/90 p-2 backdrop-blur-md sm:p-6"',
].join("\n");
if (!s.includes(anchor)) { console.error("MISS return anchor"); process.exit(2); }

const block = [
  "  const [stats, setStats] = useState<{",
  "    viewers: { id: number; fullName: string; avatarUrl: string; isVerified: boolean }[];",
  "    reactions: { emoji: string; count: number }[];",
  "    comments: { authorName: string; authorAvatar: string; content: string; at: string }[];",
  "    viewsCount: number;",
  "  } | null>(null);",
  "  const [statsOpen, setStatsOpen] = useState(false);",
  '  const [reply, setReply] = useState("");',
  "",
  "  const loadStats = () => {",
  '    api<{ viewers: { id: number; fullName: string; avatarUrl: string; isVerified: boolean }[]; reactions: { emoji: string; count: number }[]; comments: { authorName: string; authorAvatar: string; content: string; at: string }[]; viewsCount: number }>("/api/feed?action=story_stats_get&id=" + story.id)',
  "      .then((d) => setStats(d))",
  "      .catch(() => setStats(null));",
  "  };",
  "",
  "  const sendReply = () => {",
  "    const text = reply.trim();",
  "    if (!text) return;",
  '    api<{ comments: { authorName: string; authorAvatar: string; content: string; at: string }[] }>("/api/feed?action=story_comment", {',
  '      method: "POST",',
  "      body: JSON.stringify({ id: story.id, content: text }),",
  "    })",
  "      .then((d) => { setReply(\"\"); setStats((prev) => (prev ? { ...prev, comments: d.comments } : prev)); notify.success(\"Reply sent\"); })",
  "      .catch((err) => notify.error((err as Error).message));",
  "  };",
  "",
].join("\n");

s = s.replace(anchor, block + anchor);
fs.writeFileSync(f, s);
console.log("stats state inserted into StoryViewer");
