// The directory. No list, no order: a deck of people picked at random,
// cycling, and a search that finds anyone, in alphabetical order.
(function () {
  const { data, site, esc, plural, reduced } = UI;
  const people = data.people;
  const no4 = (n) => String(n).padStart(4, "0");
  const env = { releases: data.releases, face: null, brand: site.brand, name: site.name, github: site.github };
  const href = (c) => `c/${encodeURIComponent(c.id)}/`;
  const random = (n) => Math.floor(Math.random() * n);

  // ------------------------------------------------------------- the deck
  // A stack of cards receding into depth. Every few seconds the top card
  // lifts away and goes to the back; Shuffle deals a fresh hand. It waits
  // while the pointer or focus is on it, has a pause button (moving content
  // must be stoppable), and stands still for anyone who asked for less motion.
  const deck = document.querySelector(".deck");
  const stack = deck.querySelector(".deck-cards");
  const caption = deck.querySelector(".deck-caption");
  const pauseBtn = deck.querySelector(".deck-pause");
  const SIZE = Math.min(8, people.length), EVERY = 3800;
  let hand = [], paused = reduced.matches, held = false, timer = 0, busy = false;

  function pick(first) {
    const chosen = first ? [first] : [];
    const pool = people.filter((p) => p !== first);
    while (chosen.length < SIZE && pool.length) chosen.push(pool.splice(random(pool.length), 1)[0]);
    return chosen;
  }
  function card(c) {
    const a = document.createElement("a");
    a.className = "deck-card";
    a.href = href(c);
    a.setAttribute("aria-label", `${c.name}, contributor No. ${no4(c.no)}, ${c.role}`);
    const cv = document.createElement("canvas");
    cv.setAttribute("aria-hidden", "true");
    a.appendChild(cv);
    const paint = (face) => {
      const k = ((stack.clientWidth || 340) / ODCard.W) * (window.devicePixelRatio || 1);
      const o = ODCard.composite(c, 0, { ...env, face }, k);
      cv.width = o.width;
      cv.height = o.height;
      cv.getContext("2d").drawImage(o, 0, 0);
    };
    paint(null);
    Promise.all([ODCard.ready, ODCard.face(c.pic ? `avatars/${c.pic}` : "")]).then(([, f]) => paint(f));
    a.person = c;
    return a;
  }
  // place each card at its depth; only the top one is in the tab order
  function layout(announce) {
    hand.forEach((a, i) => {
      a.style.setProperty("--s", i);
      a.style.zIndex = String(SIZE - i);
      a.tabIndex = i === 0 ? 0 : -1;
      a.toggleAttribute("inert", i !== 0);
    });
    const top = hand[0] && hand[0].person;
    caption.setAttribute("aria-live", announce ? "polite" : "off");
    caption.innerHTML = top ? `<span class="deck-no">No. ${no4(top.no)}</span> ${esc(top.name)} <span class="deck-role">· ${esc(top.role)}</span>` : "";
  }
  function deal(first, announce) {
    stack.replaceChildren(...(hand = pick(first).map(card)));
    hand.forEach((a, i) => a.style.setProperty("--d", `${i * 70}ms`));
    stack.classList.remove("dealt");
    void stack.offsetWidth;
    stack.classList.add("dealt");
    layout(announce);
  }
  // the top card lifts away, then slips in at the back
  function next(announce) {
    if (busy || hand.length < 2) return;
    const top = hand[0];
    const done = () => {
      hand.push(hand.shift());
      top.classList.add("returning");
      layout(announce);
      requestAnimationFrame(() => requestAnimationFrame(() => top.classList.remove("returning")));
      busy = false;
    };
    busy = true;
    if (reduced.matches || !top.animate) return done();
    const lift = top.animate(
      [{ transform: getComputedStyle(top).transform, opacity: 1 }, { transform: "translate3d(-18%, -115%, 40px) rotate(-10deg)", opacity: 0 }],
      { duration: 560, easing: "cubic-bezier(0.4, 0, 0.2, 1)" }
    );
    // finish once, when the animation ends or, where the browser holds
    // animations back (a tab in the background), shortly after it should have
    let over = false;
    const finish = () => { if (over) return; over = true; lift.cancel(); done(); };
    lift.finished.then(finish, finish);
    setTimeout(finish, 800);
  }
  function tick() {
    clearTimeout(timer);
    if (paused || held || document.hidden) return;
    timer = setTimeout(() => { next(false); tick(); }, EVERY);
  }
  function setPaused(p) {
    paused = p;
    pauseBtn.setAttribute("aria-pressed", String(p));
    pauseBtn.setAttribute("aria-label", p ? "Play" : "Pause");
    deck.classList.toggle("paused", p);
    tick();
  }
  pauseBtn.addEventListener("click", () => setPaused(!paused));
  deck.querySelector(".deck-next").addEventListener("click", () => { next(true); tick(); });
  deck.querySelector(".deck-shuffle").addEventListener("click", () => { deal(null, true); tick(); });
  // hold still while someone is looking at it closely
  for (const [on, off] of [["pointerenter", "pointerleave"], ["focusin", "focusout"]]) {
    deck.addEventListener(on, () => { held = true; tick(); });
    deck.addEventListener(off, (e) => { if (off === "focusout" && deck.contains(e.relatedTarget)) return; held = false; tick(); });
  }
  document.addEventListener("visibilitychange", tick);
  reduced.addEventListener("change", () => setPaused(reduced.matches || paused));

  // back from a card: that person is on top of the deck
  const back = location.hash && people.find((p) => p.id === decodeURIComponent(location.hash.slice(1)));
  deal(back || null, false);
  setPaused(paused);

  document.querySelector(".act-random").addEventListener("click", (e) => {
    e.preventDefault();
    location.href = href(people[random(people.length)]);
  });

  // ------------------------------------------------------------ the finder
  const input = document.querySelector(".search input");
  const list = document.querySelector(".finder-list");
  const note = document.querySelector(".finder-note");
  const MAX = 30;
  const byName = new Intl.Collator("en", { sensitivity: "base" });
  const figures = (p) => [[p.c, "commit"], ...[[p.r, "review"], [p.i, "issue"], [p.q, "discussion"]].sort((a, b) => b[0] - a[0])]
    .filter(([n]) => n).slice(0, 2).map(([n, w]) => plural(n, w)).join(" · ");
  const index = people.map((p) => ({ p, text: [p.name, p.login, p.role, ...p.places.map((x) => x[0]), `no.${no4(p.no)}`].join(" ").toLowerCase() }));

  function find() {
    const terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) {
      list.hidden = true;
      list.replaceChildren();
      note.textContent = `${plural(people.length, "contributor")} to find.`;
      return;
    }
    const hits = index.filter((x) => terms.every((t) => x.text.includes(t))).map((x) => x.p).sort((a, b) => byName.compare(a.name, b.name));
    note.textContent = hits.length ? `${plural(hits.length, "contributor")} match${hits.length === 1 ? "es" : ""}${hits.length > MAX ? `; showing the first ${MAX} by name` : ""}.` : "No contributor matches that, yet.";
    list.hidden = !hits.length;
    list.innerHTML = hits.slice(0, MAX).map((p) => `<li><a href="${href(p)}">
      <span class="r-pic" aria-hidden="true">${p.pic ? `<img src="avatars/${esc(p.pic)}" alt="" loading="lazy" decoding="async">` : esc([...p.name][0].toUpperCase())}</span>
      <span class="r-name"><b>${esc(p.name)}</b><small>${p.gh ? "@" + esc(p.login) : "no GitHub account"} · ${figures(p)}</small></span>
      <span class="r-role">${esc(p.role)}</span>
      <span class="r-places">${p.places.map((x) => `<span>${esc(x[0])}</span>`).join("")}</span>
    </a></li>`).join("");
  }
  input.addEventListener("input", find);
  // Ctrl+K / ⌘K to search, as on the project's website
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  document.querySelector(".search kbd").textContent = mac ? "⌘K" : "Ctrl K";
  document.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() === "k" && (mac ? e.metaKey : e.ctrlKey)) { e.preventDefault(); input.focus(); input.select(); }
  });
})();
