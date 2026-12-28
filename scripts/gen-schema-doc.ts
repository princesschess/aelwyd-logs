/** Regenerates docs/data-schema.md from src/lib/schema.ts. Run: npm run docs:schema */
import { writeFileSync, mkdirSync } from "node:fs";
import { TYPES, TYPE_ORDER } from "../src/lib/schema";

const lines: string[] = [
  "# Sara data schema",
  "",
  "_Generated from `src/lib/schema.ts` by `npm run docs:schema`. Don't edit by hand._",
  "",
  "Every record has: `id` (string, unique), `type`, `title`, `createdAt` and `updatedAt` (ISO timestamps).",
  "Field kinds: `date` = `YYYY-MM-DD`, `time` = `HH:MM`, `money`/`number` = number, `ref` = id of another record, `tags` = array of strings, `bool` = true/false.",
  "",
];

for (const id of TYPE_ORDER) {
  const t = TYPES[id];
  lines.push(`## \`${id}\`: ${t.label} ${t.icon}`, "", `\`title\` is shown as "${t.titleLabel}".`, "", "| field | label | kind | notes |", "|---|---|---|---|");
  for (const f of t.fields) {
    const notes = [f.options ? `one of: ${f.options.map((o) => `\`${o}\``).join(", ")}` : "", f.refType ? `id of a \`${f.refType}\`` : "", f.placeholder || ""].filter(Boolean).join("; ");
    lines.push(`| \`${f.key}\` | ${f.label} | ${f.kind} | ${notes} |`);
  }
  lines.push("");
}

mkdirSync("docs", { recursive: true });
writeFileSync("docs/data-schema.md", lines.join("\n"));
console.log("Wrote docs/data-schema.md");
