import fs from "node:fs";

const f = "/tmp/orig/src/app/GameCenter/page.tsx";
let s = fs.readFileSync(f, "utf8");

const names = ["useState", "Trophy", "Flame", "Gamepad2", "Users", "Coins", "Puzzle", "Grid3x3", "Brain", "Sparkles", "Swords", "ArrowRight", "Star", "Crown", "Plane", "Crosshair", "Zap", "Send", "Download"];

const shellIdx = s.indexOf('import { AppShell, PageHeader } from "@/components/AppShell";');
if (shellIdx < 0) { console.error("MISS shell import"); process.exit(3); }

const rebuilt =
  '"use client";\n\n' +
  'import { useState } from "react";\n' +
  'import Link from "next/link";\n' +
  'import { useQuery } from "@tanstack/react-query";\n' +
  'import { motion } from "framer-motion";\n' +
  'import {\n  ' + names.slice(1).join(",\n  ") + ',\n} from "lucide-react";\n\n';

s = rebuilt + s.slice(shellIdx);
fs.writeFileSync(f, s);
console.log("GameCenter imports rebuilt with", names.length - 1, "icons");
