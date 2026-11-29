// From a clone of the repository and the commit history GitHub knows (see
// fetch-history.mjs) to the contributors: who they are, in what order they
// arrived, what they landed, in which releases. Project specifics (which
// tags are releases, how a scope maps to an area, what titles mean) come
// from the project config; nothing here is about one project.
import { execFileSync } from "node:child_process";

export function model(P, repo, history) {
  const git = (...args) => execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", maxBuffer: 1 << 28 });

  // ---------------------------------------------------------------- releases
  // A commit is credited to the first release, in version order, that
  // contains it. A tag cut long after the version that follows it is not a
  // release of this line; left in, it would swallow everything in between.
  const tagDate = new Map(
    git("for-each-ref", "--format=%(refname:short) %(creatordate:unix)", "refs/tags")
      .trim().split("\n").map((l) => { const [t, d] = l.split(" "); return [t, Number(d)]; })
  );
  const version = (t) => t.match(/\d+/g).map(Number);
  const byVersion = (a, b) => {
    const x = version(a), y = version(b);
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
    return 0;
  };
  const tags = [...tagDate.keys()].filter((t) => P.releaseTag.test(t)).sort(byVersion)
    .filter((t, i, all) => i === all.length - 1 || tagDate.get(t) <= tagDate.get(all[i + 1]) + 3 * 86400);
  const releaseOf = new Map();
  for (const t of tags) for (const sha of git("rev-list", t).split("\n")) if (sha && !releaseOf.has(sha)) releaseOf.set(sha, t);
  const relIndex = new Map(tags.map((t, i) => [t, i]));
  const order = new Map(git("rev-list", "--reverse", "HEAD").trim().split("\n").map((s, i) => [s, i]));
  // GitHub cuts long headlines short; git has them whole
  const subject = new Map(git("log", "--format=%H%x00%s", "HEAD").split("\n").filter(Boolean).map((l) => l.split("\0")));
  const commits = history.filter((c) => order.has(c.oid));

  // -------------------------------------------------------------- identities
  // GitHub ties most authors to an account. For the rest: a noreply address
  // names its account; a name only one account also commits under is that
  // account's; anyone else is kept, by name, without an account.
  const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  const slug = (s) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
  const known = new Map();
  for (const c of commits) for (const a of c.authors) {
    if (!a.login || P.bots.test(a.login)) continue;
    for (const k of [a.login, a.name, a.uname]) if (k) {
      const key = norm(k);
      if (!known.has(key)) known.set(key, new Set());
      known.get(key).add(a.login);
    }
  }
  function who(a) {
    if (a.login) return P.bots.test(a.login) ? null : { login: a.login, linked: true };
    if (!a.name || P.bots.test(a.name) || P.junkName.test(a.name.trim()) || P.junkEmail.test(a.email || "")) return null;
    const noreply = (a.email || "").match(/^(?:\d+\+)?([^@]+)@users\.noreply\.github\.com$/i);
    if (noreply) return { login: noreply[1], linked: true };
    const same = known.get(norm(a.name));
    if (same && same.size === 1) return { login: [...same][0], linked: true };
    const name = a.name.includes("@") ? a.name.split("@")[0] : a.name.trim();
    return { login: name, id: slug(name), linked: false };
  }

  // ------------------------------------------------------------------ people
  const people = new Map();
  for (const c of commits) {
    const msg = parse(subject.get(c.oid) || c.head);
    const o = order.get(c.oid);
    const when = Math.floor(Date.parse(c.date) / 1000);
    const seen = new Set();
    c.authors.forEach((a, pos) => {
      const r = who(a);
      if (!r) return;
      const id = r.id || r.login.toLowerCase();
      if (seen.has(id)) return;
      seen.add(id);
      let p = people.get(id);
      if (!p) people.set(id, (p = { id, login: r.login, linked: r.linked, name: null, names: new Map(), avatar: null, first: [Infinity, 0], commits: [] }));
      if (r.linked && !p.linked) Object.assign(p, { linked: true, login: r.login });
      if (r.linked && a.uname) p.name = a.uname;
      if (r.linked && a.avatar) p.avatar = a.avatar;
      if (a.name) p.names.set(a.name, (p.names.get(a.name) || 0) + 1);
      if (o < p.first[0] || (o === p.first[0] && pos < p.first[1])) p.first = [o, pos];
      p.commits.push({ o, oid: c.oid, when, rel: releaseOf.get(c.oid) || null, ...msg, area: P.area(msg.type, msg.scope, msg.subject) });
    });
  }

  // a title from where their changes landed: what they did, never a rank
  function title(areas) {
    const total = Object.values(areas).reduce((a, b) => a + b, 0);
    const ranked = Object.entries(areas).sort((a, b) => b[1] - a[1]);
    const broad = ranked.filter(([, v]) => v / total >= 0.08).length;
    const polymath = total >= 20 && ranked[0][1] / total < 0.4 && broad >= 4;
    const key = polymath ? "polymath" : ranked[0][0];
    return { key, title: polymath ? P.polymath : P.areas.find((x) => x.key === key).role };
  }

  const cards = [...people.values()]
    .sort((a, b) => a.first[0] - b.first[0] || a.first[1] - b.first[1])
    .map((p, i) => {
      p.commits.sort((a, b) => b.o - a.o);
      const rels = [...new Set(p.commits.map((c) => c.rel).filter(Boolean))].sort(byVersion);
      const areas = {}, places = new Map();
      for (const c of p.commits) {
        areas[c.area] = (areas[c.area] || 0) + 1;
        const pl = P.place(c.scope);
        if (pl) places.set(pl, (places.get(pl) || 0) + 1);
      }
      const t = title(areas);
      const oldest = p.commits[p.commits.length - 1];
      const usual = [...p.names.entries()].sort((a, b) => b[1] - a[1])[0];
      return {
        id: p.id,
        login: p.login,
        gh: p.linked ? 1 : 0,
        name: p.name || (usual && usual[0]) || p.login,
        no: i + 1,
        avatar: p.avatar || (p.linked ? `https://avatars.githubusercontent.com/${encodeURIComponent(p.login)}` : ""),
        role: t.title,
        rk: t.key,
        n: rels.length,
        c: p.commits.length,
        since: { v: oldest.rel || "next", t: oldest.when },
        last: p.commits[0].when,
        rel: rels.map((r) => relIndex.get(r)),
        areas,
        places: [...places.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6),
        lines: p.commits.map((c) => ({
          v: c.rel || "next", s: c.scope || "", ty: c.type || "", t: c.subject, pr: c.pr,
          k: c.area, b: c.breaking ? 1 : 0, h: c.oid.slice(0, 10), d: c.when,
        })),
      };
    });

  // numbers are given before anyone is left out, so they never shift
  const excluded = new Set((P.exclude || []).map((x) => x.toLowerCase()));
  const kept = cards.filter((c) => !excluded.has(c.id) && !excluded.has(c.login.toLowerCase()));

  const releases = tags.map((t) => ({ v: t, t: tagDate.get(t) }));
  const totals = {
    people: kept.length,
    commits: commits.length,
    releases: tags.length,
    first: tags.length ? tagDate.get(tags[0]) : 0,
    lastCommit: Math.max(...commits.map((c) => Math.floor(Date.parse(c.date) / 1000))),
  };
  return { cards: kept, releases, totals, excluded: cards.length - kept.length };
}

// a conventional-commit headline: "type(scope)!: subject (#123)"
export function parse(head) {
  let h = head.trim(), pr = null;
  const p = h.match(/\s*\(#(\d+)\)\s*$/);
  if (p) { pr = Number(p[1]); h = h.slice(0, p.index); }
  const m = h.match(/^([A-Za-z]+)(?:\(([^)]*)\))?(!)?:\s*(.*)$/);
  if (!m) return { type: null, scope: null, subject: h, pr, breaking: false };
  return { type: m[1], scope: m[2] ? m[2].trim() : null, subject: m[4], pr, breaking: !!m[3] };
}
