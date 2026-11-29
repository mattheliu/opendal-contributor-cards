// Pull the full commit history of the project's default branch from GitHub's
// GraphQL API, with each commit's authors (co-authors included) resolved to
// GitHub users. Incremental: re-runs stop at the first commit already cached.
//
//   node scripts/fetch-history.mjs            -> .cache/history.json
//
// Uses $GITHUB_TOKEN, or the token of a signed-in `gh`.
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import P from "../project.mjs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, ".cache", "history.json");
const OWNER = P.owner, NAME = P.repo;

const token = process.env.GITHUB_TOKEN || execSync("gh auth token", { encoding: "utf8" }).trim();

const QUERY = `
query($owner: String!, $name: String!, $cursor: String) {
  repository(owner: $owner, name: $name) {
    defaultBranchRef {
      target {
        ... on Commit {
          history(first: 100, after: $cursor) {
            totalCount
            pageInfo { hasNextPage endCursor }
            nodes {
              oid
              committedDate
              messageHeadline
              authors(first: 10) {
                nodes { name email user { login name avatarUrl twitterUsername } }
              }
            }
          }
        }
      }
    }
  }
}`;

async function page(cursor) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "contributor-cards" },
      body: JSON.stringify({ query: QUERY, variables: { owner: OWNER, name: NAME, cursor } }),
    });
    if (res.ok) {
      const j = await res.json();
      if (!j.errors) return j.data.repository.defaultBranchRef.target.history;
      console.error("graphql errors:", JSON.stringify(j.errors).slice(0, 300));
    } else {
      console.error("http", res.status, (await res.text()).slice(0, 200));
    }
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
  }
  throw new Error("GitHub API kept failing");
}

const cache = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : { commits: [] };
const known = new Set(cache.commits.map((c) => c.oid));
const fresh = [];
let cursor = null, total = 0, n = 0, done = false;

while (!done) {
  const h = await page(cursor);
  total = h.totalCount;
  for (const c of h.nodes) {
    if (known.has(c.oid)) { done = true; break; }
    fresh.push({
      oid: c.oid,
      date: c.committedDate,
      head: c.messageHeadline,
      authors: c.authors.nodes.map((a) => ({
        name: a.name, email: a.email,
        login: a.user?.login || null,
        uname: a.user?.name || null,
        avatar: a.user?.avatarUrl || null,
        x: a.user?.twitterUsername || null,
      })),
    });
  }
  n += h.nodes.length;
  process.stdout.write(`\r${n} / ${total}`);
  if (!h.pageInfo.hasNextPage) done = true;
  cursor = h.pageInfo.endCursor;
}

cache.commits = fresh.concat(cache.commits);
cache.fetchedAt = new Date().toISOString();
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(cache));
console.log(`\n${fresh.length} new, ${cache.commits.length} cached -> ${OUT}`);
