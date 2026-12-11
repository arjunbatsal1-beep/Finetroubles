import fs from "node:fs";

const log = [];

/* ---- 1) FlowyWidget: greet signed-in members by name, visitors warmly ---- */
{
  const f = "/tmp/orig/src/components/flowy/FlowyWidget.tsx";
  let s = fs.readFileSync(f, "utf8");
  const l = [];

  /* capture member name + whether they are new */
  if (!s.includes("memberName")) {
    s = s.replace(
      '  const [isAdmin, setIsAdmin] = useState(false);',
      '  const [isAdmin, setIsAdmin] = useState(false);\n  const [memberName, setMemberName] = useState("");\n  const [isNewMember, setIsNewMember] = useState(false);',
    );
    l.push("member state");
  }

  /* read the name + level from /api/auth?action=me */
  s = s.replace(
    /      \.then\(\(d: \{ isAdminOwner\?: boolean; user\?: \{ firstName\?: string \} \| null \}\) => \{\n        setIsAdmin\(Boolean\(d\?\.isAdminOwner\)\);\n      \}\)/,
    [
      "      .then((d: { isAdminOwner?: boolean; user?: { fullName?: string; createdAt?: string } | null }) => {",
      "        setIsAdmin(Boolean(d?.isAdminOwner));",
      "        const name = d?.user?.fullName || \"\";",
      "        if (name) {",
      "          setMemberName(name.split(\" \")[0]);",
      "          const created = d?.user?.createdAt ? new Date(d.user.createdAt).getTime() : 0;",
      "          setIsNewMember(created > 0 && Date.now() - created < 7 * 86400000);",
      "        }",
      "      })",
    ].join("\n"),
  );
  l.push("member name fetch");

  /* greeting uses the name + welcome message */
  s = s.replace(
    /      const custom = welcomeGreeting\.trim\(\);\n      const base = flowyMergedGreeting\(\);/,
    [
      "      const custom = welcomeGreeting.trim();",
      "      const base = flowyMergedGreeting(memberName || undefined, isNewMember);",
    ].join("\n"),
  );
  l.push("greeting by name");

  fs.writeFileSync(f, s);
  log.push("widget(" + l.join(",") + ")");
}

/* ---- 2) flowyBrain: new-member vs returning-member greeting ---- */
{
  const f = "/tmp/orig/src/lib/flowy/flowyBrain.ts";
  let s = fs.readFileSync(f, "utf8");
  s = s.replace(
    /export function flowyMergedGreeting\(displayName\?: string\): FlowyReply \{\n  const base = flowyGreeting\(\);\n  const who = displayName\?\.trim\(\) \? `, \$\{displayName\.trim\(\)\}` : "";/,
    [
      "export function flowyMergedGreeting(displayName?: string, isNew?: boolean): FlowyReply {",
      "  const base = flowyGreeting();",
      "  const who = displayName?.trim() ? \", \" + displayName.trim() : \"\";",
      "  const hello = isNew",
      "    ? \"Welcome to Finetroubles\" + who + \"! I\u2019m Flowy, your personal concierge — I\u2019ll show you around, help you post, shop and play, and I\u2019m here 24/7 if you get stuck.\"",
      "    : \"Welcome back\" + who + \"! Great to see you again on Finetroubles.\";",
    ].join("\n"),
  );
  s = s.replace(
    /    say: `Hello\$\{who\}! I\u2019m Flowy — now with Vanessa\u2019s engineering & customer-care brain onboard\. \$\{base\.say\}`,/,
    "    say: hello + \" I\u2019m Flowy — with Vanessa\u2019s engineering & customer-care brain onboard. \" + base.say,",
  );
  fs.writeFileSync(f, s);
  log.push("brain greeting updated");
}

console.log("GREETING FIX:", log.join(" | "));
