// The HTML: a page per contributor and the directory. The pages carry their
// data as JSON; the scripts in web/ draw the rest.
//
// In "community" mode the project is named in plain type and its logo is
// never shown, the page says it is unofficial, and it links to the official
// site rather than copying its navigation (ASF trademark policy). In
// "official" mode it is a part of the project's own website.

const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const json = (o) => JSON.stringify(o).replace(/</g, "\\u003c");
const pad = (n) => String(n).padStart(4, "0");
const plural = (n, w) => `${n.toLocaleString("en")} ${w}${n === 1 ? "" : "s"}`;

const ICON_GH = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2 0-.3-.5-1.5.2-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.7 18.3 5 18.3 5c.7 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3"/></svg>`;
const ICON_THEME = `<svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg><svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.2 8.2 0 1 0 10.6 10.6Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>`;
const ICON_PAUSE = `<svg class="i-pause" viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4.5v11M13 4.5v11" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><svg class="i-play" viewBox="0 0 20 20" aria-hidden="true"><path d="M6.5 4.5v11l9-5.5z" fill="currentColor"/></svg>`;
const ICON_SHUFFLE = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 6h3.5c2 0 3 1 4.2 3.2l.6 1.2C12.5 12.8 13.5 14 15.6 14H17M3 14h3.5c1.4 0 2.3-.5 3.1-1.5M12.3 7.4C13.1 6.5 14 6 15.6 6H17m-2-2 2 2-2 2m0 4 2 2-2 2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CHEVRON = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d === "prev" ? "M14.5 5.5 8 12l6.5 6.5" : "M9.5 5.5 16 12l-6.5 6.5"}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
// the theme is set before first paint; the key is Docusaurus' own, so a
// choice made on the project's website carries over
const THEME = `<script>(()=>{let m=null;try{m=localStorage.getItem("theme")}catch{}const q=matchMedia("(prefers-color-scheme: dark)");const a=()=>{document.documentElement.dataset.theme=m||(q.matches?"dark":"light")};q.addEventListener("change",()=>{if(!m)a()});a()})();</script>`;

// the card is drawn on canvas; this is what it shows, in words
function cardText(c) {
  const places = c.places.map((p) => p[0]);
  return `Front: ${c.name}, contributor No. ${pad(c.no)}, ${c.role}. ${summary(c)}.`
    + (places.length ? ` Back: shaped ${places.join(", ")}; latest change: ${c.lines[0].s ? c.lines[0].s + ": " : ""}${c.lines[0].t}.` : "");
}

// what someone did, in words: "landed 255 commits, reviewed 314 pull
// requests and opened 43 issues; credited in 46 releases since v0.29.0"
function summary(c) {
  const did = [
    c.c && `landed ${plural(c.c, "commit")}`,
    c.r && `reviewed ${plural(c.r, "pull request")}`,
    c.i && `opened ${plural(c.i, "issue")}`,
    c.q && `took part in ${plural(c.q, "discussion")}`,
  ].filter(Boolean);
  const list = did.length > 1 ? `${did.slice(0, -1).join(", ")} and ${did[did.length - 1]}` : did[0];
  const since = new Date(c.since.t * 1000).toLocaleString("en", { month: "short", year: "numeric", timeZone: "UTC" });
  const tail = c.n ? `credited in ${plural(c.n, "release")} since ${c.since.v}` : `since ${since}`;
  return `${list[0].toUpperCase()}${list.slice(1)}; ${tail}`;
}

