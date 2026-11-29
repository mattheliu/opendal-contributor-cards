// A contributor's page: the card, the contribution wall, the release
// ribbon, and the changelog everything else leads into.
(function () {
  const { data, site, esc, month, plural, behavior, pulse, tooltip, here, rove, focusOn } = UI;
  const c = data.card, releases = data.releases;
  const AREAS = site.areas;                      // [[key, label], ...]
  const LABEL = Object.fromEntries(AREAS);
  const relDate = new Map(releases.map((r) => [r.v, r.t]));
  const pic = c.pic ? `${site.root}avatars/${c.pic}` : "";
  const env = { releases, face: null, brand: site.brand, name: site.name, github: site.github };
  const full = { ...c, total: c.lines.length };

  // ------------------------------------------------------------ the card
  const stage = ODStage.mount(document.querySelector(".stage"), { card: full, env, hint: document.querySelector(".stage-hint") });
  // the one way from the card to what is behind it: a plain link under it
  const toLog = document.querySelector(".stage-more");
  toLog.addEventListener("click", (e) => { e.preventDefault(); showLog(here(toLog, "the card")); });
  const ready = Promise.all([ODCard.ready, ODCard.face(pic).then((f) => { env.face = f; })]).then(stage.redraw);

  const link = location.href.split(/[?#]/)[0];
  const save = document.querySelector(".act-save");
  if (HTMLCanvasElement.prototype.toBlob) {
    save.hidden = false;
    save.addEventListener("click", async () => { await ready; stage.save(`${site.short.toLowerCase()}-card-${c.id}.png`); });
  }
  const copy = document.querySelector(".act-copy");
  if (navigator.clipboard) {
    copy.hidden = false;
    copy.addEventListener("click", () => navigator.clipboard.writeText(link).then(() => {
      copy.textContent = "Copied";
      setTimeout(() => { copy.textContent = "Copy link"; }, 1600);
    }, () => {}));
  }
  const share = document.querySelector(".act-share");
  share.href = `https://x.com/intent/post?text=${encodeURIComponent(share.dataset.text)}&url=${encodeURIComponent(link)}`;

  // ------------------------------------------------------------ the log
  const log = document.querySelector(".log");
  const more = document.querySelector(".more");
  const chips = document.querySelector(".chips");
  const PAGE = 80;
  let kind = "all", pool = c.lines, shown = 0;
  const counts = { all: c.lines.length };
  for (const l of c.lines) counts[l.k] = (counts[l.k] || 0) + 1;
  const code = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");

  // render the pool up to `upto` lines, grouped by release
  function render(upto) {
    upto = Math.min(pool.length, upto);
    let group = log.lastElementChild;
    const frag = document.createDocumentFragment();
    for (let i = shown; i < upto; i++) {
      const l = pool[i];
      if (!group || group.dataset.v !== l.v) {
        group = document.createElement("li");
        group.dataset.v = group.id = l.v;
        const t = relDate.get(l.v);
        group.innerHTML = `<div class="log-rel"><div>${l.v === "next"
          ? `<span class="next">unreleased</span><time>on main</time>`
          : `<a href="${site.github}/releases/tag/${esc(l.v)}">${esc(l.v)}</a><time>${t ? month(t) : ""}</time>`}</div></div><ul></ul>`;
        frag.appendChild(group);
      }
      const item = document.createElement("li");
      item.dataset.i = i;
      const scope = l.s || l.ty;
      item.innerHTML = `<span>${l.b ? '<span class="bang">!</span>' : ""}${scope ? `<span class="sc">${esc(scope)}</span>` : ""}${code(l.t)}</span>`
        + (l.pr ? `<a class="pr" href="${site.github}/pull/${l.pr}">#${l.pr}</a>` : `<a class="pr" href="${site.github}/commit/${l.h}">${l.h.slice(0, 7)}</a>`);
      group.querySelector("ul").appendChild(item);
    }
    log.appendChild(frag);
    shown = upto;
    const left = pool.length - shown;
    more.hidden = left <= 0;
    more.textContent = `Show ${Math.min(left, PAGE * 3).toLocaleString("en")} more of ${left.toLocaleString("en")}`;
  }
  more.addEventListener("click", () => render(shown + PAGE * 3));

  function filter(k) {
    kind = k;
    for (const b of chips.children) b.setAttribute("aria-pressed", String(b.dataset.k === k));
    pool = k === "all" ? c.lines : c.lines.filter((l) => l.k === k);
    log.innerHTML = "";
    shown = 0;
    render(PAGE);
    wall.follow(k);
  }
  const present = [["all", "All"], ...AREAS].filter(([k]) => counts[k]);
  if (present.length > 2) {
    chips.hidden = false;
    chips.innerHTML = present.map(([k, label]) => `<button class="chip" type="button" data-k="${k}" aria-pressed="${k === "all"}">${label} <b>${counts[k].toLocaleString("en")}</b></button>`).join("");
    chips.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && b.dataset.k !== kind) filter(b.dataset.k); });
  }

  // ------------------------------------------------------ jumping around
  // Bring the first line matching `pred` into view (filtering to `kind`,
  // or back to all if it is not in the filter, and rendering as far as it
  // needs), mark it for a moment, and remember where the jump came from.
  let bar; // the way back, below; declared first so its popstate runs after ours
  window.addEventListener("popstate", () => {
    if (bar.pending) return;
    const v = decodeURIComponent(location.hash.slice(1));
    if (relDate.has(v) || v === "next") show((l) => l.v === v, { whole: true });
  });
  bar = UI.backbar(() => Math.max(480, stage.el.offsetTop + stage.el.offsetHeight * 0.8));

  function show(pred, { kind: k, whole, from, hash } = {}) {
    if (k && k !== kind) filter(k);
    let i = pool.findIndex(pred);
    if (i < 0 && kind !== "all") { filter("all"); i = pool.findIndex(pred); }
    if (i < 0) return false;
    if (i >= shown) render(i + PAGE);
    const item = log.querySelector(`li[data-i="${i}"]`);
    const el = whole ? item.closest(".log > li") : item;
    el.scrollIntoView({ behavior: behavior(), block: whole ? "start" : "center" });
    focusOn(el);
    pulse(el, "hit", 2200);
    bar.leave(from, "#" + (hash || pool[i].v));
    return true;
  }
  function showLog(from) {
    if (kind !== "all") filter("all");
    document.getElementById("changelog").scrollIntoView({ behavior: behavior(), block: "start" });
    focusOn(document.querySelector("#changelog h2"));
    bar.leave(from, "#changelog");
    return true;
  }

  // ------------------------------------------------------ release ribbon
  // every release the project has cut; theirs are links into the log
  const per = new Map();
  for (const l of c.lines) per.set(l.v, (per.get(l.v) || 0) + 1);
  const ribbon = document.querySelector(".ribbon");
  if (releases.length) {
    const mine = new Set(c.rel), first = c.rel.length ? Math.min(...c.rel) : -1;
    const changes = (r) => plural(per.get(r.v) || 0, "change");
    ribbon.innerHTML = `<div class="rb-bars">${releases.map((r, i) => mine.has(i)
      ? `<a class="on${i === first ? " first" : ""}" href="#${esc(r.v)}" data-i="${i}" data-tip aria-label="${esc(r.v)}, ${changes(r)}"></a>`
      : `<i data-i="${i}" data-tip></i>`).join("")}</div>
      <div class="rb-axis"><span>${releases[0].v} · ${month(releases[0].t)}</span><span class="rb-key">first release · ${c.n} of ${releases.length}</span><span>${releases[releases.length - 1].v} · ${month(releases[releases.length - 1].t)}</span></div>`;
    // one tab stop, starting at their latest release; arrows step through theirs
    rove(ribbon, "a[data-i]", { start: (all) => all[all.length - 1] });
    tooltip(ribbon, (el) => {
      const r = releases[+el.dataset.i];
      return `${r.v} <span>· ${month(r.t)}</span> ${per.has(r.v) ? `· ${changes(r)}` : "<span>· not credited</span>"}`;
    });
    ribbon.addEventListener("click", (e) => {
      const a = e.target.closest("a[data-i]");
      if (!a) return;
      e.preventDefault();
      const v = releases[+a.dataset.i].v;
      show((l) => l.v === v, { whole: true, from: here(a, "releases"), hash: v });
    });
  }

  // ---------------------------------------------------- contribution wall
  // months across, areas down; each cell how much landed there that month,
  // in steps of ink. A cell leads to those changes; an area filters to it.
  const wall = (function (host) {
    const ym = (t) => { const d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
    const m0 = Math.min(ym(data.totals.first || c.since.t), ...c.lines.map((l) => ym(l.d)));
    const cols = ym(data.totals.lastCommit) - m0 + 1;
    const rows = AREAS.filter(([k]) => counts[k]);
    const cells = new Map();
    let max = 1;
    for (const l of c.lines) {
      const key = `${l.k}:${ym(l.d) - m0}`;
      cells.set(key, (cells.get(key) || 0) + 1);
      max = Math.max(max, cells.get(key));
    }
    const step = (n) => Math.max(1, Math.min(4, Math.ceil((4 * Math.log1p(n)) / Math.log1p(max))));
    const when = (m) => month(Date.UTC(Math.floor((m + m0) / 12), (m + m0) % 12, 1) / 1000);
    let html = `<div class="wall-grid" style="--cols:${cols};--rows:${rows.length}">`;
    for (const [k, label] of rows) {
      html += `<button type="button" class="wall-row" data-k="${k}">${label}</button>`;
      for (let m = 0; m < cols; m++) {
        const n = cells.get(`${k}:${m}`);
        html += n ? `<a class="w${step(n)}" href="#changelog" data-k="${k}" data-m="${m}" data-n="${n}" data-tip aria-label="${label}, ${when(m)}: ${plural(n, "change")}"></a>` : "<i></i>";
      }
    }
    html += `<span></span>`;
    for (let m = 0; m < cols; m++) {
      const mo = (m + m0) % 12;
      if (mo === 0 || m === 0) html += `<span class="wall-year" style="grid-column:${m + 2} / span ${Math.min(12 - mo, cols - m)}">${Math.floor((m + m0) / 12)}</span>`;
    }
    host.innerHTML = html + `</div><div class="wall-legend"><span>Less</span>${[0, 1, 2, 3, 4].map((i) => `<i class="w${i}"></i>`).join("")}<span>More</span></div>`;
    requestAnimationFrame(() => { host.scrollLeft = host.scrollWidth; }); // narrow screens: start at the latest months
    tooltip(host, (el) => `${when(+el.dataset.m)} <span>·</span> ${LABEL[el.dataset.k]} <span>·</span> ${plural(+el.dataset.n, "change")}`);
    // one tab stop for the whole wall, starting at the latest month; arrows move by month and area
    const rowOf = Object.fromEntries(rows.map(([k], i) => [k, i]));
    rove(host, "a[data-m]", { pos: (el) => [rowOf[el.dataset.k], +el.dataset.m], start: (all) => all.reduce((a, b) => (+b.dataset.m > +a.dataset.m ? b : a)) });
    host.addEventListener("click", (e) => {
      const a = e.target.closest("a[data-m]"), row = e.target.closest(".wall-row");
      if (a) {
        e.preventDefault();
        for (const s of host.querySelectorAll("a.sel")) s.classList.remove("sel");
        a.classList.add("sel");
        const k = a.dataset.k, m = +a.dataset.m;
        show((l) => l.k === k && ym(l.d) - m0 === m, { kind: k, from: here(a, "the wall") });
      } else if (row) {
        const from = here(row, "the wall");
        filter(kind === row.dataset.k ? "all" : row.dataset.k);
        showLog(from);
      }
    });
    return {
      // the wall follows the log's filter: other areas step back
      follow(k) {
        for (const r of host.querySelectorAll(".wall-row")) r.setAttribute("aria-pressed", String(r.dataset.k === k));
        for (const a of host.querySelectorAll("a[data-k]")) a.classList.toggle("dim", k !== "all" && a.dataset.k !== k);
      },
    };
  })(document.querySelector(".wall"));

  render(PAGE);
  // a link to a release (#v0.53.2) opens on it
  const want = decodeURIComponent(location.hash.slice(1));
  if (relDate.has(want) || want === "next") requestAnimationFrame(() => show((l) => l.v === want, { whole: true }));
})();
