// The directory. No ranking anywhere: a wall of cards picked at random that
// keeps turning over to show someone new, and a finder (search, or browse
// by first letter) whose matches come in alphabetical order.
(function () {
  const { data, site, esc, plural, reduced } = UI;
  const people = data.people;
  const no4 = (n) => String(n).padStart(4, "0");
  const env = { releases: data.releases, face: null, brand: site.brand, name: site.name, github: site.github };
  const href = (c) => `c/${encodeURIComponent(c.id)}/`;
  const random = (n) => Math.floor(Math.random() * n);
  const label = (c) => `${c.name}, contributor No. ${no4(c.no)}, ${c.role}`;

  // ------------------------------------------------------------- the ring
  // Eight cards stand round a ring that turns slowly. The card at the front
  // is large and readable; the others recede, darkening as they turn away,
  // and the far side shows their backs. Each card that passes behind the
  // ring comes round as someone new. The ring spins up on arrival, can be
  // dragged, stepped (buttons, arrow keys) or paused, holds still under the
  // pointer or focus, and only moves when stepped for reduced motion.
  const ring = document.querySelector(".ring");
  const spin = ring.querySelector(".ring-spin");
  const caption = ring.querySelector(".ring-caption");
  const pauseBtn = ring.querySelector(".ring-pause");
  const N = Math.min(8, people.length), STEP = 360 / N, SPEED = 9; // degrees a second
  let theta = 0, velocity = 0, target = null, paused = reduced.matches, held = false, dragging = null, last = 0, raf = 0;

  const drawn = new Map();
  function front(c, width) {
    const k = (width / ODCard.W) * Math.min(2, window.devicePixelRatio || 1) * 1.3;
    const key = `${c.id}@${k.toFixed(2)}`;
    if (!drawn.has(key)) drawn.set(key, Promise.all([ODCard.ready, ODCard.face(c.pic ? `avatars/${c.pic}` : "")]).then(([, face]) => ODCard.composite(c, 0, { ...env, face }, k)));
    return drawn.get(key);
  }
  const cards = Array.from({ length: N }, (_, i) => {
    const a = document.createElement("a");
    a.className = "ring-card";
    a.style.setProperty("--a", `${i * STEP}deg`);
    a.innerHTML = `<span class="ring-face is-front"><canvas aria-hidden="true"></canvas><span class="ring-shade"></span></span><span class="ring-face is-back" aria-hidden="true"><span class="deck-back"><span>${esc(site.name)}</span><i></i></span><span class="ring-shade"></span></span>`;
    spin.appendChild(a);
    return { el: a, i, person: null, lap: -1, canvas: a.querySelector("canvas"), shades: [...a.querySelectorAll(".ring-shade")] };
  });
  async function put(card, c) {
    card.person = c;
    card.el.href = href(c);
    card.el.setAttribute("aria-label", label(c));
    const o = await front(c, card.el.clientWidth || 300);
    if (card.person !== c) return;
    card.canvas.width = o.width;
    card.canvas.height = o.height;
    card.canvas.getContext("2d").drawImage(o, 0, 0);
  }
  function stranger() {
    const here = new Set(cards.map((k) => k.person));
    const pool = people.filter((p) => !here.has(p));
    return pool.length ? pool[random(pool.length)] : people[random(people.length)];
  }
  function deal(first) {
    for (const k of cards) k.person = null;
    cards.forEach((k, i) => put(k, i === 0 && first ? first : stranger()));
  }

  // the ring's size follows the card's: cards just clear each other
  function size() {
    const w = cards[0].el.clientWidth || 300;
    spin.style.setProperty("--r", `${((w / 2 + 18) / Math.tan(Math.PI / N)).toFixed(1)}px`);
  }
  new ResizeObserver(size).observe(ring);

  const facing = () => ((Math.round(-theta / STEP) % N) + N) % N; // the card at the front
  let shown = -1;
  function frame(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (target != null) {
      // easing toward a step
      const d = target - theta;
      theta += d * Math.min(1, dt * 7);
      if (Math.abs(d) < 0.05) { theta = target; target = null; }
    } else if (!dragging) {
      if (Math.abs(velocity) > 0.5) { theta += velocity * dt; velocity *= Math.pow(0.04, dt); }
      else if (!paused && !held && !document.hidden) theta -= SPEED * dt;
    }
    spin.style.setProperty("--theta", `${theta.toFixed(2)}deg`);
    for (const k of cards) {
      const rel = ((k.i * STEP + theta) % 360 + 360) % 360; // 0 at the front
      const toward = Math.cos((rel * Math.PI) / 180);
      k.shades[0].style.opacity = (Math.max(0, 1 - toward) * 0.55).toFixed(3);
      k.shades[1].style.opacity = (Math.max(0, 1 + toward) * 0.35).toFixed(3);
      // behind the ring, once a lap: someone new comes round
      const lap = Math.floor((k.i * STEP + theta) / 360);
      if (rel > 150 && rel < 210 && k.lap !== lap) { if (k.lap !== -1) put(k, stranger()); k.lap = lap; }
    }
    const f = facing();
    if (f !== shown) {
      shown = f;
      cards.forEach((k, i) => { k.el.tabIndex = i === f ? 0 : -1; k.el.toggleAttribute("aria-hidden", i !== f); k.el.classList.toggle("is-front-card", i === f); });
      const p = cards[f].person;
      if (p) caption.innerHTML = `<span class="deck-no">No. ${no4(p.no)}</span> ${esc(p.name)} <span class="deck-role">· ${esc(p.role)}</span>`;
    }
    raf = requestAnimationFrame(frame);
  }
  function step(n, announce) {
    velocity = 0;
    const base = target != null ? target : Math.round(theta / STEP) * STEP;
    target = base - n * STEP;
    caption.setAttribute("aria-live", announce ? "polite" : "off");
  }
  function setPaused(p) {
    paused = p;
    pauseBtn.setAttribute("aria-pressed", String(p));
    pauseBtn.setAttribute("aria-label", p ? "Play" : "Pause");
    ring.classList.toggle("paused", p);
  }
  pauseBtn.addEventListener("click", () => setPaused(!paused));
  ring.querySelector(".ring-prev").addEventListener("click", () => step(-1, true));
  ring.querySelector(".ring-next").addEventListener("click", () => step(1, true));
  ring.querySelector(".ring-shuffle").addEventListener("click", () => {
    caption.setAttribute("aria-live", "polite");
    deal(null);
    shown = -1;
    velocity = reduced.matches ? 0 : -520; // a fast spin that settles
  });
  ring.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") { e.preventDefault(); step(-1, true); }
    if (e.key === "ArrowRight") { e.preventDefault(); step(1, true); }
  });
  ring.addEventListener("pointerenter", () => { held = true; });
  ring.addEventListener("pointerleave", () => { held = false; });
  ring.addEventListener("focusin", () => { held = true; });
  ring.addEventListener("focusout", (e) => { if (!ring.contains(e.relatedTarget)) held = false; });

  // drag to spin; a click on a side card brings it round instead of opening it
  const stage = ring.querySelector(".ring-stage");
  let moved = 0;
  stage.addEventListener("pointerdown", (e) => {
    dragging = { x: e.clientX, t: performance.now(), theta };
    moved = 0;
    target = null;
    velocity = 0;
  });
  window.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - dragging.x;
    moved = Math.max(moved, Math.abs(dx));
    const now = performance.now();
    const next = dragging.theta + dx * 0.35;
    velocity = ((next - theta) / Math.max(1, now - dragging.t)) * 1000 * 0.6;
    theta = next;
    dragging.t = now;
  });
  window.addEventListener("pointerup", () => { if (dragging) { dragging = null; if (moved < 4) velocity = 0; } });
  spin.addEventListener("click", (e) => {
    const a = e.target.closest(".ring-card");
    if (!a) return;
    if (moved >= 4) { e.preventDefault(); return; }       // that was a drag
    const k = cards.find((x) => x.el === a);
    if (k.i !== facing()) {                                // a side card: bring it round
      e.preventDefault();
      const rel = ((k.i * STEP + theta) % 360 + 360) % 360;
      step(rel > 180 ? -Math.round((360 - rel) / STEP) : Math.round(rel / STEP), true);
    }
  });

  // back from a card: that person comes first; then the ring spins up
  const back = location.hash && people.find((p) => p.id === decodeURIComponent(location.hash.slice(1)));
  deal(back || null);
  size();
  setPaused(paused);
  if (!reduced.matches) { theta = 140; velocity = -360; } // arrive spinning, settle to the slow turn
  raf = requestAnimationFrame(frame);

  document.querySelector(".act-random").addEventListener("click", (e) => {
    e.preventDefault();
    location.href = href(people[random(people.length)]);
  });

  // ------------------------------------------------------------ the finder
  const input = document.querySelector(".search input");
  const list = document.querySelector(".finder-list");
  const note = document.querySelector(".finder-note");
  const browse = document.querySelector(".browse");
  const MAX = 30;
  const byName = new Intl.Collator("en", { sensitivity: "base" });
  const figures = (p) => [[p.c, "commit"], ...[[p.r, "review"], [p.i, "issue"], [p.q, "discussion"]].sort((a, b) => b[0] - a[0])]
    .filter(([n]) => n).slice(0, 2).map(([n, w]) => plural(n, w)).join(" · ");
  const index = people.map((p) => ({ p, text: [p.name, p.login, p.role, ...p.places.map((x) => x[0]), `no.${no4(p.no)}`].join(" ").toLowerCase() }));
  // the letter a name files under: A–Z, accents set aside; anything else under #
  const initial = (name) => { const ch = name.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().charAt(0).toUpperCase(); return /[A-Z]/.test(ch) ? ch : "#"; };
  const letters = new Map([..."ABCDEFGHIJKLMNOPQRSTUVWXYZ#"].map((l) => [l, []]));
  for (const p of people) letters.get(initial(p.name)).push(p);
  browse.innerHTML = [...letters].map(([l, ps]) => `<button type="button" class="letter" data-l="${l}" aria-pressed="false" ${ps.length ? "" : "disabled"} aria-label="${l === "#" ? "Other names" : `Names starting with ${l}`}, ${plural(ps.length, "contributor")}">${l}</button>`).join("");

  function show(hits, what) {
    hits = hits.slice().sort((a, b) => byName.compare(a.name, b.name));
    const verb = what === "match" && hits.length === 1 ? "matches" : what;
    note.textContent = hits.length ? `${plural(hits.length, "contributor")} ${verb}${hits.length > MAX && what === "match" ? `; showing the first ${MAX} by name` : ""}.` : "No contributor matches that, yet.";
    list.hidden = !hits.length;
    const shown = what === "match" ? hits.slice(0, MAX) : hits;
    list.innerHTML = shown.map((p) => `<li><a href="${href(p)}">
      <span class="r-pic" aria-hidden="true">${p.pic ? `<img src="avatars/${esc(p.pic)}" alt="" loading="lazy" decoding="async">` : esc([...p.name][0].toUpperCase())}</span>
      <span class="r-name"><b>${esc(p.name)}</b><small>${p.gh ? "@" + esc(p.login) : "no GitHub account"} · ${figures(p)}</small></span>
      <span class="r-role">${esc(p.role)}</span>
      <span class="r-places">${p.places.map((x) => `<span>${esc(x[0])}</span>`).join("")}</span>
    </a></li>`).join("");
  }
  function clear() {
    list.hidden = true;
    list.replaceChildren();
    note.textContent = `${plural(people.length, "contributor")} to find.`;
  }
  function press(l) {
    for (const b of browse.children) b.setAttribute("aria-pressed", String(b.dataset.l === l));
  }
  input.addEventListener("input", () => {
    press(null);
    const terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return clear();
    show(index.filter((x) => terms.every((t) => x.text.includes(t))).map((x) => x.p), "match");
  });
  browse.addEventListener("click", (e) => {
    const b = e.target.closest(".letter");
    if (!b) return;
    input.value = "";
    if (b.getAttribute("aria-pressed") === "true") { press(null); return clear(); }
    press(b.dataset.l);
    show(letters.get(b.dataset.l), b.dataset.l === "#" ? "with other names" : `under ${b.dataset.l}`);
  });
  // Ctrl+K / ⌘K to search, as on the project's website
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  document.querySelector(".search kbd").textContent = mac ? "⌘K" : "Ctrl K";
  document.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() === "k" && (mac ? e.metaKey : e.ctrlKey)) { e.preventDefault(); input.focus(); input.select(); }
  });
})();
