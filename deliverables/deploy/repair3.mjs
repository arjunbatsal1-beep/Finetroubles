import fs from "node:fs";

/* 1) ProductDetail lucide normalise */
{
  const f = "/tmp/orig/src/app/ProductDetail/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  const m = s.match(/import \{([\s\S]*?)\} from "lucide-react";/);
  if (m) {
    const names = m[1].split(",").map((x) => x.trim()).filter(Boolean);
    const uniq = [...new Set(names)];
    if (!uniq.includes("Share2")) uniq.push("Share2");
    s = s.replace(m[0], "import {\n  " + uniq.join(",\n  ") + ",\n} from \"lucide-react\";");
    fs.writeFileSync(f, s);
    console.log("PD lucide normalised (" + uniq.length + " icons)");
  }
}

/* 2) Profile: fix duplicate media-tab closing */
{
  const f = "/tmp/orig/src/app/Profile/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  const lines = s.split("\n");
  let fixed = false;
  for (let k = 0; k < lines.length; k++) {
    if (
      lines[k].trim() === ")}" &&
      lines[k + 1] && lines[k + 1].trim() === "</div>" &&
      lines[k + 2] && lines[k + 2].trim() === ")}" &&
      lines[k + 3] !== undefined && lines[k + 3].includes('tab === "saved"')
    ) {
      lines.splice(k + 1, 2);
      fs.writeFileSync(f, lines.join("\n"));
      console.log("Profile duplicate closing removed (line " + (k + 1) + ")");
      fixed = true;
      break;
    }
  }
  if (!fixed) console.log("Profile duplicate not found (may be fine)");
}

/* 3) Profile lucide normalise */
{
  const f = "/tmp/orig/src/app/Profile/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  const m = s.match(/import \{([\s\S]*?)\} from "lucide-react";/);
  if (m) {
    const names = m[1].split(",").map((x) => x.trim()).filter(Boolean);
    const uniq = [...new Set(names)];
    for (const n of ["X", "Loader2", "Image as ImageIcon", "Video as VideoIcon"]) {
      if (!uniq.includes(n)) uniq.push(n);
    }
    s = s.replace(m[0], "import {\n  " + uniq.join(",\n  ") + ",\n} from \"lucide-react\";");
    fs.writeFileSync(f, s);
    console.log("Profile lucide normalised (" + uniq.length + " icons)");
  }
}

console.log("REPAIR3 DONE");
