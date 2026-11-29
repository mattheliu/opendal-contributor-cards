// The directory: a hand of three cards, and everyone, by number.
(function () {
  const { data, site, esc, plural } = UI;
  const no4 = (n) => String(n).padStart(4, "0");
  const env = { releases: data.releases, face: null, brand: site.brand, name: site.name, github: site.github };

  // ------------------------------------------------------------ the hand
  const hand = document.querySelector(".hand");
  data.hand.forEach((c, i) => {
    const a = document.createElement("a");
    a.href = `c/${encodeURIComponent(c.id)}/`;
    a.setAttribute("aria-label", `${c.name}, No. ${no4(c.no)}`);
    const cv = document.createElement("canvas");
    a.appendChild(cv);
    hand.appendChild(a);
    const paint = (face) => {
      const k = ((a.clientWidth || 330) / ODCard.W) * (window.devicePixelRatio || 1);
      const o = ODCard.composite(c, 0, { ...env, face }, k);
      cv.width = o.width;
      cv.height = o.height;
      cv.getContext("2d").drawImage(o, 0, 0);
    };
    paint(null);
    Promise.all([ODCard.ready, ODCard.face(c.pic ? `avatars/${c.pic}` : "")]).then(([, f]) => paint(f));
  });

  // ---------------------------------------------------------- the roster
  const list = document.querySelector(".roster-list");
  const empty = document.querySelector(".roster-empty");
  const input = document.querySelector(".search input");
  const most = Math.max(...data.rows.map((r) => r.n));
  // commits first when there are any, then whatever else they did most
  const figures = (r) => [[r.c, "commit"], ...[[r.r, "review"], [r.i, "issue"], [r.q, "discussion"]].sort((a, b) => b[0] - a[0])]
    .filter(([n]) => n).slice(0, 2).map(([n, w]) => plural(n, w)).join(" · ");
  const items = data.rows.map((r) => {
    const li = document.createElement("li");
    li.id = r.id;
    li.innerHTML = `<a href="c/${encodeURIComponent(r.id)}/">
      <span class="r-no"><span class="r-no-k">No.</span>${no4(r.no)}</span>
      <span class="r-who"><span class="r-pic" aria-hidden="true">${r.pic ? `<img src="avatars/${esc(r.pic)}" alt="" loading="lazy" decoding="async">` : esc([...r.name][0].toUpperCase())}</span><span class="r-name"><b>${esc(r.name)}</b><small>${r.gh ? "@" + esc(r.login) : "no GitHub account"} · ${figures(r)}</small></span></span>
      <span class="r-role">${esc(r.role)}</span>
      <span class="r-places">${r.places.map((p) => `<span>${esc(p)}</span>`).join("")}</span>
      <span class="r-n">${r.n}<i style="width:${Math.max(3, Math.round((r.n / most) * 56))}px"></i></span>
    </a>`;
    return { r, li, text: [r.name, r.login, r.role, ...r.places, `no.${no4(r.no)}`, String(r.no)].join(" ").toLowerCase() };
  });

  const order = {
    no: (a, b) => a.r.no - b.r.no,
    n: (a, b) => b.r.n - a.r.n || b.r.c - a.r.c || a.r.no - b.r.no,
    last: (a, b) => b.r.last - a.r.last || a.r.no - b.r.no,
  };
  let sort = "no";
  function show() {
    const terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const keep = items.filter((it) => terms.every((t) => it.text.includes(t))).sort(order[sort]);
    list.replaceChildren(...keep.map((it) => it.li));
    empty.hidden = keep.length > 0;
  }
  input.addEventListener("input", show);
  // Ctrl+K / ⌘K to search, as on the project's website (a modifier, so it
  // never fires while someone is simply typing)
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  document.querySelector(".search kbd").textContent = mac ? "⌘K" : "Ctrl K";
  document.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() === "k" && (mac ? e.metaKey : e.ctrlKey)) { e.preventDefault(); input.focus(); input.select(); }
  });
  document.querySelector(".tabs").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    sort = b.dataset.sort;
    for (const o of b.parentNode.children) o.setAttribute("aria-pressed", String(o === b));
    show();
  });
  show();

  UI.backbar(() => window.innerHeight);
  // back from a card: land on its row
  const row = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (row) requestAnimationFrame(() => row.scrollIntoView({ block: "center" }));
})();
