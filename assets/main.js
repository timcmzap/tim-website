/* ============================================================
   Tim's personal site — interactivity
   ============================================================ */

// ---------- Theme toggle ----------
(function () {
  const root = document.documentElement;
  const stored = localStorage.getItem("theme");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const initial = stored || (prefersDark ? "dark" : "light");
  root.setAttribute("data-theme", initial);

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-theme-toggle]");
    if (!t) return;
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
  });
})();

// ---------- Reveal on scroll ----------
(function () {
  if (!("IntersectionObserver" in window)) {
    document.querySelectorAll(".reveal").forEach(el => el.classList.add("in"));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        en.target.classList.add("in");
        io.unobserve(en.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll(".reveal").forEach(el => io.observe(el));
})();

// ---------- Card spotlight ----------
(function () {
  document.addEventListener("mousemove", (e) => {
    const card = e.target.closest(".card");
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${e.clientX - r.left}px`);
    card.style.setProperty("--my", `${e.clientY - r.top}px`);
  });
})();

// ---------- Active nav link ----------
(function () {
  // Compare full resolved paths, not just the last segment. Matching on the
  // last segment alone marks "Blog" active on every directory index in the
  // site (e.g. /projects/uk-electricity-map/), because both resolve to
  // "index.html".
  const normalise = p => p.replace(/index\.html$/, "");
  const here = normalise(location.pathname);

  document.querySelectorAll(".nav__links a").forEach(a => {
    const href = a.getAttribute("href");
    if (!href) return;
    const target = normalise(new URL(href, location.href).pathname);
    if (target === here) {
      a.classList.add("active");
      a.setAttribute("aria-current", "page");
    }
    // Any page inside /blog/ keeps the Blog link lit, including post.html.
    // Resolve first: blog pages link to "index.html", not "blog/index.html".
    if (here.includes("/blog/") && target.includes("/blog/")) {
      a.classList.add("active");
    }
  });
})();

// ---------- Phone menu ----------
(function () {
  const nav = document.querySelector(".nav");
  const button = nav && nav.querySelector(".nav__toggle");
  if (!button) return;
  button.hidden = false; // hidden in the page itself, so it never shows without this script

  const setOpen = (open) => {
    nav.classList.toggle("is-open", open);
    button.setAttribute("aria-expanded", String(open));
    button.textContent = open ? "Close" : "Menu";
  };
  const isOpen = () => nav.classList.contains("is-open");

  button.addEventListener("click", () => setOpen(!isOpen()));
  // Tapping a link, or anywhere outside the bar, closes it.
  document.addEventListener("click", (e) => {
    if (isOpen() && (!nav.contains(e.target) || e.target.closest(".nav a"))) setOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isOpen()) { setOpen(false); button.focus(); }
  });
  nav.addEventListener("focusout", (e) => {
    if (isOpen() && e.relatedTarget && !nav.contains(e.relatedTarget)) setOpen(false);
  });
  // Turning the phone sideways or widening the window brings back the full bar.
  window.matchMedia("(max-width: 720px)").addEventListener("change", () => setOpen(false));
})();

// ---------- Filter bar (projects + blog) ----------
window.setupFilters = function (selector, itemSelector) {
  const bar = document.querySelector(selector);
  if (!bar) return;
  bar.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-tag]");
    if (!btn) return;
    bar.querySelectorAll("button").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    const tag = btn.dataset.tag;
    document.querySelectorAll(itemSelector).forEach(item => {
      const tags = (item.dataset.tags || "").split(",").map(s => s.trim());
      const show = tag === "all" || tags.includes(tag);
      item.style.display = show ? "" : "none";
    });
  });
};

// ---------- Year ----------
document.querySelectorAll("[data-year]").forEach(el => {
  el.textContent = new Date().getFullYear();
});
