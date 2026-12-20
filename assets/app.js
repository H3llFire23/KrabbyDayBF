(() => {
  "use strict";

  const STORE_KEY = "finale.unlocked";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (sel) => document.querySelector(sel);

  const gate = $("#gate");
  const form = $("#unlock-form");
  const input = $("#pass");
  const btn = $("#unlock-btn");
  const msg = $("#gate-msg");
  const celebration = $("#celebration");
  const gift = $("#gift");

  // Capitalisation and stray spaces never matter.
  const normalise = (s) => s.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, "");

  const store = {
    get() { try { return localStorage.getItem(STORE_KEY); } catch { return null; } },
    set(v) { try { localStorage.setItem(STORE_KEY, v); } catch {} },
    clear() { try { localStorage.removeItem(STORE_KEY); } catch {} },
  };

  /* ---------------- Decryption ---------------- */

  const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  async function tryUnlock(phrase) {
    const p = window.GIFT_PAYLOAD;
    if (!p || !window.crypto || !crypto.subtle) throw new Error("no-crypto");
    const enc = new TextEncoder();
    const baseKey = await crypto.subtle.importKey("raw", enc.encode(normalise(phrase)), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: fromB64(p.salt), iterations: p.iter, hash: "SHA-256" },
      baseKey, { name: "AES-GCM", length: 256 }, false, ["decrypt"]
    );
    try {
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(p.iv) }, key, fromB64(p.ct));
      return JSON.parse(new TextDecoder().decode(plain));
    } catch {
      return null; // wrong passphrase
    }
  }

  /* ---------------- Gate ---------------- */

  const misses = [
    "That isn't it. The door stays shut.",
    "So close to the end… but not quite.",
    "Hmm. Retrace your final clue.",
    "Not that one. The clue knows the word.",
  ];
  let missCount = 0;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const guess = input.value;
    if (!normalise(guess)) {
      msg.textContent = "The door is waiting for a word.";
      input.focus();
      return;
    }

    btn.disabled = true;
    gate.classList.add("thinking");
    msg.textContent = "Turning the key…";

    let details = null;
    try {
      [details] = await Promise.all([tryUnlock(guess), wait(reduceMotion ? 0 : 700)]);
    } catch {
      gate.classList.remove("thinking");
      btn.disabled = false;
      msg.textContent = "This browser can't open the door. Try Safari or Chrome.";
      return;
    }

    gate.classList.remove("thinking");

    if (details) {
      store.set(normalise(guess));
      input.blur();
      msg.textContent = "";
      reveal(details, true);
    } else {
      btn.disabled = false;
      msg.textContent = misses[missCount++ % misses.length];
      gate.classList.remove("shake");
      void gate.offsetWidth; // restart the shake
      gate.classList.add("shake");
      if (navigator.vibrate) navigator.vibrate([30, 40, 30]);
      input.select();
    }
  });

  /* ---------------- Reveal ---------------- */

  let giftDetails = null;

  async function reveal(details, grand) {
    giftDetails = details;
    fillGift(details);

    if (grand && !reduceMotion) {
      gate.classList.add("open");
      await wait(450);
      bloom();
      confetti.burst({ x: 0.5, y: 0.45, count: 220, power: 1.15 });
      await wait(650);
    }

    gate.hidden = true;
    celebration.hidden = false;
    gift.hidden = false;
    gift.classList.add("show");
    window.scrollTo(0, 0);

    if (!reduceMotion) {
      const delays = grand ? [500, 1300, 2300] : [200, 900];
      delays.forEach((d, i) => setTimeout(() => {
        confetti.cannon(i % 2 === 0 ? "left" : "right");
        if (i === 2) confetti.cannon("left");
      }, d));
      if (grand) setTimeout(() => confetti.rain(5000), 2800);
    }
  }

  $("#to-gift").addEventListener("click", () => {
    $(".invite").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  });

  $("#replay").addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "auto" });
    // Restart the CSS animations on the celebration section
    const clone = celebration.cloneNode(true);
    celebration.replaceWith(clone);
    clone.querySelector("#to-gift").addEventListener("click", () =>
      $(".invite").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" }));
    if (!reduceMotion) {
      bloom();
      confetti.burst({ x: 0.5, y: 0.4, count: 200, power: 1.1 });
      setTimeout(() => confetti.cannon("left"), 400);
      setTimeout(() => confetti.cannon("right"), 800);
      setTimeout(() => confetti.rain(3500), 1200);
    }
  });

  function bloom() {
    const b = $(".bloom");
    b.classList.remove("go");
    void b.offsetWidth;
    b.classList.add("go");
  }

  /* ---------------- Gift card ---------------- */

  function fillGift(d) {
    document.querySelectorAll("[data-field]").forEach((el) => {
      el.textContent = d[el.dataset.field] || "";
    });

    setLink("#maps", d.mapsUrl);
    setLink("#site", d.websiteUrl);
    setLink("#gcal", googleCalUrl(d));

    $("#add-cal").onclick = () => downloadIcs(d);

    const cd = $("#countdown");
    const days = daysUntil(d.date);
    if (days === null) cd.textContent = "";
    else if (days > 1) cd.textContent = `Only ${days} days to go`;
    else if (days === 1) cd.textContent = "It's tomorrow!";
    else if (days === 0) cd.textContent = "It's today!";
    else cd.textContent = "";
  }

  function setLink(sel, url) {
    const a = $(sel);
    if (url) { a.href = url; a.hidden = false; }
    else a.hidden = true;
  }

  function daysUntil(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!m) return null;
    const target = new Date(+m[1], +m[2] - 1, +m[3]);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((target - today) / 86400000);
  }

  // Event timing: if "time" is "HH:MM" the event is 90 minutes long; otherwise all-day.
  function eventTimes(d) {
    const ymd = d.date.replace(/-/g, "");
    const t = /^(\d{1,2}):(\d{2})$/.exec(d.time || "");
    if (!t) {
      const next = new Date(d.date + "T12:00:00");
      next.setDate(next.getDate() + 1);
      const end = next.getFullYear() + String(next.getMonth() + 1).padStart(2, "0") + String(next.getDate()).padStart(2, "0");
      return { allDay: true, start: ymd, end };
    }
    const startMin = +t[1] * 60 + +t[2];
    const endMin = startMin + 90;
    const hm = (m) => String(Math.floor(m / 60)).padStart(2, "0") + String(m % 60).padStart(2, "0") + "00";
    return { allDay: false, start: `${ymd}T${hm(startMin)}`, end: `${ymd}T${hm(endMin)}` };
  }

  const eventTitle = (d) => d.calendarTitle || `${d.venue}: ${d.title}`;
  const eventLocation = (d) => `${d.venue}, ${d.building}, ${d.address}`;
  const eventNotes = (d) => `${d.title} ${d.titleAccent}. ${d.wayfinding} Phone ${d.phone}.`;

  function googleCalUrl(d) {
    if (!d.date) return "";
    const t = eventTimes(d);
    const q = new URLSearchParams({
      action: "TEMPLATE",
      text: eventTitle(d),
      dates: `${t.start}/${t.end}`,
      location: eventLocation(d),
      details: eventNotes(d),
    });
    if (!t.allDay) q.set("ctz", "Australia/Sydney");
    return "https://calendar.google.com/calendar/render?" + q.toString();
  }

  function downloadIcs(d) {
    const t = eventTimes(d);
    const esc = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Birthday Hunt//Finale//EN",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:finale-${t.start}@birthday-hunt`,
      `DTSTAMP:${stamp}`,
      t.allDay ? `DTSTART;VALUE=DATE:${t.start}` : `DTSTART;TZID=Australia/Sydney:${t.start}`,
      t.allDay ? `DTEND;VALUE=DATE:${t.end}` : `DTEND;TZID=Australia/Sydney:${t.end}`,
      `SUMMARY:${esc(eventTitle(d))}`,
      `LOCATION:${esc(eventLocation(d))}`,
      `DESCRIPTION:${esc(eventNotes(d))}`,
      "BEGIN:VALARM",
      "TRIGGER:-P1D",
      "ACTION:DISPLAY",
      `DESCRIPTION:${esc("Tomorrow: " + eventTitle(d))}`,
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ];
    const ics = lines.join("\r\n");
    const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

    if (isIOS) {
      // iOS Safari opens this straight into "Add to Calendar"
      window.location.href = "data:text/calendar;charset=utf-8," + encodeURIComponent(ics);
      return;
    }
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "birthday-gift.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  /* ---------------- Background gold dust ---------------- */

  const dust = (() => {
    const c = $("#dust");
    const ctx = c.getContext("2d");
    let w, h, dpr, motes = [], running = true;

    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = c.clientWidth; h = c.clientHeight;
      c.width = w * dpr; c.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(90, (w * h) / 9000));
      motes = Array.from({ length: n }, () => mote(true));
    }
    function mote(anywhere) {
      return {
        x: Math.random() * w,
        y: anywhere ? Math.random() * h : h + 10,
        r: Math.random() * 1.6 + .3,
        vy: -(Math.random() * .25 + .05),
        vx: (Math.random() - .5) * .1,
        tw: Math.random() * Math.PI * 2,
        ts: Math.random() * .03 + .01,
        hue: Math.random() < .75 ? "245,215,150" : "240,175,190",
      };
    }
    function draw() {
      ctx.clearRect(0, 0, w, h);
      for (const m of motes) {
        m.tw += m.ts;
        const a = .25 + Math.sin(m.tw) * .25 + .2;
        ctx.beginPath();
        ctx.fillStyle = `rgba(${m.hue},${a})`;
        ctx.shadowColor = `rgba(${m.hue},.8)`;
        ctx.shadowBlur = m.r * 6;
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
        if (!reduceMotion) {
          m.x += m.vx; m.y += m.vy;
          if (m.y < -10) Object.assign(m, mote(false));
        }
      }
      if (running && !reduceMotion) requestAnimationFrame(draw);
    }
    size();
    window.addEventListener("resize", size);
    document.addEventListener("visibilitychange", () => {
      const was = running;
      running = !document.hidden;
      if (running && !was) requestAnimationFrame(draw);
    });
    draw();
  })();

  /* ---------------- Confetti ---------------- */

  const confetti = (() => {
    const c = $("#confetti");
    const ctx = c.getContext("2d");
    const colours = ["#f5e1a4", "#d6ad62", "#fff6dc", "#e7a1b0", "#f7dcdf", "#b8627c", "#c9a0dc"];
    let w, h, dpr, parts = [], ticking = false, rainUntil = 0;

    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = c.clientWidth; h = c.clientHeight;
      c.width = w * dpr; c.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    size();
    window.addEventListener("resize", size);

    const rand = (a, b) => a + Math.random() * (b - a);
    const scale = () => Math.max(.7, Math.min(1.3, Math.min(w, h) / 600));

    function make(x, y, vx, vy) {
      const shape = Math.random();
      return {
        x, y, vx, vy,
        rot: rand(0, Math.PI * 2), vr: rand(-.25, .25),
        flip: rand(0, Math.PI * 2), vf: rand(.05, .18),
        w: rand(6, 12) * scale(), h: rand(4, 8) * scale(),
        kind: shape < .55 ? "rect" : shape < .8 ? "circle" : "star",
        col: colours[(Math.random() * colours.length) | 0],
        life: 0, max: rand(220, 360),
        drag: rand(.975, .99),
      };
    }

    function start() {
      if (!ticking) { ticking = true; requestAnimationFrame(tick); }
    }

    function burst({ x = .5, y = .5, count = 180, power = 1 } = {}) {
      const s = scale() * power;
      for (let i = 0; i < count; i++) {
        const ang = rand(0, Math.PI * 2);
        const sp = rand(4, 15) * s;
        parts.push(make(x * w, y * h, Math.cos(ang) * sp, Math.sin(ang) * sp - rand(2, 6)));
      }
      start();
    }

    function cannon(side) {
      const left = side === "left";
      const s = scale();
      for (let i = 0; i < 90; i++) {
        const ang = left ? rand(-1.35, -.75) : rand(-2.4, -1.8);
        const sp = rand(10, 21) * s;
        parts.push(make(left ? -10 : w + 10, h * .95, Math.cos(ang) * sp, Math.sin(ang) * sp));
      }
      start();
    }

    function rain(ms) {
      rainUntil = performance.now() + ms;
      start();
    }

    function star(r) {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rr = i % 2 === 0 ? r : r * .38;
        const a = (i * Math.PI) / 4;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
    }

    function tick(now) {
      ctx.clearRect(0, 0, w, h);

      if (now < rainUntil && parts.length < 450) {
        for (let i = 0; i < 2; i++) {
          const p = make(rand(0, w), -20, rand(-1, 1), rand(1, 3));
          p.max = 600;
          parts.push(p);
        }
      }

      parts = parts.filter((p) => p.life < p.max && p.y < h + 40);
      for (const p of parts) {
        p.life++;
        p.vx *= p.drag; p.vy = p.vy * p.drag + .22;
        p.x += p.vx + Math.sin(p.flip) * .6; p.y += p.vy;
        p.rot += p.vr; p.flip += p.vf;

        const fade = Math.min(1, (p.max - p.life) / 40);
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.col;
        if (p.kind === "rect") {
          ctx.scale(1, Math.cos(p.flip));
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        } else if (p.kind === "circle") {
          ctx.scale(Math.cos(p.flip), 1);
          ctx.beginPath(); ctx.arc(0, 0, p.h / 2, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.shadowColor = p.col; ctx.shadowBlur = 8;
          star(p.w * .7);
        }
        ctx.restore();
      }

      if (parts.length || now < rainUntil) requestAnimationFrame(tick);
      else { ticking = false; ctx.clearRect(0, 0, w, h); }
    }

    return { burst, cannon, rain };
  })();

  /* ---------------- Boot ---------------- */

  function wait(ms) { return new Promise((r) => setTimeout(r, ms)); }

  (async function boot() {
    const params = new URLSearchParams(location.search);
    if (params.has("reset")) {
      store.clear();
      history.replaceState(null, "", location.pathname);
    }
    // Already unlocked on this device? Go straight to the celebration.
    const saved = store.get();
    if (saved) {
      gate.style.visibility = "hidden";
      try {
        const d = await tryUnlock(saved);
        if (d) return reveal(d, false);
      } catch {}
      store.clear();
      gate.style.visibility = "";
    }
  })();
})();
