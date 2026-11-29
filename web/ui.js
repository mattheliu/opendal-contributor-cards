// What both pages share: the page's data, the theme switch, small helpers,
// tooltips, and the bar that floats at the bottom to take the reader back
// (to the top, or to wherever they jumped from).
(function () {
  const data = JSON.parse(document.getElementById("data").textContent);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  const month = (t) => new Date(t * 1000).toLocaleString("en", { month: "short", year: "numeric", timeZone: "UTC" });
  const plural = (n, w) => `${n.toLocaleString("en")} ${w}${n === 1 ? "" : "s"}`;
  // smooth scrolling, unless the reader asked for less motion or no one is looking
  const behavior = () => (reduced.matches || document.hidden ? "auto" : "smooth");
  // restart a one-shot CSS animation on an element
  function pulse(el, cls, ms) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), ms);
  }

  // dark or light, remembered under Docusaurus' own key
  const themeBtn = document.querySelector(".theme");
  if (themeBtn) themeBtn.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch (e) {}
  });

  // a label over whatever the pointer or focus is on, inside `host`
  function tooltip(host, text) {
    const tip = document.createElement("div");
    tip.className = "tip";
    host.appendChild(tip);
    const show = (e) => {
      const el = e.target.closest("[data-tip]");
      const html = el && text(el);
      if (!html) return tip.classList.remove("on");
      tip.innerHTML = html;
      const r = el.getBoundingClientRect(), h = host.getBoundingClientRect();
      tip.style.left = `${Math.max(80, Math.min(h.width - 80, r.left - h.left + r.width / 2))}px`;
      tip.style.top = `${r.top - h.top}px`;
      tip.classList.add("on");
    };
    const hide = () => tip.classList.remove("on");
    host.addEventListener("pointerover", show);
    host.addEventListener("focusin", show);
    host.addEventListener("pointerleave", hide);
    host.addEventListener("focusout", hide);
  }

  // The way back. `leave(from, hash)` records a jump made from `from`
  // ({ el, label, y }, taken before the page moved) as a step in the
  // browser's history; the bar then offers "Back to <label>", and Back (the
  // button, the browser's, or a swipe) returns to that exact scroll position.
  function backbar(showAfter) {
    const bar = document.createElement("div");
    bar.className = "float";
    bar.setAttribute("role", "navigation");
    bar.setAttribute("aria-label", "Back");
    bar.innerHTML = `<button type="button" class="float-btn float-back" hidden><span aria-hidden="true">↑</span><span></span></button><button type="button" class="float-btn float-top"><span aria-hidden="true">↑</span><span>Top</span></button>`;
    document.body.appendChild(bar);
    const back = bar.querySelector(".float-back"), top = bar.querySelector(".float-top");
    let from = null, ticking = false;
    const place = () => {
      ticking = false;
      bar.classList.toggle("on", !!from || window.scrollY > showAfter());
    };
    const settle = () => {
      const f = from;
      from = null;
      back.hidden = true;
      bar.classList.remove("has-back");
      place();
      return f;
    };
    function returnTo(f) {
      window.scrollTo({ top: f.y, behavior: behavior() });
      if (f.el.isConnected) {
        f.el.focus({ preventScroll: true });
        pulse(f.el, "here", 1600);
      }
    }
    back.addEventListener("click", () => {
      if (history.state && history.state.jump) history.back();
      else if (from) returnTo(settle());
    });
    window.addEventListener("popstate", () => { if (from) returnTo(settle()); });
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    top.addEventListener("click", () => window.scrollTo({ top: 0, behavior: behavior() }));
    window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(place); } }, { passive: true });
    place();
    return {
      leave(f, hash) {
        if (!f) return;
        from = f;
        back.lastElementChild.textContent = `Back to ${f.label}`;
        back.hidden = false;
        bar.classList.add("has-back");
        history.pushState({ jump: true }, "", hash || location.hash);
        place();
      },
      get pending() { return !!from; },
    };
  }

  const here = (el, label) => ({ el, label, y: window.scrollY });

  // One tab stop for a crowd of small controls (a roving tabindex): Tab
  // lands on one item, the arrow keys move between them, Home and End jump
  // to the ends. `pos(el)` gives [row, column] for a grid; without it the
  // items form one row in document order. `start` picks the first stop.
  function rove(host, selector, { pos, start } = {}) {
    const items = () => [...host.querySelectorAll(selector)];
    let current = null;
    const choose = (el, focus) => {
      if (current) current.tabIndex = -1;
      current = el;
      el.tabIndex = 0;
      if (focus) el.focus();
    };
    const all = items();
    for (const el of all) el.tabIndex = -1;
    if (all.length) choose(start ? start(all) : all[0]);
    host.addEventListener("focusin", (e) => { const el = e.target.closest(selector); if (el && el !== current) choose(el); });
    host.addEventListener("keydown", (e) => {
      const el = e.target.closest(selector);
      if (!el || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
      const list = items();
      let next;
      if (!pos) {
        const i = list.indexOf(el);
        next = { ArrowLeft: list[i - 1], ArrowUp: list[i - 1], ArrowRight: list[i + 1], ArrowDown: list[i + 1], Home: list[0], End: list[list.length - 1] }[e.key];
      } else {
        const [r, col] = pos(el);
        const row = (n) => list.filter((x) => pos(x)[0] === n).sort((a, b) => pos(a)[1] - pos(b)[1]);
        const same = row(r);
        if (e.key === "ArrowLeft") next = same.filter((x) => pos(x)[1] < col).pop();
        else if (e.key === "ArrowRight") next = same.find((x) => pos(x)[1] > col);
        else if (e.key === "Home") next = same[0];
        else if (e.key === "End") next = same[same.length - 1];
        else {
          // up or down: the nearest month in the next row that has any
          const rows = [...new Set(list.map((x) => pos(x)[0]))].sort((a, b) => a - b);
          const target = rows[rows.indexOf(r) + (e.key === "ArrowUp" ? -1 : 1)];
          if (target != null) next = row(target).reduce((best, x) => (!best || Math.abs(pos(x)[1] - col) < Math.abs(pos(best)[1] - col) ? x : best), null);
        }
      }
      if (next) { e.preventDefault(); choose(next, true); }
    });
  }

  // after a jump, take keyboard focus along without scrolling again
  function focusOn(el) {
    if (!el.hasAttribute("tabindex")) el.tabIndex = -1;
    el.focus({ preventScroll: true });
  }

  window.UI = { data, site: data.site, reduced, esc, month, plural, behavior, pulse, tooltip, backbar, here, rove, focusOn };
})();
