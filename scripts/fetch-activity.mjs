// Pull the contributions that are not commits: reviews on merged pull
// requests, issues, and discussions (who started each, whose answer was
// accepted), from GitHub's GraphQL API into .cache/activity.json.
//
//   node scripts/fetch-activity.mjs
//
// Each collection is read newest-updated first; a re-run stops at what it
// has already seen (with two days' overlap), so a daily run costs a few
// requests. If the API budget runs low mid-way, it saves what it has and
// marks the cache incomplete; the build ignores activity until a run
// finishes. Uses $GITHUB_TOKEN, or the token of a signed-in `gh`.
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import P from "../project.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, ".cache", "activity.json");
const token = process.env.GITHUB_TOKEN || execSync("gh auth token", { encoding: "utf8" }).trim();
const WHO = "login avatarUrl ... on User { name }";

const COLLECTIONS = {
  prs: {
    field: "pullRequests(states: MERGED, first: 50, after: $cursor, orderBy: {field: UPDATED_AT, direction: DESC})",
    node: `number title updatedAt mergedAt mergeCommit { oid } author { login }
           latestReviews(first: 10) { nodes { state submittedAt author { ${WHO} } } }`,
    keep: (n) => ({
      title: n.title, merged: n.mergedAt, merge: n.mergeCommit && n.mergeCommit.oid, author: n.author && n.author.login,
      reviews: n.latestReviews.nodes.filter((r) => r.author && r.state !== "PENDING").map((r) => ({ at: r.submittedAt, state: r.state, who: who(r.author) })),
    }),
  },
  issues: {
    field: "issues(first: 100, after: $cursor, orderBy: {field: UPDATED_AT, direction: DESC})",
    node: `number title updatedAt createdAt state stateReason author { ${WHO} } labels(first: 10) { nodes { name } }`,
    keep: (n) => ({ title: n.title, at: n.createdAt, state: n.state, reason: n.stateReason, labels: n.labels.nodes.map((l) => l.name.toLowerCase()), who: n.author && who(n.author) }),
  },
  discussions: {
    field: "discussions(first: 100, after: $cursor, orderBy: {field: UPDATED_AT, direction: DESC})",
    node: `number title updatedAt createdAt category { name } author { ${WHO} } answer { createdAt author { ${WHO} } }`,
    keep: (n) => ({
      title: n.title, at: n.createdAt, category: n.category && n.category.name, who: n.author && who(n.author),
      answer: n.answer && n.answer.author ? { at: n.answer.createdAt, who: who(n.answer.author) } : null,
    }),
  },
};
function who(a) { return { login: a.login, name: a.name || null, avatar: a.avatarUrl || null }; }

async function query(field, node, cursor) {
  const q = `query($owner: String!, $name: String!, $cursor: String) {
    repository(owner: $owner, name: $name) { c: ${field} { pageInfo { hasNextPage endCursor } nodes { ${node} } } }
    rateLimit { remaining }
  }`;
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "contributor-cards" },
      body: JSON.stringify({ query: q, variables: { owner: P.owner, name: P.repo, cursor } }),
    });
    if (res.ok) {
      const j = await res.json();
      if (!j.errors) return { page: j.data.repository.c, remaining: j.data.rateLimit.remaining };
      console.error("graphql errors:", JSON.stringify(j.errors).slice(0, 300));
    } else console.error("http", res.status);
    await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
  }
  throw new Error("GitHub API kept failing");
}

const cache = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
// only trust the last run's cut-off if that run finished
const since = cache.complete && cache.fetchedAt ? Date.parse(cache.fetchedAt) - 2 * 86400e3 : 0;
const started = new Date().toISOString();
let complete = true;

for (const [key, spec] of Object.entries(COLLECTIONS)) {
  const store = (cache[key] = cache[key] || {});
  let cursor = null, seen = 0;
  for (;;) {
    const { page, remaining } = await query(spec.field, spec.node, cursor);
    let older = false;
    for (const n of page.nodes) {
      if (Date.parse(n.updatedAt) < since) { older = true; break; }
      store[n.number] = spec.keep(n);
      seen++;
    }
    process.stdout.write(`\r${key}: ${seen}`);
    if (older || !page.pageInfo.hasNextPage) break;
    if (remaining < 30) { complete = false; console.error(`\nAPI budget low (${remaining}); stopping, the next run starts over`); break; }
    cursor = page.pageInfo.endCursor;
  }
  process.stdout.write(`  (${Object.keys(store).length} cached)\n`);
  if (!complete) break;
}

cache.complete = complete;
if (complete) cache.fetchedAt = started;
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(cache));
console.log(complete ? `activity complete -> ${OUT}` : "activity incomplete; the build will leave it out");
