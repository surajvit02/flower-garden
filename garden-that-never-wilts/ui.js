// The controls: everything a visitor can tap, drag, type or press.
const startUI = () => {
  const $ = (id) => document.getElementById(id);
  const all = (q) => [...document.querySelectorAll(q)];
  const garden = createGarden();
  const sound = createSound();
  window.garden = garden;

  /* ---------- remembered between visits, in this browser only ---------- */
  const KEY = "garden-that-never-wilts";
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY)) || {};
  } catch (e) {}
  const save = () => {
    const s = {
      flowers: garden.save(),
      bed: garden.bed,
      hour: garden.hour,
      message: $("msg").value,
      ink,
      hearts: $("hearts").ariaPressed === "true",
      seed,
    };
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch (e) {}
  };

  /* ---------- small helpers ---------- */
  let toastTimer;
  const toast = (text) => {
    $("toast").textContent = text;
    $("toast").classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("on"), 2600);
  };
  const press = (el, on) => el.setAttribute("aria-pressed", on);

  /* ---------- panels ---------- */
  let open = null;
  const show = (name) => {
    open = name === open ? null : name;
    $("panel").hidden = !open;
    all("[data-panel]").forEach((p) => (p.hidden = p.dataset.panel !== open));
    all("[data-open]").forEach((b) => b.setAttribute("aria-expanded", b.dataset.open === open));
    document.body.classList.toggle("planting", open === "plant");
    if (open === "plant") {
      select(null);
      if (garden.stats().view.pitch > -0.1) garden.home(false);
    }
  };
  all("[data-open]").forEach((b) => (b.onclick = () => show(b.dataset.open)));

  /* ---------- time of day ---------- */
  const setHour = (h) => {
    garden.hour = h;
    $("hour").value = h;
    all("#times button").forEach((b) => press(b, Math.abs(b.dataset.hour - h) < 0.02));
  };
  all("#times button").forEach(
    (b) =>
      (b.onclick = () => {
        const h = +b.dataset.hour;
        if (h === 1) garden.home(true);
        else if (garden.hour === 1) garden.home(false);
        setHour(h);
        save();
      }),
  );
  $("hour").oninput = (e) => setHour(+e.target.value);
  $("hour").onchange = save;

  /* ---------- planting ---------- */
  let seed = 0;
  const pickSeed = (k) => {
    seed = k;
    $("seedName").textContent = garden.flowers[k].name;
    [...$("seeds").children].forEach((b, i) => press(b, i === k));
  };
  garden.flowers.forEach((f, k) => {
    const b = document.createElement("button");
    b.setAttribute("aria-label", f.name);
    b.title = f.name;
    b.append(garden.thumb(k));
    b.onclick = () => {
      pickSeed(k);
      save();
    };
    $("seeds").append(b);
  });
  let batches = [];
  const planted = (n) => {
    if (n) batches.push(n);
    $("undo").disabled = !batches.length;
    $("clear").disabled = !garden.count;
    save();
  };
  const plantAt = (x, y) => {
    const g = garden.groundAt(x, y);
    if (!g) return toast("Tap lower down, among the flowers");
    if (!garden.plant(seed, g.x, g.z)) return toast("The garden is full. Undo or remove some first");
    planted(1);
  };
  $("scatter").onclick = () => {
    const n = garden.scatter(seed, 10);
    if (n) planted(n);
    if (n < 10) toast(n ? `Found room for ${n}` : "No room here. Walk on or remove some first");
  };
  $("undo").onclick = () => {
    const last = batches.pop();
    if (Array.isArray(last)) {
      garden.load(last);
      batches = last.map(() => 1);
    } else garden.undo(last);
    planted(0);
  };
  $("clear").onclick = () => {
    const removed = garden.save();
    garden.clear();
    batches = [removed];
    planted(0);
    toast(`Removed ${removed.length} of your flowers. Undo brings them back`);
  };
  const setBed = (on) => {
    garden.bed = on;
    $("bed").textContent = on ? "Empty the meadow" : "Refill the meadow";
    select(null);
  };
  $("bed").onclick = () => {
    setBed(!garden.bed);
    save();
  };

  /* ---------- message in the sky ---------- */
  const INKS = [
    ["Gold", "#fff0b8"],
    ["Rose", "#ff9db8"],
    ["Ice blue", "#a9d8ff"],
    ["Mint", "#b4ffce"],
  ];
  let ink = 0;
  const setInk = (i) => {
    ink = i;
    garden.ink(INKS[i][1]);
    [...$("inks").children].forEach((b, j) => press(b, i === j));
  };
  INKS.forEach(([name, colour], i) => {
    const b = document.createElement("button");
    b.setAttribute("aria-label", name);
    b.title = name;
    b.style.setProperty("--c", colour);
    b.onclick = () => {
      setInk(i);
      save();
    };
    $("inks").append(b);
  });
  const showSky = () => {
    garden.home(true);
    setHour(1);
    select(null);
  };
  $("msg").oninput = () => {
    garden.write($("msg").value);
    const s = $("msg").value.trim().replace(/\s+/g, "-");
    try {
      history.replaceState(null, "", "#" + (/^[A-Za-z0-9-]+$/.test(s) ? s : ""));
    } catch (e) {}
    save();
  };
  $("msg").onkeydown = (e) => {
    if (e.key === "Enter") {
      showSky();
      e.target.blur();
      save();
    }
  };
  $("show").onclick = () => {
    showSky();
    if (open) show(open);
    save();
  };
  const setHearts = (on) => {
    press($("hearts"), on);
    garden.hearts(on);
  };
  $("hearts").onclick = () => {
    setHearts($("hearts").getAttribute("aria-pressed") !== "true");
    save();
  };
  // a link ending in #happy-birthday opens with that message
  const fromLink = () => {
    const h = location.hash.slice(1);
    if (!/^[A-Za-z0-9-]{1,24}$/.test(h)) return false;
    $("msg").value = h.replace(/-/g, " ");
    garden.write($("msg").value);
    return true;
  };
  addEventListener("hashchange", fromLink);

  /* ---------- meeting a flower ---------- */
  let chosen = null;
  function select(f) {
    chosen = f;
    garden.select(f);
    $("tag").hidden = !f;
    if (f) {
      $("tagName").textContent = garden.flowers[f.k].name;
      $("tagMeans").textContent = garden.flowers[f.k].means;
    }
  }
  const tap = (x, y) => (open === "plant" ? plantAt(x, y) : select(garden.flowerAt(x, y)));

  /* ---------- looking and walking ---------- */
  const canvas = garden.canvas,
    fingers = new Map();
  let moved = 0,
    pinch = 0;
  const spread = () => {
    const [a, b] = [...fingers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 1) moved = 0;
    if (fingers.size === 2) {
      pinch = spread();
      moved = 99;
    }
  };
  canvas.onpointermove = (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const dx = e.clientX - f.x,
      dy = e.clientY - f.y;
    f.x = e.clientX;
    f.y = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (fingers.size === 2) {
      const s = spread();
      garden.walk((s - pinch) * 0.012, 0);
      pinch = s;
    } else if (moved > 6) garden.look(dx * 0.003, dy * 0.0026);
  };
  canvas.onpointerup = (e) => {
    const known = fingers.delete(e.pointerId);
    if (known && !fingers.size && moved <= 6) tap(e.clientX, e.clientY);
  };
  canvas.onpointercancel = (e) => fingers.delete(e.pointerId);
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      garden.walk(Math.max(-60, Math.min(60, -e.deltaY)) * 0.006, 0);
    },
    { passive: false },
  );

  const held = new Set();
  canvas.onkeydown = (e) => {
    if (/^Arrow/.test(e.key)) {
      held.add(e.key);
      e.preventDefault();
    }
    if (e.key === "Enter") tap(innerWidth / 2, innerHeight * 0.6);
    if (e.key === "Escape") {
      select(null);
      if (open) show(open);
    }
  };
  addEventListener("keyup", (e) => held.delete(e.key));
  addEventListener("blur", () => {
    held.clear();
    pad = null;
  });
  let pad = null;
  all("#pad button").forEach((b) => {
    const dir = b.dataset.walk.split(",").map(Number);
    b.onpointerdown = () => {
      pad = dir;
    };
    b.onpointerup =
      b.onpointerleave =
      b.onpointercancel =
        () => {
          pad = null;
        };
    b.onclick = (e) => {
      if (!e.detail) garden.walk(dir[0] * 0.5, dir[1] * 0.5);
    };
  });
  const setAir = (on) => {
    garden.air = on;
    press($("air"), on);
    $("air").textContent = on ? "Back to the ground" : "See from above";
  };
  $("air").onclick = () => setAir(!garden.air);
  $("home").onclick = () => {
    setAir(false);
    garden.home(garden.hour > 0.9);
  };
  $("wind").oninput = (e) => garden.wind(+e.target.value);

  let wasAir = false;
  garden.onFrame = (dt) => {
    const v = dt * 2.2;
    if (held.has("ArrowUp")) garden.walk(v, 0);
    if (held.has("ArrowDown")) garden.walk(-v, 0);
    if (held.has("ArrowLeft")) garden.look(dt * 1.3, 0);
    if (held.has("ArrowRight")) garden.look(-dt * 1.3, 0);
    if (pad) garden.walk(pad[0] * v, pad[1] * v);
    if (wasAir !== garden.air) {
      wasAir = garden.air;
      setAir(wasAir);
    }
    $("title").style.opacity = garden.now > 0.7 || (open === "plant" && innerHeight < 620) ? 0 : 1;
    if (chosen) {
      const p = garden.project(chosen);
      $("tag").style.visibility = p ? "visible" : "hidden";
      if (p) {
        const w = $("tag").offsetWidth / 2 + 8,
          x = Math.max(w, Math.min(innerWidth - w, p.x)),
          y = Math.max(76, p.y);
        $("tag").style.transform = `translate(${x}px,${y}px) translate(-50%,-110%)`;
      }
    }
  };

  /* ---------- sound ---------- */
  $("sound").onclick = () => {
    try {
      press(
        $("sound"),
        sound.toggle(() => garden.now > 0.6),
      );
    } catch (e) {
      toast("Sound is not available here");
    }
  };

  /* ---------- source code ---------- */
  const FILES = {
    "index.html": "The page: the canvas, the panels and the buttons.",
    "style.css": "How the controls look.",
    "flowers.js": "The flower shapes, colours, names and meanings. Start here to add a flower.",
    "garden.js": "The 3D scene: light, grass, sky, fireflies and camera.",
    "ui.js": "The controls: tapping, planting, walking and saving.",
    "sound.js": "The music, wind and crickets, made in the browser.",
  };
  const cache = {};
  const openFile = async (name) => {
    [...$("files").children].forEach((b) => press(b, b.textContent === name));
    $("about").textContent = FILES[name];
    $("text").textContent = cache[name] || "Loading…";
    $("copy").textContent = "Copy file";
    try {
      if (!cache[name]) {
        const r = await fetch(name);
        if (!r.ok) throw Error(r.status);
        cache[name] = await r.text();
      }
      $("text").textContent = cache[name];
    } catch (e) {
      $("text").textContent =
        `Could not load ${name} here. If you opened the page straight from a folder, open the file in an editor instead.`;
    }
    $("text").parentElement.scrollTop = 0;
  };
  Object.keys(FILES).forEach((n) => {
    const b = document.createElement("button");
    b.textContent = n;
    b.onclick = () => openFile(n);
    $("files").append(b);
  });
  $("code").onclick = () => {
    $("source").showModal();
    openFile("flowers.js");
  };
  $("close").onclick = () => $("source").close();
  $("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("text").textContent);
      $("copy").textContent = "Copied";
    } catch (e) {
      getSelection().selectAllChildren($("text"));
      $("copy").textContent = "Selected, press copy";
    }
  };

  /* ---------- open the garden as it was left ---------- */
  if (Array.isArray(saved.flowers)) {
    garden.load(saved.flowers);
    batches = garden.save().map(() => 1);
  }
  if (typeof saved.message === "string") {
    $("msg").value = saved.message.slice(0, 24);
    garden.write($("msg").value);
  }
  const linked = fromLink();
  pickSeed(garden.flowers[saved.seed] ? saved.seed : 0);
  setInk(INKS[saved.ink] ? saved.ink : 0);
  setHearts(saved.hearts !== false);
  setBed(saved.bed !== false);
  setHour(Number.isFinite(saved.hour) ? saved.hour : 0);
  if (linked) showSky();
  else if (garden.hour === 1) garden.home(true);
  planted(0);
  $("load").className = "off";
};

setTimeout(() => {
  try {
    startUI();
  } catch (e) {
    console.error(e);
    document.getElementById("load").textContent =
      "This garden needs WebGL 2. Try a recent version of Chrome, Safari, Edge or Firefox.";
  }
}, 60);
