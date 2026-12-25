
(() => {
  const foot = document.getElementById("py-footer");
  if (!foot) return;
  const PAPER = "#dad8d0", INK = "#0a0a0a", SIG = "#1f3bff";
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const coarse = matchMedia("(pointer: coarse)").matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const yrEl = foot.querySelector(".yr");
  if (yrEl) yrEl.textContent = new Date().getFullYear();
  const topBtn = foot.querySelector(".top");
  if (topBtn) topBtn.addEventListener("click", () =>
    window.scrollTo({ top: 0, behavior: still.matches ? "auto" : "smooth" }));
  const keysEl = foot.querySelector(".keys");
  if (coarse && keysEl) keysEl.textContent = "tap: jump · tap left side: flip gravity";

  // Live Pune IST clock
  const clockEl = foot.querySelector(".ist-clock");
  if (clockEl) {
    const istFmt = new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false
    });
    const updateClock = () => {
      const formatted = istFmt.format(new Date()).replace(/^24:/, "00:");
      clockEl.textContent = "Local time · " + formatted + " IST";
    };
    updateClock();
    setInterval(updateClock, 30000);
  }

  // Copy email button with clipboard API + textarea fallback
  const copyBtn = foot.querySelector(".copy-mail");
  const liveAnnounce = foot.querySelector(".sr");
  if (copyBtn) {
    let resetTimer = 0;
    const copyFallback = text => {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta);
    };
    copyBtn.addEventListener("click", () => {
      const email = copyBtn.dataset.email || "prathameshyewale26@gmail.com";
      const done = () => {
        copyBtn.textContent = "Copied";
        copyBtn.dataset.copied = "true";
        if (liveAnnounce) liveAnnounce.textContent = "Email copied to clipboard.";
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          copyBtn.textContent = "Copy email";
          delete copyBtn.dataset.copied;
        }, 2000);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(done, () => { copyFallback(email); done(); });
      } else {
        copyFallback(email);
        done();
      }
    });
  }

  // construction lines draw in as the footer arrives (immediately if reduced or already in view)
  const footRect = foot.getBoundingClientRect();
  still.addEventListener("change", () => { if (still.matches) foot.classList.add("in"); });
  if (still.matches || footRect.top < innerHeight * 0.94) {
    foot.classList.add("in");
  } else {
    new IntersectionObserver((es, ob) => {
      if (es[0].isIntersecting) { foot.classList.add("in"); ob.disconnect(); }
    }, { rootMargin: "0px 0px -6% 0px" }).observe(foot);
  }

  /* ───────── light dust: takes over from the dark particles above ───────── */
  (() => {
    const cv = foot.querySelector(".dust"), d = cv.getContext("2d");
    if (getComputedStyle(cv).opacity === "0") return;   // the light theme hides it, so nothing is drawn
    let w, h, dpr, ps = [], vis = false, raf = 0, px = -999, py = -999;
    function render(ts) {
      d.setTransform(dpr, 0, 0, dpr, 0, 0); d.clearRect(0, 0, w, h);
      const r = foot.getBoundingClientRect(), mx = px - r.left, my = py - r.top, t = ts / 1000;
      d.fillStyle = PAPER;
      for (const p of ps) {
        if (!still.matches) {
          p.y -= .2 * p.z;
          if (p.y < -6) { p.y = h + 6; p.x = Math.random() * w; }
        }
        const X = p.x + (still.matches ? 0 : Math.sin(t * .45 * p.z + p.ph) * 16), Y = p.y;
        let tx = 0, ty = 0;
        if (!still.matches) {
          const dx = X - mx, dy = Y - my, dd = dx * dx + dy * dy;
          if (dd < 12100) { const dist = Math.sqrt(dd) || 1, f = 1 - dist / 110; tx = dx / dist * f * 60; ty = dy / dist * f * 60; }
        }
        p.ox += (tx - p.ox) * .12; p.oy += (ty - p.oy) * .12;
        const s = .8 + p.z * 2;
        const shimmer = still.matches ? 1 : (.88 + .12 * Math.sin(t * 1.4 + p.ph));
        d.globalAlpha = (.12 + p.z * .55) * shimmer;
        d.fillRect(X + p.ox - s / 2, Y + p.oy - s / 2, s, s);
      }
      d.globalAlpha = 1;
    }
    function size() {
      dpr = Math.min(devicePixelRatio || 1, 2);
      w = foot.offsetWidth; h = foot.offsetHeight;
      cv.width = w * dpr; cv.height = h * dpr;
      const n = Math.round(clamp(w / 9, 50, 160));
      ps = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, z: .25 + Math.random() * .75,
        ph: Math.random() * 6.28, ox: 0, oy: 0 }));
      if (still.matches) render(0);
    }
    function tick(ts) {
      raf = 0; if (!vis || still.matches) return;
      render(ts);
      raf = requestAnimationFrame(tick);
    }
    const kick = () => {
      if (still.matches) { render(0); return; }
      if (!raf && vis) raf = requestAnimationFrame(tick);
    };
    new IntersectionObserver(es => { vis = es[0].isIntersecting; kick(); }).observe(foot);
    new ResizeObserver(size).observe(foot);
    addEventListener("pointermove", e => { px = e.clientX; py = e.clientY; });
    still.addEventListener("change", kick);
    size();
  })();

  /* ═════════ REX.EXE ═════════
     Chrome-dino rules, plus one twist: gravity flips. The track has a floor
     and a ceiling. Obstacles grow from both. Flip to the other side to dodge.
     Every 500 points the palette inverts, like the original's night mode.
     Hold jump to go higher. Ten cubes charge a shield that survives one crash. */
  (() => {
    const wrap = foot.querySelector(".game");
    const cv = wrap.querySelector("canvas.rex"), g = cv.getContext("2d");
    const live = foot.querySelector(".sr");

    // Higher-res 22×21 T-Rex silhouette: sweeping tail, brow/snout, notched jaw,
    // L-shaped claw arm, and distinct idle/run/jump leg poses.
    const BODY = [
      "............########..",
      "...........##########.",
      "...........##..######.",
      "...........##########.",
      "...........##########.",
      "...........######.....",
      "...........#########..",
      "..........######......",
      "#........#######......",
      "##......########......",
      "###...##########......",
      "####.#############....",
      ".##############..#....",
      "..#############.......",
      "...###########........",
      "....#########.........",
    ];
    const LEG_IDLE = [
      ".....###.###..........",
      ".....##...##..........",
      ".....##...##..........",
      ".....##...##..........",
      ".....###..###.........",
    ];
    const LEG_A = [
      ".....###..##..........",
      ".....##...###.........",
      ".....##...............",
      ".....##...............",
      ".....###..............",
    ];
    const LEG_B = [
      ".....##...###.........",
      "....###....##.........",
      "...........##.........",
      "...........##.........",
      "...........###........",
    ];
    const LEG_JUMP = [
      ".....##...##..........",
      "....###...###.........",
      "....##.....##.........",
      "......................",
      "......................",
    ];
    const S = 3, COLS = 22, ROWS = 21, SW = COLS * S, SH = ROWS * S;

    const GRAV = 2800, START = 340, MAXS = 780, ACC = 6;
    const CHARGE = 10, BIT = 5;
    const LABELS = ["404", "NaN", "null", "500", "0x0", "EOF"];

    let W, H, DPR, ceilY, groundY, JUMP;
    let st = "idle", t = 0, speed, dist, score, hi = 0, since, need, lastW, inv, invTarget, flashT, lastM;
    let buf, lastFlip, deadAt, trailT, frameT, frame;
    let bonus, charge, bitsTotal, shield, safeT, cut, squash, hitT, shake, toast, toastT, best;
    let obs, bits, towers, fx, specks, dots, vis = false, raf = 0, last = 0;
    const pl = { x: 60, y: 0, vy: 0, gd: 1, onS: true, w: SW, h: SH };

    /* ── leaderboard: the ten best runs, shared through a Google Sheet or kept in this browser ── */
    const over = wrap.querySelector(".game-over"), form = over.querySelector("form"), nameEl = form.querySelector("input");
    const board = wrap.querySelector(".board"), PLACES = 10;
    // The browser copy of a shared board shows while the sheet answers, which can take seconds.
    const SHEET = board.dataset.scores, KEPT = SHEET ? "py-rex-shared" : "py-rex-board", note = board.querySelector("p");
    let runs = [], asked = false, naming = false, saving = null, rounds = 0;
    const clean = list => list.filter(r => r && typeof r.name === "string" && r.score > 0).slice(0, PLACES);
    const keep = () => { try { localStorage.setItem(KEPT, JSON.stringify(runs)); } catch (e) {} };
    // A plain text body keeps the request simple: Google's script cannot answer a CORS preflight.
    const ask = body => fetch(SHEET, body && { method: "POST", body: JSON.stringify(body) }).then(r => r.json())
      .then(got => { if (!Array.isArray(got.scores)) throw Error(got.error); return got; });
    try {
      const kept = JSON.parse(localStorage.getItem(KEPT));
      if (Array.isArray(kept)) runs = clean(kept);
      nameEl.value = localStorage.getItem("py-rex-name") || "";
    } catch (e) {}
    const placed = () => score > 0 && (runs.length < PLACES || score > runs[PLACES - 1].score);

    // Shown a moment after the crash, so a late jump does not land on a button.
    function askName() {
      asked = true; naming = placed();
      form.hidden = !naming; over.hidden = false;
      if (!naming) return;
      live.textContent += " Top 10. Enter your name to save the score.";
      if (!coarse && wrap.contains(document.activeElement)) nameEl.focus({ preventScroll: true });
    }
    function doneNaming() { naming = false; form.hidden = true; }
    function refresh() {
      if (!SHEET || saving) return;
      note.textContent = "Loading the latest scores…";
      ask().then(got => {
        if (saving) return;
        runs = clean(got.scores); keep(); fill();
        note.textContent = "Top 10 runs by all players";
      }).catch(() => { if (!saving) note.textContent = "Could not load new scores. These may be old."; });
    }
    function fill(added) {
      board.querySelector("ol").replaceChildren(...Array.from({ length: PLACES }, (_, i) => {
        const li = document.createElement("li"), run = runs[i];
        for (const [cls, text] of [["rank", i + 1], ["who", run ? run.name : "—"], ["points", run ? run.score : ""]]) {
          const el = document.createElement("span"); el.className = cls; el.textContent = text; li.append(el);
        }
        if (run && run === added) li.className = "new";
        return li;
      }));
    }
    function showBoard(added) {
      fill(added);
      if (!SHEET) note.textContent = "Top 10 runs in this browser";
      board.hidden = false;
      board.querySelector("button").focus({ preventScroll: true });
    }
    function hideBoard() { board.hidden = true; (naming ? nameEl : wrap).focus({ preventScroll: true }); }
    form.addEventListener("submit", e => {
      e.preventDefault();
      const name = nameEl.value.trim();
      if (!name) { nameEl.setCustomValidity("Enter a name to save your score."); nameEl.reportValidity(); return; }
      const run = { name, score };
      const before = runs;
      runs = [...runs, run].sort((a, b) => b.score - a.score).slice(0, PLACES);
      try { localStorage.setItem("py-rex-name", name); } catch (e) {}
      if (SHEET) return share(run, before);
      keep(); doneNaming(); showBoard(run);
      live.textContent = "Saved. You are number " + (runs.indexOf(run) + 1) + ".";
    });
    function share(run, before) {
      if (saving) return;
      saving = run; const round = rounds;
      doneNaming(); showBoard(run);
      note.textContent = "Saving your score…";
      ask(run).then(got => {
        runs = clean(got.scores); keep();
        // The sheet may tidy the name. Equal scores are listed oldest first, so the last one is the new one.
        const mine = got.saved ? runs.findLast(r => r.score === run.score) : null;
        fill(mine);
        note.textContent = mine ? "Saved. You are number " + (runs.indexOf(mine) + 1) + "." : "Not saved: other players have passed this score.";
      }).catch(() => {
        runs = before; fill();
        note.textContent = "Your score is not saved. Go back to the game and try again.";
        if (round === rounds) { naming = true; form.hidden = false; }
      }).finally(() => { saving = null; });
    }
    nameEl.addEventListener("input", () => nameEl.setCustomValidity(""));
    nameEl.addEventListener("keydown", e => { if (e.key === "Escape") { doneNaming(); wrap.focus({ preventScroll: true }); } });
    over.querySelector(".see-board").addEventListener("click", () => { showBoard(saving); refresh(); });
    board.querySelector("button").addEventListener("click", hideBoard);
    board.addEventListener("keydown", e => { if (e.key === "Escape") hideBoard(); });

    try { hi = +localStorage.getItem("py-rex-hi") || 0; } catch (e) {}

    const mix = (a, b, k) => {
      const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), c = s => (A >> s & 255) + ((B >> s & 255) - (A >> s & 255)) * k | 0;
      return `rgb(${c(16)},${c(8)},${c(0)})`;
    };

    function resize() {
      const r = cv.getBoundingClientRect();
      W = Math.max(280, Math.floor(r.width));
      H = innerWidth < 560 ? 224 : 240;
      DPR = Math.min(devicePixelRatio || 1, 2);
      cv.style.height = H + "px"; cv.width = W * DPR; cv.height = H * DPR;
      ceilY = H < 230 ? 38 : 42; groundY = H - ceilY;
      pl.x = W < 430 ? 20 : 60;
      JUMP = Math.sqrt(2 * GRAV * Math.max(60, (groundY - ceilY - pl.h) * .92));
      reset();
      draw();
    }

    function reset() {
      st = "idle"; speed = START; dist = 0; score = 0; since = 0; need = 640; lastW = 40;
      inv = 0; invTarget = 0; flashT = 0; lastM = 0; buf = 0; lastFlip = -9; trailT = 0; frameT = 0; frame = 0;
      pl.gd = 1; pl.y = groundY - pl.h; pl.vy = 0; pl.onS = true;
      bonus = 0; charge = 0; bitsTotal = 0; shield = false; safeT = 0; cut = false;
      squash = 0; hitT = 0; shake = 0; toastT = 0; best = false;
      rounds++; asked = naming = false; over.hidden = board.hidden = true;
      obs = []; bits = []; fx = [];
      towers = Array.from({ length: Math.ceil(W / 90) + 2 }, (_, i) => tower(i * 90 + rand(0, 30)));
      specks = Array.from({ length: Math.ceil(W / 26) }, () => ({ x: Math.random() * W, w: rand(2, 8), d: Math.floor(rand(3, 9)), s: Math.random() < .5 ? 1 : -1 }));
      dots = Array.from({ length: 36 }, (_, i) => ({ x: Math.random() * W, y: rand(ceilY + 10, groundY - 10), z: i % 2 ? .08 : .2 }));
    }

    const tower = x => ({ x, w: rand(22, 40), h: rand(24, 78), z: rand(.1, .16) });

    /* ── actions ── */
    function say(text) { toast = text; toastT = 1.1; }
    function burst(x, y, n, vx, vy, spread) {
      for (let i = 0; i < n; i++) fx.push({ x, y, vx: vx + rand(-spread, spread), vy: vy + rand(-spread, spread), l: 0, ml: rand(.35, .8), s: Math.random() < .3 ? 3 : 2, g: 600 });
    }
    function doJump() {
      if (pl.onS) { pl.vy = -pl.gd * JUMP; pl.onS = false; cut = false; squash = -1; burst(pl.x + pl.w / 2, pl.gd > 0 ? groundY : ceilY, 6, -speed * .2, -pl.gd * 60, 50); }
      else buf = .12;
    }
    function doFlip() {
      if (t - lastFlip < .14) return;
      lastFlip = t; cut = false; pl.gd *= -1; pl.onS = false; pl.vy = pl.gd * 240;
      burst(pl.x + pl.w / 2, pl.y + pl.h / 2, 16, -speed * .15, 0, 220);
    }
    // Letting go early shortens the jump, but it still clears the tallest block.
    function release() { if (!pl.onS && pl.vy * pl.gd < 0) cut = true; }
    function crash(o) {
      if (!shield) { die(); return; }
      shield = false; safeT = .9; hitT = .14; shake = 1; say("caught");
      if (!still.matches) window.Sound?.impact(.4);
      obs.splice(obs.indexOf(o), 1);
      burst(o.x + o.w / 2, pl.y + pl.h / 2, 40, speed * .3, 0, 320);
    }
    function die() {
      st = "dead"; deadAt = t; hitT = .2; shake = 1; best = score > hi;
      if (!still.matches) window.Sound?.impact(.55);
      burst(pl.x + pl.w / 2, pl.y + pl.h / 2, 70, 0, 0, 420);
      if (score > hi) { hi = score; try { localStorage.setItem("py-rex-hi", hi); } catch (e) {} }
      live.textContent = "Game over. Score " + score + ", " + bitsTotal + " cubes." + (best ? " New best." : "");
    }
    function press(k) {
      if (!board.hidden) return;
      if (st === "idle") { refresh(); st = "run"; k === "jump" ? doJump() : doFlip(); return; }
      if (st === "paused") { st = "run"; return; }
      if (st === "dead") { if (t - deadAt > .35) { reset(); st = "run"; } return; }
      k === "jump" ? doJump() : doFlip();
    }

    /* ── world ── */
    function spawn() {
      const side = Math.random() < .5 ? 1 : -1, free = groundY - ceilY - pl.h;
      if (Math.random() < .7 || score < 120) {
        const w = [24, 36, 36, 48, 60][Math.floor(Math.random() * 5)];
        const h = Math.floor(rand(30, Math.min(52, free * .55 + 24)));
        const label = () => LABELS[Math.floor(Math.random() * LABELS.length)];
        obs.push({ k: "b", x: W + 20, w, h, side, label: label() });
        lastW = w;
        // Later on, a second block waits on the other side.
        if (score > 200 && Math.random() < .3) {
          const gap = w + speed * .6;
          obs.push({ k: "b", x: W + 20 + gap, w: 36, h: 34, side: -side, label: label() });
          lastW = gap + 36;
        }
        // An arc of cubes over the block, shaped like the jump that clears it.
        else if (Math.random() < .4) for (let i = -1; i < 2; i++) {
          const up = h + (i ? 16 : 30);
          bits.push({ x: W + 20 + w / 2 + i * 34, y: side > 0 ? groundY - up : ceilY + up });
        }
      } else {
        obs.push({ k: "d", x: W + 20, w: 36, h: 16, side, off: rand(28, 50), ph: rand(0, 6.28), by: 0 });
        lastW = 36;
      }
      // Or a row of cubes in the clear stretch behind, on either side.
      if (Math.random() < .6) {
        const y = Math.random() < .5 ? groundY - 18 : ceilY + 18;
        for (let i = 0; i < 4; i++) bits.push({ x: W + 20 + lastW + speed * .3 + i * 26, y });
      }
    }
    function droneY(o) { return o.side > 0 ? groundY - o.off - 16 + Math.sin(o.ph + t * 4) * 5 : ceilY + o.off + Math.sin(o.ph + t * 4) * 5; }

    function update(dt) {
      t += dt;
      const sp = st === "run" ? speed : st === "idle" && !still.matches ? 60 : 0;
      for (const s of specks) { s.x -= sp * dt; if (s.x < -10) { s.x = W + rand(0, 40); s.w = rand(2, 8); s.d = Math.floor(rand(3, 9)); } }
      for (const q of dots) { q.x -= sp * q.z * dt; if (q.x < -4) { q.x = W + 4; q.y = rand(ceilY + 10, groundY - 10); } }
      for (const w of towers) { w.x -= sp * w.z * dt; if (w.x < -60) Object.assign(w, tower(W + rand(10, 60))); }
      if (hitT > 0) hitT -= dt;
      if (toastT > 0) toastT -= dt;
      shake = Math.max(0, shake - dt * 3.5);
      squash += -squash * Math.min(1, dt * 14);
      inv += (invTarget - inv) * Math.min(1, dt * 5);
      if (flashT > 0) flashT -= dt;
      for (let i = fx.length - 1; i >= 0; i--) {
        const p = fx[i]; p.l += dt; if (p.l > p.ml) { fx.splice(i, 1); continue; }
        p.vy += p.g * dt * (st === "dead" ? 1 : 0); p.x += p.vx * dt; p.y += p.vy * dt;
      }
      if (st === "dead" && !asked && t - deadAt > .35) askName();
      if (st !== "run") return;

      speed = Math.min(MAXS, speed + ACC * dt);
      dist += speed * dt; score = Math.floor(dist * .025) + bonus;
      if (safeT > 0) safeT -= dt;
      const m = Math.floor(score / 100);
      if (m > lastM) { lastM = m; flashT = .9; if (m % 5 === 0) invTarget = 1 - invTarget; }

      // physics (gravity points toward whichever surface we're running on)
      buf -= dt;
      const was = pl.onS;
      const rise = pl.gd > 0 ? groundY - pl.h - pl.y : pl.y - ceilY;
      if (cut && rise > 34) { cut = false; if (pl.vy * pl.gd < 0) pl.vy *= .55; }
      pl.vy += GRAV * pl.gd * dt; pl.y += pl.vy * dt;
      const floorTop = groundY - pl.h; pl.onS = false;
      if (pl.y >= floorTop) { pl.y = floorTop; if (pl.vy > 0) pl.vy = 0; pl.onS = pl.gd === 1; }
      if (pl.y <= ceilY) { pl.y = ceilY; if (pl.vy < 0) pl.vy = 0; pl.onS = pl.gd === -1; }
      if (pl.onS && !was) squash = 1;
      if (pl.onS && !was) burst(pl.x + pl.w / 2, pl.gd > 0 ? groundY : ceilY, 5, -speed * .2, -pl.gd * 50, 40);
      if (pl.onS && buf > 0) { buf = 0; doJump(); }

      frameT += dt; if (frameT > .09) { frameT = 0; frame ^= 1; }
      trailT += dt; if (pl.onS && trailT > .05) { trailT = 0; burst(pl.x + pl.w * .3, pl.gd > 0 ? groundY - 2 : ceilY + 2, 1, -speed * .25, -pl.gd * 50, 25); }

      since += speed * dt;
      if (since >= need) { spawn(); since = 0; need = lastW + speed * rand(.85, 1.45) + 40; }

      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i]; b.x -= speed * dt;
        if (b.x < -12) { bits.splice(i, 1); continue; }
        if (b.x + 9 < pl.x || b.x - 9 > pl.x + pl.w || b.y + 9 < pl.y || b.y - 9 > pl.y + pl.h) continue;
        bits.splice(i, 1); bonus += BIT; bitsTotal++;
        burst(b.x, b.y, 5, -speed * .1, 0, 120);
        if (!shield && ++charge >= CHARGE) { charge = 0; shield = true; say("shield ready"); }
      }

      const hx = pl.x + pl.w * .2, hw = pl.w * .6, hy = pl.y + pl.h * .125, hh = pl.h * .75;
      for (let i = obs.length - 1; i >= 0; i--) {
        const o = obs[i]; o.x -= speed * dt;
        if (o.x + o.w < -10) { obs.splice(i, 1); continue; }
        let ox, oy, ow, oh;
        if (o.k === "b") { ox = o.x + 3; ow = o.w - 6; oh = o.h - 2; oy = o.side > 0 ? groundY - o.h + 2 : ceilY; }
        else { o.by = droneY(o); ox = o.x + 3; ow = 30; oy = o.by + 3; oh = 12; }
        if (hx < ox + ow && hx + hw > ox && hy < oy + oh && hy + hh > oy && safeT <= 0) { crash(o); return; }
      }
    }

    /* ── drawing ── */
    let fg, bg;
    function rex(x, y, flip, run, dead) {
      const rx = Math.round(x), ry = Math.round(y);
      g.save();
      // Ground shadow shrinks and softens as the dino leaves its surface.
      const surface = flip ? ceilY : groundY;
      const clearance = flip ? Math.max(0, ry - ceilY) : Math.max(0, groundY - (ry + SH));
      const lift = clamp(1 - clearance / Math.max(1, groundY - ceilY - SH), .22, 1);
      const shW = Math.round(42 * lift);
      g.globalAlpha = .28 * lift;
      g.fillStyle = SIG;
      g.fillRect(rx + Math.round((SW - shW) / 2) - 4, flip ? surface + 4 : surface - 4, shW, 2);
      g.globalAlpha = 1;
      // Squash on landing and stretch on take-off, from the surface under its feet.
      if (!still.matches && Math.abs(squash) > .02) {
        const foot = flip ? ry : ry + SH, mid = rx + SW / 2;
        g.translate(mid, foot); g.scale(1 + squash * .12, 1 - squash * .14); g.translate(-mid, -foot);
      }
      if (flip) { g.translate(0, ry * 2 + SH); g.scale(1, -1); }
      const legs = dead || st === "idle" || st === "paused" ? LEG_IDLE : !run ? LEG_JUMP : frame ? LEG_B : LEG_A;
      const rows = BODY.concat(legs), seam = Math.abs(squash) > .02 || shake > 0 ? .5 : 0;
      g.fillStyle = fg;
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < COLS; c++) {
          if (rows[r][c] === "#") g.fillRect(rx + c * S, ry + r * S, S + seam, S + seam);
        }
      }
      // Subtle cobalt cyber accents: spine ridges and chest power node.
      g.fillStyle = SIG;
      g.fillRect(rx + 9 * S, ry + 8 * S, S, S);
      g.fillRect(rx + 8 * S, ry + 9 * S, S, S);
      g.fillRect(rx + 12 * S, ry + 11 * S, S, S);
      // Expressive eye socket: cobalt iris + glint when alive, X when segfaulted.
      if (dead) {
        g.fillStyle = SIG;
        g.fillRect(rx + 13 * S, ry + 2 * S, 2, 2);
        g.fillRect(rx + 14 * S + 1, ry + 2 * S, 2, 2);
        g.fillRect(rx + 13 * S + 2, ry + 2 * S + 2, 2, 2);
        g.fillRect(rx + 13 * S, ry + 3 * S + 1, 2, 2);
        g.fillRect(rx + 14 * S + 1, ry + 3 * S + 1, 2, 2);
      } else {
        g.fillStyle = SIG;
        g.fillRect(rx + 13 * S, ry + 2 * S, 2 * S - 1, S);
        g.fillStyle = "#fffdf3";
        g.fillRect(rx + 13 * S + 2, ry + 2 * S, 2, 2);
      }
      // Crisp nostril dot on the snout.
      g.fillStyle = bg;
      g.fillRect(rx + 19 * S, ry + 2 * S, 2, 2);
      g.restore();
    }
    function block(o) {
      const y = o.side > 0 ? groundY - o.h : ceilY + o.h; // the free end; the block runs from here to its surface
      const d = Math.min(9,o.w*.16), lift=o.side>0?-1:1;
      g.lineWidth=1.5;
      // Isometric top, front and side faces echo the deploy pipeline illustration.
      g.beginPath();
      g.moveTo(o.x,y);g.lineTo(o.x+d,y+lift*d);g.lineTo(o.x+o.w+d,y+lift*d);
      g.lineTo(o.x+o.w,y);g.closePath();g.fillStyle=bg;g.fill();g.strokeStyle=fg;g.stroke();
      g.beginPath();
      g.moveTo(o.x,y);g.lineTo(o.x+o.w,y);g.lineTo(o.x+o.w,y+o.h*o.side);
      g.lineTo(o.x,y+o.h*o.side);g.closePath();g.fillStyle=fg;g.fill();g.stroke();
      g.beginPath();
      g.moveTo(o.x+o.w,y);g.lineTo(o.x+o.w+d,y+lift*d);g.lineTo(o.x+o.w+d,y+o.h*o.side+lift*d);
      g.lineTo(o.x+o.w,y+o.h*o.side);g.closePath();g.fillStyle=SIG;g.fill();g.strokeStyle=fg;g.stroke();
      g.strokeStyle=bg;g.lineWidth=1;
      for(let yy=y+o.side*10; o.side>0?yy<y+o.h-4:yy>y-o.h+4; yy+=o.side*8){
        g.beginPath();g.moveTo(o.x+5,yy);g.lineTo(o.x+o.w-5,yy);g.stroke();
      }
      if(o.w>=40){g.font='11px Orbitron, sans-serif';g.textAlign="center";g.textBaseline="middle";
        g.fillStyle=bg;g.fillRect(o.x+o.w/2-15,y+o.side*o.h*.52-7,30,14);
        g.fillStyle=SIG;g.fillRect(o.x+o.w/2-19,y+o.side*o.h*.52-7,2,14);
        g.fillStyle=fg;g.fillText(o.label,o.x+o.w/2,y+o.side*o.h*.52);}
    }
    function drone(o) {
      const y = droneY(o), x = o.x;
      const f = Math.floor(t*8)%2;
      g.save();g.translate(x+18,y+8);
      g.fillStyle="#fffdf3";g.strokeStyle=fg;g.lineWidth=1.5;
      g.beginPath();g.moveTo(-15,0);g.lineTo(-6,-7);g.lineTo(9,-7);g.lineTo(16,0);g.lineTo(9,7);g.lineTo(-10,7);g.closePath();g.fill();g.stroke();
      g.fillStyle=SIG;g.fillRect(-3,-2,8,4);
      g.strokeStyle=fg;g.beginPath();g.moveTo(-9,-8-f*2);g.lineTo(10,-8-f*2);g.stroke();
      g.fillStyle=fg;g.fillRect(-10,8,3,2);g.fillRect(8,8,3,2);g.restore();
    }
    // Isometric cube, the same three faces as the machines further up the page.
    function cube(x, y, r) {
      const h = r * .5, face = (c, p) => {
        g.beginPath(); p.forEach(([a, b], i) => i ? g.lineTo(x + a, y + b) : g.moveTo(x + a, y + b));
        g.closePath(); g.fillStyle = c; g.fill(); g.stroke();
      };
      g.strokeStyle = fg; g.lineWidth = 1;
      face("#fffdf3", [[0, -r], [r, -h], [0, 0], [-r, -h]]);
      face(SIG, [[-r, -h], [0, 0], [0, r], [-r, h]]);
      face("#1025ad", [[r, -h], [0, 0], [0, r], [r, h]]);
    }
    // Server towers on the horizon, outline only so they never read as obstacles.
    function skyline() {
      g.strokeStyle = fg; g.lineWidth = 1; g.globalAlpha = st === "run" ? .16 : .08;
      for (const w of towers) {
        const y = groundY - w.h, d = w.w * .25;
        g.beginPath();
        g.rect(w.x, y, w.w, w.h);
        g.moveTo(w.x, y); g.lineTo(w.x + d, y - d); g.lineTo(w.x + w.w + d, y - d); g.lineTo(w.x + w.w, y);
        g.moveTo(w.x + w.w + d, y - d); g.lineTo(w.x + w.w + d, groundY);
        for (let yy = y + 8; yy < groundY - 4; yy += 8) { g.moveTo(w.x + 5, yy); g.lineTo(w.x + w.w * .6, yy); }
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    // One impact frame: black rays and a cobalt burst from the point of the crash.
    function impact() {
      const x = pl.x + pl.w / 2, y = pl.y + pl.h / 2;
      const star = (n, a, b, c) => {
        g.beginPath();
        for (let i = 0; i < n * 2; i++) { const q = i * Math.PI / n + .2, d = i % 2 ? a : b * (.7 + (i * 7 % 5) / 10); g.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d); }
        g.closePath(); g.fillStyle = c; g.fill();
      };
      star(18, 46, W * .5, fg); star(12, 40, 92, SIG); star(12, 30, 60, bg);
    }
    function pad(n) { return String(n).padStart(5, "0"); }

    function draw() {
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      // Light risograph theme: cream paper track & ink dino, inverting to ink night-mode every 500 pts.
      fg = mix(INK, PAPER, inv); bg = mix("#fffdf3", INK, inv);
      g.fillStyle = bg; g.fillRect(0, 0, W, H);

      g.save();
      if (shake > 0 && !still.matches) g.translate(Math.sin(t * 90) * shake * 5, Math.cos(t * 70) * shake * 3);
      skyline();

      // Subtle cobalt halftone horizon band and blueprint crosshair registration marks.
      g.globalAlpha=.06;g.fillStyle=SIG;g.fillRect(0,ceilY+2,W,groundY-ceilY-4);g.globalAlpha=1;
      g.fillStyle=SIG;g.fillRect(12,ceilY+8,Math.max(24,W*.12),2);
      g.strokeStyle=SIG;g.lineWidth=1;g.globalAlpha=.28;
      const tickStep=W<430?96:140;
      for(let rx=tickStep;rx<W-24;rx+=tickStep){
        const my=(ceilY+groundY)/2;
        g.beginPath();
        g.moveTo(rx-4,my);g.lineTo(rx+4,my);
        g.moveTo(rx,my-4);g.lineTo(rx,my+4);
        g.stroke();
        g.fillRect(rx-.5,ceilY+2,1,5);
        g.fillRect(rx-.5,groundY-7,1,5);
      }
      // Corner reticle brackets framing the corridor
      g.globalAlpha=.45;
      g.beginPath();
      g.moveTo(8,ceilY+14);g.lineTo(8,ceilY+6);g.lineTo(16,ceilY+6);
      g.moveTo(W-8,ceilY+14);g.lineTo(W-8,ceilY+6);g.lineTo(W-16,ceilY+6);
      g.moveTo(8,groundY-14);g.lineTo(8,groundY-6);g.lineTo(16,groundY-6);
      g.moveTo(W-8,groundY-14);g.lineTo(W-8,groundY-6);g.lineTo(W-16,groundY-6);
      g.stroke();
      g.globalAlpha=1;
      g.fillStyle = fg;
      for (const q of dots) { g.globalAlpha = q.z > .1 ? .35 : .18; g.fillRect(q.x, q.y, q.z > .1 ? 2 : 1.5, q.z > .1 ? 2 : 1.5); }
      g.globalAlpha = 1;
      g.fillRect(0, groundY, W, 2); g.fillRect(0, ceilY - 2, W, 2);
      for (const s of specks) { g.fillRect(s.x, s.s > 0 ? groundY + s.d : ceilY - 2 - s.d, s.w, 2); }

      for (const b of bits) cube(b.x, b.y + (still.matches ? 0 : Math.sin(t * 5 + b.x * .02) * 2), 8);
      for (const o of obs) o.k === "b" ? block(o) : drone(o);

      if (hitT > 0 && !still.matches) impact();
      // The dino stays on screen after a crash, and blinks while a spent shield protects it.
      if (safeT <= 0 || Math.floor(safeT * 12) % 2 === 0) rex(pl.x, pl.y, pl.gd < 0, pl.onS && st === "run", st === "dead");
      if (shield) {
        const x = pl.x - 7, y = pl.y - 5, w = pl.w + 14, h = pl.h + 10, c = 12;
        g.strokeStyle = SIG; g.lineWidth = 3; g.beginPath();
        for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
          g.moveTo(cx + sx * c, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + sy * c);
        }
        g.stroke();
      }
      for (const p of fx) { g.globalAlpha = 1 - p.l / p.ml; g.fillStyle = p.s === 3 ? SIG : fg; g.fillRect(p.x, p.y, p.s, p.s); }
      g.globalAlpha = 1;

      g.restore();

      // HUD (compact non-overlapping labels on narrow viewports, 12px minimum)
      const compact = W < 560;
      g.font = (compact ? 12 : 14) + 'px Orbitron, sans-serif';
      g.textBaseline = "middle";
      g.textAlign = "left";
      g.fillStyle = SIG; g.fillRect(12, 13, 6, 14);
      g.fillStyle = fg;
      g.fillText(compact ? "G " + (pl.gd > 0 ? "↓" : "↑") : "GRAVITY " + (pl.gd > 0 ? "↓ FLOOR" : "↑ CEILING"), 24, 20);
      // Shield charge, one pip per cube.
      const px = compact ? 56 : 200, step = compact ? 7 : 11;
      for (let i = 0; i < CHARGE; i++) {
        g.globalAlpha = shield || i < charge ? 1 : .22; g.fillStyle = shield || i < charge ? SIG : fg;
        g.fillRect(px + i * step, 15, step - 3, 10);
      }
      g.globalAlpha = 1; g.fillStyle = fg;
      if (!compact) g.fillText(shield ? "SHIELD READY" : "SHIELD", px + CHARGE * step + 8, 20);
      g.textAlign = "right";
      const showScore = !(flashT > 0 && Math.floor(flashT * 10) % 2 === 0);
      const bestOffset = compact ? 66 : 104;
      g.globalAlpha = .62; g.fillText("BEST " + pad(hi), W - bestOffset, 20); g.globalAlpha = 1;
      if (showScore) { g.fillStyle = inv > .5 ? fg : SIG; g.fillText(pad(score), W - 12, 20); }

      // overlays (centered at W / 2)
      g.textAlign = "center"; g.fillStyle = fg;
      const cy = (ceilY + groundY) / 2;
      if (toastT > 0 && st === "run") {
        g.font = '900 14px Orbitron, sans-serif'; g.globalAlpha = Math.min(1, toastT * 3);
        g.fillStyle = inv > .5 ? fg : SIG; g.fillText(toast, W / 2, cy); g.globalAlpha = 1; g.fillStyle = fg;
      }
      if (st === "idle") {
        const tx = compact ? Math.round(W * .62) : W / 2;
        g.font = (compact ? '900 13px' : '900 18px') + ' Orbitron, sans-serif';
        g.fillText(coarse ? "tap to run" : compact ? "press space" : "press space to run", tx, cy - 10);
        g.font = '12px Orbitron, sans-serif'; g.globalAlpha = .72;
        const hint = coarse
          ? (compact ? "hold: higher · left side: flip" : "hold to jump higher · tap the left side to flip gravity")
          : (compact ? "hold ↑: higher · ↓: flip" : "hold ↑ to jump higher · ↓ flips gravity · 10 cubes make a shield");
        g.fillText(hint, tx, cy + 14);
        g.globalAlpha = 1;
        if (coarse) { g.globalAlpha = .25; g.fillRect(W * .35, ceilY + 6, 1, groundY - ceilY - 12); g.globalAlpha = 1; }
      } else if (st === "dead" && hitT <= 0) {
        // A white layer quiets the game behind the score, the name field and the buttons.
        g.globalAlpha = .85; g.fillStyle = "#fffdf3"; g.fillRect(0, ceilY, W, H - ceilY);
        g.globalAlpha = 1; g.fillStyle = INK;
        g.font = '900 22px Orbitron, sans-serif'; const top = compact ? 62 : cy - 46;   // clear of the buttons
        g.fillText(best ? "new best" : naming ? "top 10" : "segfault", W / 2, top);
        g.font = '14px Orbitron, sans-serif'; g.fillText("score " + score + " · " + bitsTotal + (bitsTotal === 1 ? " cube" : " cubes"), W / 2, top + 24);
        g.font = '12px Orbitron, sans-serif'; g.globalAlpha = .75; if (!naming || W > 560) g.fillText(coarse ? "tap to retry" : naming ? "enter to save · esc to skip" : "space to retry", W / 2, top + 45); g.globalAlpha = 1;
      } else if (st === "paused") {
        g.font = '900 18px Orbitron, sans-serif'; g.fillText("paused", W / 2, cy - 8);
        g.font = '12px Orbitron, sans-serif'; g.globalAlpha = .75; g.fillText(coarse ? "tap to resume" : "space to resume", W / 2, cy + 14); g.globalAlpha = 1;
      }
    }

    /* ── loop: only runs while the game is on screen ── */
    function loop(ts) {
      raf = 0; if (!vis || document.hidden) return;
      const dt = Math.min(.033, (ts - last) / 1000 || 0); last = ts;
      update(dt); draw();
      raf = requestAnimationFrame(loop);
    }
    const kick = () => { if (!raf && vis && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
    new IntersectionObserver(es => {
      vis = es[0].isIntersecting;
      if (!vis && st === "run") st = "paused";
      kick();
    }, { threshold: .25 }).observe(wrap);
    document.addEventListener("visibilitychange", () => { if (document.hidden && st === "run") st = "paused"; kick(); });

    /* ── input: keys only count while the game has focus, so the page still scrolls normally ── */
    wrap.addEventListener("keydown", e => {
      if (e.target !== wrap) return;   // typing a name or pressing a button
      if (e.repeat) { if (["Space", "ArrowUp", "ArrowDown"].includes(e.code)) e.preventDefault(); return; }
      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") { e.preventDefault(); press("jump"); }
      else if (e.code === "ArrowDown" || e.code === "KeyS") { e.preventDefault(); press("flip"); }
    });
    wrap.addEventListener("keyup", e => { if (["Space", "ArrowUp", "KeyW"].includes(e.code)) release(); });
    for (const end of ["pointerup", "pointercancel"]) addEventListener(end, release);
    wrap.addEventListener("blur", () => { if (st === "run") st = "paused"; });
    cv.addEventListener("pointerdown", e => {
      e.preventDefault();
      wrap.focus({ preventScroll: true });
      const x = (e.clientX - cv.getBoundingClientRect().left) / cv.getBoundingClientRect().width;
      press(e.pointerType !== "mouse" && x < .35 ? "flip" : "jump");
    });

    let rt;
    // Only a new width restarts the game: a phone keyboard or address bar changes the height alone.
    let seen = innerWidth;
    addEventListener("resize", () => {
      clearTimeout(rt);
      rt = setTimeout(() => { if (innerWidth === seen) return; seen = innerWidth; resize(); kick(); }, 150);
    });
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { resize(); kick(); });
    resize();
  })();

  /* ── visitor count: one per browser, in the same Google Sheet as the scores ── */
  (() => {
    const seen = document.querySelector(".seen"), sheet = foot.querySelector(".board").dataset.scores;
    if (!seen || !sheet) return;
    const kept = key => { try { return localStorage.getItem(key); } catch (e) { return null; } };
    const show = n => {
      if (!(n > 0)) return;   // stays hidden until the sheet has a number
      seen.querySelector("span").textContent = n.toLocaleString("en-IN") + (n === 1 ? " visitor" : " visitors");
      seen.hidden = false;
      try { localStorage.setItem("py-views", n); } catch (e) {}
    };
    show(+kept("py-views"));
    // Only the live site counts: not a local preview, a saved copy or an automated browser.
    const counts = location.protocol === "https:" && !navigator.webdriver;
    const ask = () => {
      const first = counts && !kept("py-counted");
      return fetch(first ? sheet : sheet + "?views=1", first ? { method: "POST", body: '{"view":true}' } : undefined)
        .then(r => r.json()).then(got => {
          if (first && got.views > 0) try { localStorage.setItem("py-counted", 1); } catch (e) {}
          show(got.views);
        }).catch(() => {});
    };
    ask();
    setInterval(() => { if (!document.hidden) ask(); }, 60000);
  })();
})();

