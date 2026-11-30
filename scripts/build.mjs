// Build the site into dist/: a page per contributor (dist/c/<id>/) and the
// directory (dist/index.html), from a clone of the repository (releases,
// order) and .cache/history.json (who wrote what; fetch-history.mjs).
//
//   node scripts/build.mjs [path/to/clone]        default: .cache/repo
//   CARDS_MODE=official node scripts/build.mjs    as part of the project's site
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import P from "../project.mjs";
import { model } from "./lib/model.mjs";
import { avatars } from "./lib/avatars.mjs";
import { pages } from "./lib/pages.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = join(ROOT, ".cache");
const WEB = join(ROOT, "web");
const OUT = join(ROOT, "dist");
const REPO = process.argv[2] || join(CACHE, "repo");
if (!existsSync(join(REPO, ".git")) && !existsSync(join(REPO, "HEAD"))) {
  console.error(`no clone of ${P.github} at ${REPO}; clone it (git clone --filter=blob:none) or pass its path`);
  process.exit(1);
}

const history = JSON.parse(readFileSync(join(CACHE, "history.json"), "utf8")).commits;
// reviews, issues and discussions, once a fetch of them has finished
const actFile = join(CACHE, "activity.json");
const activity = existsSync(actFile) ? JSON.parse(readFileSync(actFile, "utf8")) : null;
if (activity && !activity.complete) console.log("activity fetch incomplete; leaving reviews, issues and discussions out");
const data = model(P, REPO, history, activity && activity.complete ? activity : null);
console.log(`${data.totals.releases} releases, ${data.totals.commits} commits, ${data.totals.reviews} reviews, ${data.totals.issues} issues, ${data.totals.discussions} discussions, ${data.totals.people} contributors (${data.cards.filter((c) => !c.gh).length} without a GitHub account${data.excluded ? `, ${data.excluded} left out on request` : ""})`);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const pics = await avatars(data.cards, join(CACHE, "avatars"), join(OUT, "avatars"));
console.log(`avatars: ${pics.total - pics.failed} of ${pics.total} (${pics.fetched} fetched)`);

// assets go out as they are, and pages ask for them by a hash of their
// contents, so a rebuild is never served stale
cpSync(WEB, join(OUT, "assets"), { recursive: true });
const V = createHash("sha1")
  .update(readdirSync(WEB, { recursive: true }).sort().filter((f) => statSync(join(WEB, f)).isFile()).map((f) => readFileSync(join(WEB, f))).join(""))
  .digest("hex").slice(0, 10);

const page = pages(P, data, V);
for (const c of data.cards) {
  mkdirSync(join(OUT, "c", c.id), { recursive: true });
  writeFileSync(join(OUT, "c", c.id, "index.html"), page.card(c));
}
writeFileSync(join(OUT, "index.html"), page.directory());
// every card's address, for "someone at random" on a card page
writeFileSync(join(OUT, "c", "index.json"), JSON.stringify(data.cards.map((c) => c.id)));
writeFileSync(join(OUT, ".nojekyll"), "");
console.log(`wrote ${data.cards.length} cards and the directory to dist/ (${P.mode} mode)`);
