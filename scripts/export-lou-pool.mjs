// Exports the reviewed question files (docs/lou_questions/1..7) to data/rules/lou_pool.json.
// Questions whose answer options cannot be derived from their stated Type go to
// data/rules/lou_pool.pending.json instead, so nothing is invented and nothing is lost.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Hand-written answer options (draft, awaiting Cory) for tap questions the Type line cannot fix.
const extra = JSON.parse(readFileSync("data/rules/lou_pool_options.json", "utf8"));
// Category tags for "what we learn" counts (draft, awaiting Cory). Never free text (L18).
const tags = JSON.parse(readFileSync("data/rules/lou_pool_tags.json", "utf8"));
// Follow-ups: which question opens which, and on which answers (draft, awaiting Cory).
const links = JSON.parse(readFileSync("data/rules/lou_pool_links.json", "utf8"));

const dir = "docs/lou_questions";
const AREAS = ["start", "agreed", "why", "who", "done", "building", "since"];
const TIERS = [["Always", 0], ["Quick", 1], ["10 minutes", 2], ["Take your time", 3]];

const files = readdirSync(dir).filter((f) => /^[1-7] /.test(f)).sort();
const pool = [];
const pending = [];

for (const f of files) {
  const area = AREAS[Number(f[0]) - 1];
  const sections = readFileSync(join(dir, f), "utf8").split(/^## \d+\. \(/m).slice(1);
  let order = 0;
  for (const sec of sections) {
    const [head, ...rest] = sec.split("\n");
    const id = head.match(/^([a-z0-9]+)\)/)[1];
    if (/CUT/.test(head)) continue;
    const lines = rest.join("\n");
    const text = lines.split(/\n- /)[0].trim();
    const type = (lines.match(/^- Type: (.*)$/m) ?? [])[1] ?? "";
    const asked = (lines.match(/^- Asked in: (.*)$/m) ?? [])[1] ?? "";
    const source = (lines.match(/^- Source: (.*)$/m) ?? [])[1] ?? "draft";
    const tier = (TIERS.find(([k]) => asked.startsWith(k)) ?? [null, null])[1];
    order += 1;
    const base = { id, area, order, tier, text, learns: tags[id] ?? [], ...(links[id] ? { opens: links[id].opens, opens_when: links[id].when } : {}), why_group: area, source };

    let kind, options;
    if (/^typed|^optional, can skip|^month and year/.test(type)) kind = "typed";
    else if (/^Lou says/.test(type)) { kind = "tap"; options = ["OK"]; }
    else if (/^yes \/|^better \/ same/.test(type)) {
      kind = "tap";
      options = type.replace(/, then typed.*$/, "").split(" / ").map((s) => s.trim());
    } else if (extra[id]) {
      kind = "tap";
      options = extra[id].options;
      if (extra[id].multi) base.multi = true;
    } else { pending.push({ id, area, type, tier, text, reason: "choices come from the case, not a fixed list" }); continue; }
    pool.push(options ? { ...base, kind, options } : { ...base, kind });
  }
}
writeFileSync("data/rules/lou_pool.json", JSON.stringify(pool, null, 2) + "\n");
writeFileSync("data/rules/lou_pool.pending.json", JSON.stringify(pending, null, 2) + "\n");
console.log(`exported ${pool.length}; pending options ${pending.length}`);