export function pages(P, { cards, releases, totals }, V) {
  const official = P.mode === "official";
  const asset = (root, f) => `${root}assets/${f}?v=${V}`;

  const head = (root, title, desc) => `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="color-scheme" content="light dark">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<link rel="icon" href="${root}assets/favicon.ico">
${THEME}
<link rel="stylesheet" href="${asset(root, "site.css")}">`;

  // `back` is where "Contributors" returns to: the directory, at this card's row
  const skip = `<a class="skip" href="#main">Skip to content</a>`;
  const nav = (root, back = root) => `${skip}
<nav class="nav${official ? "" : " is-community"}" aria-label="Main">
  <div class="odl-container nav-inner">
    ${official
      ? `<a class="nav-brand" href="${P.website}/" aria-label="${esc(P.name)}"><span class="wm" aria-hidden="true"></span></a>`
      : `<a class="nav-brand nav-brand-text" href="${back}"><span>${esc(P.name)}</span> <span class="nav-tag">Contributors · unofficial</span></a>`}
    <div class="nav-links">
      ${official
        ? `<a href="${P.website}/docs/">Docs</a><a href="${P.website}/services">Services</a><a href="${P.website}/blog">Blog</a><a href="${P.website}/community/">Community</a><a href="${back}" aria-current="page">Contributors</a>`
        : `<a href="${back}" aria-current="page">Contributors</a><a href="${P.website}/">${esc(P.website.replace(/^https?:\/\//, ""))} ↗</a>`}
    </div>
    <div class="nav-tools">
      <a class="icon-btn" href="${P.github}" aria-label="GitHub repository">${ICON_GH}</a>
      <button class="icon-btn theme" type="button" aria-label="Switch between dark and light mode">${ICON_THEME}</button>
    </div>
  </div>
</nav>`;

  const foot = `<footer class="foot">
  <div class="odl-container foot-inner">
    <p>Drawn from the public history of <a href="${P.github}">${esc(P.owner)}/${esc(P.repo)}</a>: ${plural(totals.commits, "commit")}, ${plural(totals.reviews, "review")}, ${plural(totals.issues, "issue")} and ${plural(totals.releases, "release")}, as of ${new Date().toISOString().slice(0, 10)}.${official ? "" : ` An unofficial community page, not affiliated with or endorsed by the Apache Software Foundation or the ${esc(P.name)} project.`}</p>
    <p>Don't want a card here? <a href="${P.removal}">Ask to have yours removed</a>; it goes in the next build.</p>
    <p>${esc(P.name)}, ${esc(P.short)}, Apache, the Apache feather and the ${esc(P.name)} project logo are either registered trademarks or trademarks of the Apache Software Foundation.</p>
  </div>
</footer>`;

  // what the scripts need about the site itself
  const site = (root) => ({ root, brand: official ? "logo" : "text", name: P.name, short: P.short, github: P.github, areas: P.areas.map(({ key, label }) => [key, label]), kinds: P.kinds.map(({ key, label }) => [key, label]) });

  // the cards before and after, by number (arrival, not rank), wrapping round
  const at = new Map(cards.map((c, i) => [c.id, i]));
  const brief = (c) => ({ id: c.id, no: c.no, name: c.name });
  const neighbour = (dir, n) => `<a class="flip-nav is-${dir}" href="../${encodeURIComponent(n.id)}/" data-dir="${dir}" aria-label="${dir === "prev" ? "Previous" : "Next"} card: No. ${pad(n.no)}, ${esc(n.name)}"><span class="flip-nav-icon">${CHEVRON(dir)}</span><span class="flip-nav-no">No. ${pad(n.no)}</span></a>`;

  function card(c) {
    const root = "../../";
    const i = at.get(c.id);
    const near = { prev: brief(cards[(i - 1 + cards.length) % cards.length]), next: brief(cards[(i + 1) % cards.length]) };
    const desc = `${c.role}. ${summary(c)}.`;
    const share = `I'm ${P.name} contributor No. ${pad(c.no)}: ${c.role}.`;
    return `<!doctype html>
<html lang="en">
<head>
${head(root, `${c.name} · ${P.name} contributor No. ${pad(c.no)}`, desc)}
<link rel="stylesheet" href="${asset(root, "card.css")}">
</head>
<body>
${nav(root, `${root}#${encodeURIComponent(c.id)}`)}
<main id="main">
  <div class="stage-wrap">
    <div class="grid-wash odl-grid-bg" aria-hidden="true"></div>
    <div class="odl-container">
      <div class="stage" hidden>
        <div class="stage-row">
        ${neighbour("prev", near.prev)}
        <button class="card3d" type="button" aria-label="${esc(c.name)}'s contributor card. Turn it over" aria-pressed="false" aria-describedby="card-text">
          <span class="card3d-shadow" aria-hidden="true"></span>
          <span class="card3d-body">
            ${["front", "back"].map((s) => `<span class="card3d-face is-${s}"><canvas class="l-base" aria-hidden="true"></canvas><canvas class="l-topo" aria-hidden="true"></canvas><canvas class="l-ink" aria-hidden="true"></canvas><span class="card3d-shade"></span><span class="card3d-gloss"></span></span>`).join("")}
            <span class="card3d-rim is-left"></span><span class="card3d-rim is-right"></span>
          </span>
        </button>
        ${neighbour("next", near.next)}
        </div>
        <div class="stage-foot">
          <p class="stage-hint" aria-live="polite"></p>
          <button class="stage-random" type="button">${ICON_SHUFFLE}<span>Someone at random</span></button>
          ${c.lines.length
            ? `<a class="stage-more" href="#changelog">See all ${plural(c.lines.length, "change")} <span aria-hidden="true">↓</span></a>`
            : `<a class="stage-more" href="#activity">See all ${plural(c.acts.length, "contribution")} <span aria-hidden="true">↓</span></a>`}
        </div>
        <div class="sr-only" id="card-text">${esc(cardText(c))}</div>
      </div>
      <div class="acts">
        <button class="btn btn-primary act-save" type="button" hidden>Save image</button>
        <button class="btn btn-secondary act-copy" type="button" hidden>Copy link</button>
        <a class="btn btn-secondary act-share" href="https://x.com/intent/post?text=${encodeURIComponent(share)}" data-text="${esc(share)}" target="_blank" rel="noopener">Share on X</a>
      </div>
    </div>
  </div>

  <section class="section">
    <div class="odl-container odl-narrow who">
      <div>
        <span class="odl-eyebrow">Contributor No. ${pad(c.no)}</span>
        <h1>${c.gh ? `<a href="https://github.com/${esc(c.login)}">${esc(c.name)}</a>` : esc(c.name)}</h1>
        <p class="lede"><b>${esc(c.role)}.</b> ${esc(summary(c))}.</p>
      </div>
      <dl class="stats">
        <div><dt>Commits</dt><dd>${c.c.toLocaleString("en")}</dd></div>
        <div><dt>Reviews</dt><dd>${c.r.toLocaleString("en")}</dd></div>
        <div><dt>Issues</dt><dd>${c.i.toLocaleString("en")}</dd></div>
        <div><dt>Releases</dt><dd>${c.n}</dd></div>
      </dl>
      <div class="viz">
        <div class="viz-head"><span class="viz-label">Contribution wall</span><span class="viz-note">What they did, by month: code by area, then reviews, issues and discussions. Select a cell to see it.</span></div>
        <div class="wall" role="group" aria-label="Contribution wall: contributions by month and kind. Arrow keys move between months and rows."></div>
      </div>
      ${c.n ? `<div class="viz">
        <div class="viz-head"><span class="viz-label">Releases</span><span class="viz-note">One bar per ${esc(P.short)} release. Select one to jump to it.</span></div>
        <div class="ribbon" role="group" aria-label="Releases ${esc(c.name)} is credited in. Arrow keys move between them."></div>
      </div>` : ""}
    </div>
  </section>

  ${c.lines.length ? `<section class="section section-subtle" id="changelog">
    <div class="odl-container odl-narrow">
      <div class="section-head">
        <span class="odl-eyebrow">Changelog</span>
        <h2 class="section-title">Everything ${esc(c.name)} landed, by release.</h2>
      </div>
      <div class="chips" role="group" aria-label="Filter the changelog by area" hidden></div>
      <ol class="log"></ol>
      <button class="btn btn-secondary more" type="button" hidden></button>
      <noscript><ul>${c.lines.slice(0, 60).map((l) => `<li><code>${esc(l.v)}</code> ${esc(l.s ? l.s + ": " : "")}${esc(l.t)}</li>`).join("")}</ul></noscript>
    </div>
  </section>` : ""}
  ${c.acts.length ? `<section class="section${c.lines.length ? "" : " section-subtle"}" id="activity">
    <div class="odl-container odl-narrow">
      <div class="section-head">
        <span class="odl-eyebrow">Beyond code</span>
        <h2 class="section-title">Reviews, issues and discussions.</h2>
        <p class="section-lede">Pull requests they reviewed (credited to the release that shipped them), issues they opened, discussions they started, and answers that were accepted.</p>
      </div>
      <div class="chips" role="group" aria-label="Filter by kind" hidden></div>
      <ol class="log"></ol>
      <button class="btn btn-secondary more" type="button" hidden></button>
    </div>
  </section>` : ""}
</main>
${foot}
<script type="application/json" id="data">${json({ site: site(root), card: c, near, releases, totals })}</script>
<script src="${asset(root, "ui.js")}"></script>
<script src="${asset(root, "card.js")}"></script>
<script src="${asset(root, "stage.js")}"></script>
<script src="${asset(root, "page.js")}"></script>
</body>
</html>
`;
  }

  function directory() {
    const root = "";
    // what the page needs about everyone: enough to draw the front of a card
    // and to search; there is no order here beyond the alphabet
    const people = cards.map((c) => ({
      id: c.id, login: c.login, gh: c.gh, name: c.name, no: c.no, role: c.role, since: c.since,
      n: c.n, c: c.c, r: c.r, i: c.i, q: c.q, pic: c.pic, places: c.places.slice(0, 3), areas: c.places.length ? undefined : c.areas,
    }));
    return `<!doctype html>
<html lang="en">
<head>
${head(root, `Contributors · ${P.name}™`, `${P.copy.title} ${P.copy.accent} Everyone who has contributed to ${P.name}: ${plural(totals.people, "person")}, ${plural(totals.commits, "commit")}, ${plural(totals.reviews, "review")}, ${plural(totals.releases, "release")}.`)}
<link rel="stylesheet" href="${asset(root, "card.css")}">
</head>
<body>
${nav(root)}
<main id="main">
  <header class="hero">
    <div class="grid-wash odl-grid-bg" aria-hidden="true"></div>
    <div class="odl-container hero-inner">
      <div>
        <span class="odl-eyebrow">${esc(P.name)}™ — Contributors</span>
        <h1 class="hero-title">${esc(P.copy.title)} <br><span>${esc(P.copy.accent)}</span></h1>
        <p class="hero-lede">${esc(P.copy.lede)}</p>
        <div class="hero-actions">
          <a class="btn btn-primary act-random" href="#find">Meet someone at random <span class="btn-arrow">→</span></a>
          <a class="btn btn-secondary" href="${P.copy.contribute}">Become a contributor</a>
        </div>
        <dl class="stats">
          <div><dt>Contributors</dt><dd>${totals.people.toLocaleString("en")}</dd></div>
          <div><dt>Commits</dt><dd>${totals.commits.toLocaleString("en")}</dd></div>
          <div><dt>Reviews</dt><dd>${totals.reviews.toLocaleString("en")}</dd></div>
          <div><dt>Releases</dt><dd>${totals.releases}</dd></div>
        </dl>
      </div>
      <section class="ring" aria-roledescription="carousel" aria-label="Contributors picked at random">
        <div class="ring-stage">
          <div class="ring-spin"></div>
          <div class="ring-floor" aria-hidden="true"></div>
        </div>
        <div class="ring-foot">
          <p class="ring-caption" aria-live="off"></p>
          <div class="ring-controls">
            <button class="icon-btn ring-prev" type="button" aria-label="Previous card">${CHEVRON("prev")}</button>
            <button class="icon-btn ring-pause" type="button" aria-pressed="false" aria-label="Pause">${ICON_PAUSE}</button>
            <button class="icon-btn ring-next" type="button" aria-label="Next card">${CHEVRON("next")}</button>
            <button class="icon-btn ring-shuffle" type="button" aria-label="Pick others at random">${ICON_SHUFFLE}</button>
          </div>
        </div>
      </section>
    </div>
  </header>

  <section class="section section-subtle" id="find">
    <div class="odl-container odl-narrow">
      <div class="section-head">
        <span class="odl-eyebrow">Find a contributor</span>
        <h2 class="section-title">Everyone has a card. Find one.</h2>
        <p class="section-lede">Search by name, handle, title, or a service or binding someone worked on, or browse by the first letter of a name. There's no ranking here: everything comes in alphabetical order.</p>
      </div>
      <label class="search"><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m10.5 10.5 3 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg><input type="search" placeholder="xuanwo, s3, python, Reviewer…" aria-label="Find a contributor" aria-describedby="find-note" autocomplete="off" spellcheck="false"><kbd aria-hidden="true">Ctrl K</kbd></label>
      <div class="browse" role="group" aria-label="Browse by the first letter of a name"></div>
      <p class="finder-note" id="find-note" aria-live="polite">${plural(totals.people, "contributor")} to find.</p>
      <ol class="finder-list" hidden></ol>
    </div>
  </section>
</main>
${foot}
<script type="application/json" id="data">${json({ site: site(root), people, releases, totals })}</script>
<script src="${asset(root, "ui.js")}"></script>
<script src="${asset(root, "card.js")}"></script>
<script src="${asset(root, "directory.js")}"></script>
</body>
</html>
`;
  }

  return { card, directory };
}
