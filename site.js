/* Runs the page: the lid and its stickers, the calculator network, and each project's demo.
   The network's weights are in capstone-data.js, and the rainfall and photo results are in data.js. */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement, reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const inOut = t => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
  const out = t => 1 - (1 - t) ** 4;
  const TAU = Math.PI * 2, OUT = 'cubic-bezier(0.23, 1, 0.32, 1)', FONT = '"Instrument Sans", sans-serif';
  const phone = matchMedia('(max-width: 896px)');

  const fit = cv => {
    const d = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight, cx = cv.getContext('2d');
    cv.width = Math.round(w * d); cv.height = Math.round(h * d); cx.setTransform(d, 0, 0, d, 0, 0);
    return { cx, w, h };
  };
  /* Calls draw(now, dt) every frame, but only while the element is on screen */
  const whileSeen = (el, draw) => {
    let on = false, last = 0;
    const loop = t => { if (!on) return; draw(t, Math.min(0.05, (t - last) / 1000)); last = t; requestAnimationFrame(loop); };
    new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) { last = performance.now(); requestAnimationFrame(loop); } }).observe(el);
  };
  const once = (els, margin, fn) => {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting || e.boundingClientRect.bottom < 0) { io.unobserve(e.target); fn(e.target); } }), { rootMargin: margin });
    els.forEach(el => io.observe(el));
  };
  once($$('[data-play]'), '0px 0px -30% 0px', el => {
    el.classList.add('on');
    setTimeout(() => el.classList.add('settled'), 900);
  });
  once($$('.stick'), '0px 0px -10% 0px', el => el.classList.add('on'));

  /* ---------- Every pause button stops and starts all the motion that runs by itself ---------- */
  let paused = reduced.matches;
  const pauses = $$('.pause'), onPause = [];
  const setPaused = v => {
    paused = v; root.classList.toggle('still', v); onPause.forEach(f => f());
    pauses.forEach(b => { b.classList.toggle('play', v); b.setAttribute('aria-label', v ? 'Play motion' : 'Pause motion'); });
  };
  pauses.forEach(b => { b.onclick = () => setPaused(!paused); });

  /* ---------- The lid turns up on its hinge as you scroll ---------- */
  const open = $('.open'), lid = $('.lid', open), deck = $('.deck'), shut = $('.shut'), last = $('.lid', shut), work = $('#work');
  const shade = document.createElement('i'); shade.className = 'shade'; lid.append(shade);
  let opens = false, p = -1, vh = innerHeight;
  const DELAY = [120, 0, 260, 190, 330, 70, 300, 150, 380, 440, 520];
  $$('.key').forEach((k, i) => k.style.setProperty('--k', `${DELAY[i]}ms`));
  const layout = () => {
    vh = open.classList.contains('open') && $('.pin').clientHeight && opens ? $('.pin').clientHeight : innerHeight;
    opens = !reduced.matches && deck.scrollHeight <= innerHeight + 2;
    root.classList.toggle('opens', opens);
    if (!opens) { lid.style.transform = deck.style.transform = deck.style.opacity = last.style.transform = ''; lid.classList.remove('gone'); shade.style.opacity = 0; p = -1; }
    turn();
  };
  function turn() {
    if (!opens) return;
    const v = clamp(-open.getBoundingClientRect().top / (vh * 0.8));
    if (v !== p) {
      p = v;
      lid.style.transform = p ? `rotateX(${(p * 98).toFixed(2)}deg)` : ''; lid.classList.toggle('gone', p > 0.98);
      shade.style.opacity = p * 0.5; deck.style.transform = p < 1 ? `scale(${lerp(0.93, 1, p)})` : ''; deck.style.opacity = lerp(0.3, 1, clamp(p * 1.6));
      if (p > 0.6) deck.classList.add('typed');
    }
    const c = clamp(shut.getBoundingClientRect().top / vh);
    last.style.transform = c > 0.001 ? `rotateX(${(c * 62).toFixed(2)}deg)` : '';
  }
  /* A key reached with the Tab key opens the lid first */
  deck.addEventListener('focusin', () => { if (opens && p < 1) scrollTo({ top: work.getBoundingClientRect().top + scrollY, behavior: 'instant' }); });

  /* ---------- Stickers can be dragged with a mouse. A short press still opens the project. ---------- */
  let top = 10;
  $$('.st').forEach(st => {
    let from = null, x = 0, y = 0, moved = false;
    st.draggable = false; st.ondragstart = e => e.preventDefault();
    st.onpointerdown = e => { if (e.pointerType === 'touch' || e.button) return; from = [e.clientX - x, e.clientY - y, e.clientX, e.clientY]; moved = false; st.setPointerCapture(e.pointerId); };
    st.onpointermove = e => {
      if (!from || (!moved && Math.hypot(e.clientX - from[2], e.clientY - from[3]) < 6)) return;
      const r = st.parentElement.getBoundingClientRect(), cx = st.offsetLeft, cy = st.offsetTop; moved = true; st.classList.add('held');
      x = clamp(e.clientX - from[0], -cx, r.width - cx); y = clamp(e.clientY - from[1], -cy, r.height - cy);
      st.style.setProperty('--dx', `${x}px`); st.style.setProperty('--dy', `${y}px`);
    };
    st.onpointerup = st.onpointercancel = () => { if (moved) st.style.zIndex = Math.min(++top, 19); from = null; st.classList.remove('held'); };
    st.onclick = e => { if (moved) { e.preventDefault(); moved = false; } };
  });

  /* ---------- The dock: a small sticker for each project, and a mark on the one you are reading ---------- */
  const dock = document.createElement('nav'); dock.className = 'dock'; dock.setAttribute('aria-label', 'Go to a project');
  dock.innerHTML = $$('.key').filter(k => $('img', k)).map(k => `<a href="${k.getAttribute('href')}"><img src="${$('img', k).getAttribute('src')}" width="40" height="40" loading="lazy" alt=""><span>${$('b', k).innerHTML}</span></a>`).join('') + '<a class="text" href="#contact">Say hello</a><a class="all" href="#work">All work</a>';
  document.body.append(dock);
  const links = $$('a:not(.text, .all)', dock), parts = links.map(a => $(a.getAttribute('href')));
  /* On phones and in short windows it shows only while you scroll up, so it never covers what you are reading */
  let was = scrollY, up = false;
  const mark = () => {
    if (Math.abs(scrollY - was) > 4) { up = scrollY < was; was = scrollY; }
    const h = innerHeight, i = parts.findIndex(s => { const r = s.getBoundingClientRect(); return r.top <= h / 2 && r.bottom > h / 2; });
    links.forEach((a, n) => { if (n === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    dock.classList.toggle('on', (up || (!phone.matches && h >= 780)) && open.getBoundingClientRect().bottom < h * 0.5 && shut.getBoundingClientRect().top > h * 0.7);
  };
  let due = false;
  const onScroll = [turn, mark];
  const scrolled = () => { if (due) return; due = true; requestAnimationFrame(() => { due = false; onScroll.forEach(f => f()); }); };
  addEventListener('scroll', scrolled, { passive: true });
  addEventListener('resize', () => { layout(); scrolled(); });
  reduced.addEventListener('change', e => { setPaused(e.matches); layout(); });
  document.fonts?.ready.then(layout);

  /* She dances on the lid once her pictures have loaded */
  addEventListener('load', () => {
    if (reduced.matches) return;
    const im = new Image(); im.src = 'images/stickers/chuvadu-dance.webp';
    im.decode().then(() => $('.open .s-lady').classList.add('dance')).catch(() => {});
  });

  /* ---------- Kudukka: the guide you pick changes the phone and the whole section ---------- */
  const kud = $('.kud'), GUIDES = $$('.guides button');
  const swap = (box, src) => {
    const old = $$('img', box).at(-1), im = old.cloneNode(); im.removeAttribute('loading'); im.src = src;
    im.decode().catch(() => {}).then(() => { if (box.dataset.want !== src) return; im.className = 'fresh'; box.append(im); setTimeout(() => $$('img', box).slice(0, -1).forEach(i => { if (box.lastElementChild === im) i.remove(); }), 320); });
    box.dataset.want = src;
  };
  GUIDES.forEach(b => { b.onclick = () => {
    const look = b.dataset.look; if (kud.dataset.look === look) return;
    kud.dataset.look = look; GUIDES.forEach(g => g.setAttribute('aria-pressed', g === b));
    swap($('.phone'), `images/kudukka/${look}.webp`); swap($('.scene'), `images/kudukka/${look}-place.webp`);
  }; });

  /* ---------- Kudukka: its own bill splitter, on a made-up bill ---------- */
  if (!window.KUDUKKA) $$('.split .needs-js, .paper').forEach(e => { e.hidden = true; });
  else (() => {
    const { readWho, shareBill, showUnits } = window.KUDUKKA, who = $('#who');
    const items = [['Cheese Burger', 1, 220], ['Mango Shake', 1, 140], ['Pizza', 2, 700], ['French Fries', 1, 120], ['Fresh Lime Soda', 3, 210]].map(([name, qty, n], i) => ({ id: `i${i}`, name, qty, amount: n * 100 }));
    const bill = { items, charges: [{ name: 'GST 5%', amount: 6950 }], total: 145950 };
    const rs = n => `₹${(n / 100).toLocaleString('en-IN', { minimumFractionDigits: n % 100 ? 2 : 0 })}`;
    const SAY = [who.value, 'Rahul and Thomas split the pizzas, I had the shake and the fries, and everyone shared the rest', 'Rahul had the burger, Thomas had a lassi'];
    const safe = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), list = a => a.map(l => `${showUnits(l.units)} ${l.item.name}`).join(', ');
    let n = 0;
    $('.items tbody').innerHTML = items.map(i => `<tr><td>${i.qty} ${i.name}</td><td>${rs(i.amount)}</td></tr>`).join('') + `<tr><td>GST 5%</td><td>${rs(6950)}</td></tr><tr class="total"><td>Total</td><td>${rs(bill.total)}</td></tr>`;
    const read = () => {
      const said = readWho(who.value, items, ['me', 'Rahul', 'Thomas'], []), done = shareBill(bill, said.claims);
      $('.shares').innerHTML = done.people.map(q => `<li><b>${q.who === 'me' ? 'You' : safe(q.who)}</b><b>${rs(q.total)}</b><span>${safe(list(q.parts))}</span></li>`).join('') || '<li><span>Say who had what, and the shares appear here.</span></li>';
      const odd = said.unknown.map(u => u.text).filter(Boolean), two = said.unsure.map(u => u.text).filter(Boolean);
      $('.missed').textContent = [odd.length && `Not on the bill: ${odd.join(', ')}.`, two.length && `This fits more than one item: ${two.join(', ')}.`, done.people.length && done.left.length && `Nobody had: ${list(done.left)}.`].filter(Boolean).join(' ');
    };
    let wait; who.oninput = () => { clearTimeout(wait); wait = setTimeout(read, 200); };
    $('.split form').onsubmit = e => e.preventDefault();
    $('.another').onclick = () => { n = (n + 1) % SAY.length; who.value = SAY[n]; read(); };
    read();
  })();

  /* ---------- Chuvadu: the app's own drawing code ---------- */
  if (!window.CHUVADU) $$('.chu .needs-js, .stage').forEach(e => { e.hidden = true; });
  else (() => {
    const { animate, MOVES, WORDS } = window.CHUVADU, stage = $('.stage'), svg = $('svg', stage), row = $('.moves'), steps = $('.steps');
    let move = Object.keys(WORDS)[0], lang = 'en', run = null, seen = false, size = '';
    row.innerHTML = Object.keys(WORDS).map(k => `<button type="button" data-move="${k}"></button>`).join('');
    const start = () => {
      const w = stage.clientWidth, h = stage.clientHeight; if (!w) return;
      run?.pause(); run = animate(svg, { id: move, ...MOVES[move] }, '#f9d98f', { ratio: w / h });
      /* On wide screens she stands on the right, beside the words */
      const [x, y, vw, vh] = svg.getAttribute('viewBox').split(' ').map(Number), k = phone.matches ? 1.06 : 1.2, W = vw * k, H = vh * k;
      svg.setAttribute('viewBox', `${x - (W - vw) / 2 - (phone.matches ? 0 : W * 0.21)} ${y - (H - vh) * 0.45} ${W} ${H}`);
      if (paused) run.at = 1500;
      go();
    };
    const go = () => { if (!run) return; if (seen && !paused) run.play(); else run.pause(); };
    const words = () => {
      $$('button', row).forEach(b => { b.textContent = WORDS[b.dataset.move][lang][0]; b.setAttribute('aria-pressed', b.dataset.move === move); });
      $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
      row.lang = steps.lang = lang; steps.innerHTML = WORDS[move][lang][2].map(t => `<li>${t}</li>`).join('');
      svg.setAttribute('aria-label', `A woman over 50 showing this exercise: ${WORDS[move].en[0]}`);
    };
    row.onclick = e => { const b = e.target.closest('button'); if (b) { move = b.dataset.move; words(); start(); } };
    $$('[data-lang]').forEach(b => { b.onclick = () => { lang = b.dataset.lang; words(); }; });
    words(); onPause.push(go);
    new ResizeObserver(() => { const s = `${stage.clientWidth}x${stage.clientHeight}`; if (s !== size) { size = s; start(); } }).observe(stage);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }).observe(stage);
  })();

  /* ---------- The restaurant call: the slip fills in as the caller says things ---------- */
  const slip = $('.slip');
  slip.dataset.stage = 0;
  $$('.call b').forEach(b => { if (b.textContent !== 'Check') b.insertAdjacentHTML('beforeend', '<span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>'); });
  once($$('.call li'), phone.matches ? '0px 0px -34% 0px' : '0px 0px -24% 0px', li => {
    li.classList.add('on');
    if (li.dataset.stage) slip.dataset.stage = Math.max(slip.dataset.stage, li.dataset.stage);
  });

  /* ---------- VisionAI: the slider filters the model's real results ---------- */
  const { boxes = [], rain = [] } = window.SITE || {}, conf = $('#conf'), layer = $('.boxes'), hits = $('.hits');
  const KEY = { bus: 'var(--yellow)', person: '#ff8d72', 'stop sign': 'var(--sky)' };
  let picked = -1;
  if (!boxes.length) $('.vision .needs-js').hidden = true;
  const pct = v => `${Math.round(v * 100)}%`;
  layer.innerHTML = boxes.map(([name, c, l, t, r, b], i) => `<div class="box${l > 600 ? ' flip' : ''}" style="--key:${KEY[name]};--wait:${[250, 370, 460, 530, 0, 0][i]}ms;left:${l / 8.1}%;top:${t / 10.8}%;width:${(r - l) / 8.1}%;height:${(b - t) / 10.8}%"><span>${name} ${pct(c)}</span></div>`).join('');
  hits.innerHTML = boxes.map(([name, c], i) => `<li><button type="button" aria-pressed="false" data-hit="${i}">${name} ${pct(c)}</button></li>`).join('');
  const show = i => { layer.classList.toggle('pick', i >= 0); $$('.box', layer).forEach((b, n) => b.classList.toggle('picked', n === i)); };
  function sift() {
    const min = conf.value / 100, n = boxes.filter(b => b[1] >= min).length;
    $('#conf-out').textContent = `${conf.value}%`;
    boxes.forEach((b, i) => { const no = b[1] < min; layer.children[i].classList.toggle('off', no); hits.children[i].hidden = no; if (no && picked === i) choose(-1); });
    $('.found b').textContent = n ? `${n} object${n > 1 ? 's' : ''} found.` : 'Nothing found.';
    $('.found span').textContent = min <= 0.25 ? 'It now finds the person half out of the frame, but calls a no-parking sign a stop sign.'
      : min < 0.85 ? 'Drag below 30% to see where it slips up.' : n ? 'A stricter setting drops people who are really there.' : 'It is never this sure about anything in this photo.';
  }
  function choose(i) { picked = i; $$('button', hits).forEach((b, n) => b.setAttribute('aria-pressed', n === i)); show(i); }
  if (boxes.length) { conf.oninput = sift; sift(); }
  $$('button', hits).forEach((b, i) => {
    b.onclick = () => choose(picked === i ? -1 : i);
    b.onpointerenter = e => { if (e.pointerType === 'mouse') show(i); };
    b.onpointerleave = () => show(picked);
  });

  /* ---------- Metro: a pin, and the real walk to the closest station that is open ---------- */
  const { metro, pets = [] } = window.SITE || {}, map = $('.map');
  if (!metro?.walks) $$('.metro .needs-js').forEach(e => { e.hidden = true; });
  else (() => {
    const { w: W, h: H, stations: S, lines, roads, water, home, share, starts, count: N } = metro;
    const NAMES = ['Purple Line', 'Green Line', 'Yellow Line', 'Pink Line'], COLORS = ['purple', 'green', 'yellow', 'pink'], KEYS = COLORS.map(k => `--key:var(--${k})`);
    const on = S.map((_, i) => lines.flatMap((l, k) => l.includes(i) ? [k] : [])), open = S.map((_, i) => i).filter(i => !S[i][3]);
    const path = l => 'M' + l.map(i => `${S[i][1]} ${S[i][2]}`).join('L');
    const cut = l => { const i = l.findIndex(n => S[n][3]); return i < 0 ? [l, []] : [l.slice(0, i), l.slice(i - 1)]; };

    /* Unpack the walking routes: where each point is, how far it is from a station, and which point comes next. */
    const X = new Float32Array(N), Y = new Float32Array(N), D = new Float32Array(N), NEXT = new Int32Array(N), TO = new Uint8Array(N);
    {
      const bytes = Uint8Array.from(atob(metro.walks), c => c.charCodeAt(0)), back = new Uint16Array(bytes.buffer, 0, N), step = new Int8Array(bytes.buffer, 2 * N), trail = [], g = [0, 0, 0];
      const spot = [new Int16Array(N), new Int16Array(N), new Int16Array(N)];
      let s = -1;
      for (let i = 0; i < N; i++) {
        if (back[i] === 65535) { const [station, ...at] = starts[++s]; g[0] = station; trail.length = 0; NEXT[i] = -1; spot.forEach((v, k) => { v[i] = at[k]; }); }
        else {
          trail.length -= back[i]; const p = NEXT[i] = trail.at(-1);
          spot[0][i] = spot[0][p] + step[i]; spot[1][i] = spot[1][p] + step[N + i]; spot[2][i] = spot[2][p] + bytes[4 * N + i];
        }
        trail.push(i); TO[i] = g[0]; X[i] = spot[0][i] / 100; Y[i] = spot[1][i] / 100; D[i] = spot[2][i] / 100;
      }
    }
    /* The closest place on any route within 400 m of the pin. */
    const closest = (x, y) => {
      let best = 0.16, found = null;
      for (let i = 0; i < N; i++) {
        const p = NEXT[i]; if (p < 0 || Math.abs(X[i] - x) > 1.7 || Math.abs(Y[i] - y) > 1.7) continue;
        const dx = X[p] - X[i], dy = Y[p] - Y[i], t = clamp(((x - X[i]) * dx + (y - Y[i]) * dy) / (dx * dx + dy * dy || 1), 0, 1), a = X[i] + t * dx, b = Y[i] + t * dy, q = (a - x) ** 2 + (b - y) ** 2;
        if (q < best) { best = q; found = { i, x: a, y: b, d: D[i] + t * (D[p] - D[i]) }; }
      }
      return found;
    };
    /* Every stretch of street within this walk, as one path. */
    const walks = {}, walk = v => walks[v] ??= (() => {
      let o = '';
      for (let i = 0; i < N; i++) {
        const p = NEXT[i]; if (p < 0 || D[p] >= v) continue;
        const t = D[i] <= v ? 1 : (v - D[p]) / (D[i] - D[p]);
        o += `M${X[p].toFixed(2)} ${Y[p].toFixed(2)}L${(X[p] + t * (X[i] - X[p])).toFixed(2)} ${(Y[p] + t * (Y[i] - Y[p])).toFixed(2)}`;
      }
      return o;
    })();

    /* Two layers, so moving the pin never redraws the streets. */
    map.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><path class="lake" d="${water}"/><path class="road" d="${roads}"/><g class="zone">${open.map(i => `<circle cx="${S[i][1]}" cy="${S[i][2]}"/>`).join('')}</g><path class="walk"/></svg><svg viewBox="0 0 ${W} ${H}" aria-hidden="true">`
      + lines.map((l, k) => { const [a, b] = cut(l); return `<path class="rail" pathLength="1" style="${KEYS[k]}" d="${path(a)}"/>${b.length ? `<path class="later" style="${KEYS[k]}" d="${path(b)}"/>` : ''}`; }).join('')
      + `<g class="stops">${S.map((s, i) => `<circle class="stop" style="${KEYS[on[i][0]]}" cx="${s[1]}" cy="${s[2]}"/>`).join('')}</g><path class="route"/><g class="pin"><circle class="ring"/><circle class="dot"/></g></svg>`
      + [['Purple Line', 'Whitefield', -0.3, -1.1, 0, 1], ['Green Line', 'Madavara', 0.7, -0.1, 1], ['Yellow Line', 'Bommasandra', -0.7, 0, 2, 1], ['Pink Line', 'Kalena Agrahara', -0.7, 0.1, 3, 1], ['Majestic', 'Majestic', -0.4, -0.9, -1, 1], ['MG Road', 'MG Road', 0.5, 0.75, -1]]
        .map(([t, n, dx, dy, k, end]) => { const s = S.find(q => q[0] === n); return `<b class="${k < 0 ? 'place' : 'line'}${end ? ' end' : ''}" aria-hidden="true" style="${KEYS[k] || ''};left:${(s[1] + dx) / W * 100}%;top:${(s[2] + dy) / H * 100}%">${t}</b>`; }).join('');
    const stops = $$('.stop', map), pin = $('.pin', map), route = $('.route', map), area = $('.walk', map), zones = $$('.zone circle', map);
    const far = d => d < 0.995 ? `${Math.round(d * 100) * 10} m` : `${d.toFixed(1)} km`, size = v => v < 1 ? `${v * 1000} m` : `${v} km`;
    let at = home, km = 1, last = -1, moved = false, now = null;

    /* The close-up: the route as a solid line, and the straight line dashed. */
    const close = $('.close'), LAKES = new Path2D(water), ROADS = new Path2D(roads);
    const draw = () => {
      const w = close.clientWidth, h = close.clientHeight, r = Math.min(2, devicePixelRatio || 1); if (!w || !now) return;
      if (close.width !== Math.round(w * r)) { close.width = Math.round(w * r); close.height = Math.round(h * r); }
      const cx = close.getContext('2d'), css = getComputedStyle(close), color = n => css.getPropertyValue(`--${n}`);
      const all = [at, now.goal, ...now.line], xs = all.map(p => p[0]), ys = all.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const k = Math.min((w - 80) / (x1 - x0 || 0.01), (h - 64) / (y1 - y0 || 0.01), h / 0.9), ox = w / 2 - (x0 + x1) / 2 * k, oy = h / 2 - (y0 + y1) / 2 * k;
      const px = p => [p[0] * k + ox, p[1] * k + oy], [l, t, rt, bt] = [-ox / k - 0.2, -oy / k - 0.2, (w - ox) / k + 0.2, (h - oy) / k + 0.2];
      cx.setTransform(r, 0, 0, r, 0, 0); cx.clearRect(0, 0, w, h); cx.lineCap = cx.lineJoin = 'round';
      cx.save(); cx.translate(ox, oy); cx.scale(k, k); cx.fillStyle = color('lake'); cx.fill(LAKES); cx.strokeStyle = color('road');
      cx.lineWidth = 2 / k; cx.beginPath();
      for (let i = 0; i < N; i++) { const p = NEXT[i]; if (p >= 0 && X[i] > l && X[i] < rt && Y[i] > t && Y[i] < bt) { cx.moveTo(X[i], Y[i]); cx.lineTo(X[p], Y[p]); } }
      cx.stroke(); cx.lineWidth = 5 / k; cx.stroke(ROADS); cx.restore();
      const trace = ps => { cx.beginPath(); ps.forEach(p => cx.lineTo(...px(p))); cx.stroke(); };
      cx.lineWidth = 4; lines.forEach((q, i) => { cx.strokeStyle = color(COLORS[i]); trace(cut(q)[0].map(n => [S[n][1], S[n][2]])); });
      cx.strokeStyle = color('ink'); cx.lineWidth = 2; cx.setLineDash([2, 6]); trace([at, now.goal]); cx.setLineDash([]); cx.lineWidth = 4; if (now.line.length) trace(now.line);
      const dot = (p, size, fill, edge) => { cx.beginPath(); cx.arc(...px(p), size, 0, 7); cx.fillStyle = fill; cx.fill(); cx.strokeStyle = edge; cx.lineWidth = 3; cx.stroke(); };
      open.forEach(n => dot([S[n][1], S[n][2]], 5, color('land'), color(COLORS[on[n][0]])));
      dot(at, 7, color('hot'), color('land'));
    };

    const place = (x, y, say) => {
      at = [clamp(x, 0, W), clamp(y, 0, H)];
      const [d, n] = open.map(i => [Math.hypot(S[i][1] - at[0], S[i][2] - at[1]), i]).sort((p, q) => p[0] - q[0])[0], hit = closest(...at), to = hit ? TO[hit.i] : n, line = [];
      if (hit) { line.push([hit.x, hit.y]); for (let i = NEXT[hit.i]; i >= 0; i = NEXT[i]) line.push([X[i], Y[i]]); }
      now = { d, line, walk: hit ? hit.d : Infinity, goal: [S[n][1], S[n][2]] };
      pin.style.transform = `translate(${at[0]}px, ${at[1]}px)`; route.setAttribute('d', line.length ? 'M' + line.map(p => p.map(v => v.toFixed(2)).join(' ')).join('L') : '');
      if (to !== last) { stops[last]?.classList.remove('near'); stops[to].classList.add('near'); last = to; }
      $('.from').textContent = `From ${moved ? 'your pin' : 'CHRIST University'}`;
      $('.nearest').textContent = S[to][0];
      const names = on[to].filter(k => k < 3 || !S[to][3]).map(k => NAMES[k]).join(' and ');
      $('.away').innerHTML = `<i style="${KEYS[on[to][0]]}"></i>${names}. ${hit ? `${far(hit.d)} on foot, about ${Math.max(1, Math.round(hit.d / 0.08))} min.` : `${far(d)} in a straight line.`}`;
      $('.then').textContent = !hit ? (d < 4 ? 'There is no street on this map near your pin.' : 'That is too far to walk, so there is no route here.') : n === to ? `The straight line is ${far(d)}.` : `In a straight line, ${S[n][0]} is closer: ${far(d)}.`;
      zone(); draw();
      if (say) $('#metro-live').textContent = `${S[to][0]}. ${$('.away').textContent} ${$('.then').textContent} ${$('.inside').textContent}`;
    };
    const zone = () => {
      $('.inside').textContent = `${moved ? 'Your pin' : 'The university'} is ${now.walk <= km ? `within a ${size(km)} walk` : now.d <= km ? `inside the ${size(km)} circle, but not within a ${size(km)} walk` : `outside the ${size(km)} circles`}.`;
      $('.share').textContent = `The jagged areas inside the circles are within a ${size(km)} walk of a station. They hold only ${share[km]}% of the streets in the circles.`;
    };
    const reach = v => { km = v; area.setAttribute('d', walk(v)); zones.forEach(z => { z.style.r = `${v}px`; }); $$('[data-km]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.km === v)); };
    reach(1); place(...home);
    new ResizeObserver(draw).observe(close); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', draw);
    $$('[data-km]').forEach(b => { b.onclick = () => { reach(+b.dataset.km); zone(); $('#metro-live').textContent = `${$('.inside').textContent} ${$('.share').textContent}`; }; });
    const put = (e, say) => { const r = map.getBoundingClientRect(); moved = true; place((e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H, say); };
    /* A click or tap drops the pin. A mouse can also drag it, and a finger still scrolls the page. */
    let down = null;
    map.onpointerdown = e => { if (e.pointerType === 'mouse' && e.button === 0) { down = [e.clientX, e.clientY]; map.setPointerCapture(e.pointerId); } };
    map.onpointermove = e => { if (down && (map.classList.contains('drag') || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4)) { map.classList.add('drag'); put(e); } };
    map.onpointerup = map.onpointercancel = () => { down = null; map.classList.remove('drag'); };
    map.onclick = e => put(e, true);
    map.onkeydown = e => {
      const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!v || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.shiftKey ? 2 : 0.4; e.preventDefault(); moved = true; place(at[0] + v[0] * k, at[1] + v[1] * k, true);
    };
  })();

  /* ---------- Pets: guess the breed, then light up what the model looked at ---------- */
  const quiz = $('.quiz');
  if (!pets.length) $('.guess').hidden = true;
  else (() => {
    const photo = $('.pet'), img = $('img', photo), heat = $('canvas', photo), list = $('.options'), told = $('.told'), [next, hide] = $$('.next button');
    const ALT = ['A brown spotted cat’s head against a bright blue background', 'A black cat with green eyes on a tartan blanket', 'A cream cat with dark ears and blue eyes in a kitchen', 'A black and white dog lying on sand beside a toy football'];
    const LOOK = ['The head pointed most to it. The first version said Maine Coon.', 'The first version said British Shorthair, and never found a Bombay.', 'It was 98% sure. Ragdolls and Birmans look alike.', 'It was 99% sure. It mixes up these two breeds most often.'];
    let n = 0, you = 0, it = 0, done = false;
    const paint = g => {
      const cx = heat.getContext('2d'), { width: w, height: h } = heat, px = cx.createImageData(w, h);
      const v = (r, c) => g[clamp(r, 0, 6) * 7 + clamp(c, 0, 6)] / 99, ease = t => t * t * (3 - 2 * t);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const fy = (y + 0.5) / h * 7 - 0.5, fx = (x + 0.5) / w * 7 - 0.5, r = Math.floor(fy), c = Math.floor(fx), ty = ease(fy - r), tx = ease(fx - c), i = (y * w + x) * 4;
        px.data[i] = 13; px.data[i + 1] = 22; px.data[i + 2] = 19; px.data[i + 3] = 225 * (1 - lerp(lerp(v(r, c), v(r, c + 1), tx), lerp(v(r + 1, c), v(r + 1, c + 1), tx), ty));
      }
      cx.putImageData(px, 0, 0);
    };
    const show = () => {
      const p = pets[n]; done = false;
      photo.classList.remove('lit', 'flat'); if (!img.src.endsWith(p.img)) img.src = `images/${p.img}`; img.alt = ALT[n]; paint(p.heat);
      $('.count').textContent = `Photo ${n + 1} of ${pets.length}`; told.textContent = 'Pick one to see the model’s answer.'; next.hidden = hide.hidden = true;
      list.innerHTML = p.options.map(o => `<button type="button">${o}</button>`).join('');
    };
    list.onclick = e => {
      const b = e.target.closest('button'); if (!b || done) return;
      const p = pets[n], mine = b.textContent, right = mine === p.breed, good = p.says === p.breed; done = true; you += right; it += good;
      $$('button', list).forEach(o => {
        const name = o.textContent, v = p.top.find(t => t[0] === name)?.[1] ?? 0;
        o.setAttribute('aria-disabled', 'true'); o.classList.add('shown'); o.classList.toggle('true', name === p.breed);
        const tags = [name === mine && 'your guess', name === p.breed && 'correct'].filter(Boolean).join(', ');
        o.innerHTML = `${name}${tags ? ` <small>${tags}</small>` : ''}<output>${v > 99 ? 'over 99' : v || 'under 1'}%</output>`;
        o.offsetWidth; o.style.setProperty('--p', v / 100);
      });
      told.innerHTML = `<b>${right && good ? 'You’re both right.' : right ? `You got it. The model said ${p.says}.` : good ? `It’s a ${p.breed}, and the model got it.` : `It’s a ${p.breed}. The model said ${p.says}${mine === p.says ? ' too' : ''}.`}</b> ${LOOK[n]}${n === pets.length - 1 ? ` You got ${you} of ${pets.length}, and the model got ${it}.` : ''}`;
      photo.classList.add('lit'); next.hidden = hide.hidden = false; hide.textContent = 'Hide the heatmap';
      next.textContent = n === pets.length - 1 ? 'Play again' : 'Next photo';
      if (n < pets.length - 1) new Image().src = `images/${pets[n + 1].img}`;
    };
    hide.onclick = () => { hide.textContent = photo.classList.toggle('flat') ? 'Show the heatmap' : 'Hide the heatmap'; };
    next.onclick = () => { n = (n + 1) % pets.length; if (!n) you = it = 0; show(); $('button', list).focus({ preventScroll: true }); photo.scrollIntoView({ block: 'nearest' }); };
    show();
  })();

  /* ---------- Rain: one row a year, one line a day, and drops that follow the same data ---------- */
  if (rain.length) (() => {
    const cv = $('#drops'), box = $('.years'), sec = cv.parentElement, still = document.createElement('canvas');
    const FIRST = Date.UTC(2019, 0, 1), YEARS = [2019, 2020, 2021, 2022, 2023];
    const days = rain.map((v, i) => { const d = new Date(FIRST + i * 864e5), y = d.getUTCFullYear(); return { v: v / 10, d, row: y - 2019, x: (d - Date.UTC(y, 0, 1)) / 864e5 / 366 }; });
    const wet = new Float32Array(366), cnt = new Float32Array(366);
    days.forEach(p => { const k = Math.round(p.x * 366); if (p.v >= 0) for (let j = -7; j <= 7; j++) { const q = (k + j + 366) % 366; wet[q] += p.v; cnt[q]++; } });
    const cum = []; wet.reduce((s, v, i) => cum[i] = s + v / cnt[i], 0);
    const pickDay = () => { const r = Math.random() * cum[365]; let lo = 0, hi = 365; while (lo < hi) { const m = lo + hi >> 1; if (cum[m] < r) lo = m + 1; else hi = m; } return (lo + Math.random()) / 366; };
    let g, L, T, W, gap, scale, drops = [], begun = 0, cached = false, wind = 0, target = 0, hover = null, font;

    const place = () => {
      g = fit(cv); const a = box.getBoundingClientRect(), s = sec.getBoundingClientRect(), narrow = g.w < 700;
      const gut = narrow ? 34 : 56; L = a.left - s.left + gut; W = a.width - gut; T = a.top - s.top + 28; gap = (a.height - 80) / 5; scale = gap / 62; font = narrow ? 12 : 14;
      drops = Array.from({ length: Math.round(Math.min(g.w, 1500) / 6) }, () => seed({}, true));
      cached = false; show(performance.now(), 0);
    };
    const seed = (p, spread) => { p.x = pickDay(); p.z = 0.4 + Math.random() * 0.6; p.y = spread ? Math.random() * T : -30 - Math.random() * 200; p.hit = 0; return p; };
    /* Each line falls from its row, left to right through the year */
    const chart = (cx, t) => {
      cx.font = `500 ${font}px ${FONT}`; cx.textBaseline = 'middle';
      const step = W / 366, lw = Math.max(0.8, step * 0.5);
      YEARS.forEach((y, r) => { cx.globalAlpha = 1; cx.textAlign = 'left'; cx.fillStyle = '#d6e0fb'; cx.fillText(y, L - (font === 12 ? 34 : 56), T + r * gap + 5); });
      ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].forEach((m, i) => { if (font === 12 && i % 3) return; cx.fillText(m, L + (Date.UTC(2020, i, 1) - Date.UTC(2020, 0, 1)) / 864e5 / 366 * W, T + 5 * gap + 36); });
      for (const p of days) {
        const x = L + p.x * W, y = T + p.row * gap;
        if (p.v < 0) continue;
        const k = out(clamp((t - p.x * 700 - p.row * 90) / 700)), len = (1.5 + p.v * scale) * k;
        cx.globalAlpha = 0.35 + Math.min(0.6, p.v / 45); cx.fillStyle = p.v > 60 ? '#ffc62b' : '#e4ecff';
        cx.fillRect(x, y, lw, len);
      }
      cx.globalAlpha = 1;
    };
    const show = (now, dt) => {
      const { cx, w, h } = g, t = reduced.matches ? 1e6 : begun ? now - begun : 0;
      cx.clearRect(0, 0, w, h);
      if (!paused) wind += (target - wind) * Math.min(1, dt * 2);
      cx.strokeStyle = '#e4ecff'; cx.lineCap = 'round';
      for (const p of drops) {
        const x = L + p.x * W;
        if (p.hit) {
          cx.globalAlpha = (1 - p.hit) * 0.45 * p.z; cx.lineWidth = 1; cx.beginPath(); cx.ellipse(x, T - 4, p.hit * 12 * p.z, p.hit * 3 * p.z, 0, 0, TAU); cx.stroke();
          if (!paused && (p.hit += dt * 3) >= 1) seed(p);
          continue;
        }
        if (!paused) p.y += dt * 900 * p.z;
        const len = 24 * p.z, lean = (T - p.y) * wind;      /* leans with the pointer, but always lands on its own day */
        cx.globalAlpha = (w < 700 ? 0.28 : 0.5) * p.z; cx.lineWidth = 1.5 * p.z; cx.beginPath(); cx.moveTo(x - lean, p.y); cx.lineTo(x - lean - len * wind, p.y - len); cx.stroke();
        if (p.y >= T - 4) p.hit = 0.01;
      }
      cx.globalAlpha = 1;
      if (t < 1900) chart(cx, t);
      else {
        if (!cached) { still.width = cv.width; still.height = cv.height; const c2 = still.getContext('2d'); c2.setTransform(cv.width / w, 0, 0, cv.height / h, 0, 0); chart(c2, 1e6); cached = true; }
        cx.drawImage(still, 0, 0, w, h);
      }
      if (hover) { const x = L + hover.x * W, y = T + hover.row * gap; cx.fillStyle = '#ffc62b'; cx.fillRect(x - 1, y, Math.max(3, W / 366), 1.5 + Math.max(0, hover.v) * scale); cx.beginPath(); cx.arc(x + 0.5, y, 4, 0, TAU); cx.fill(); }
    };
    const day = $('.day'), rest = day.innerHTML;
    const point = e => {
      const r = cv.getBoundingClientRect(), x = clamp((e.clientX - r.left - L) / W, 0, 0.9999), row = clamp(Math.floor((e.clientY - r.top - T) / gap), 0, 4);
      hover = days.find(p => p.row === row && p.x >= x - 0.5 / 366) || null;
      if (hover) day.innerHTML = `<b>${hover.d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</b> <span>${hover.v < 0 ? 'no value' : hover.v.toFixed(1) + ' mm'}</span>`;
    };
    box.addEventListener('pointermove', point); box.addEventListener('pointerdown', point);
    box.addEventListener('pointerleave', () => { hover = null; day.innerHTML = rest; });
    sec.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') target = (0.5 - e.clientX / innerWidth) * 0.35; });
    once([box], '0px 0px -25% 0px', () => { begun = performance.now(); });
    new ResizeObserver(place).observe(cv); whileSeen(cv, show); document.fonts?.ready.then(() => { cached = false; });
  })();

  /* ---------- Contact: copying the address makes the stickers jump ---------- */
  (() => {
    const copy = $('.copy'), label = $('span', copy), HOP = [0, 90, 40, 150, 60, 190, 20, 120]; let back;
    $$('.shut .st').forEach((s, i) => { s.style.setProperty('--h', `${HOP[i]}ms`); s.addEventListener('animationend', () => s.classList.remove('hop')); });
    copy.onclick = async () => {
      let ok = true;
      try { await navigator.clipboard.writeText($('.email').textContent); } catch { ok = false; }
      if (ok) $$('.shut .st').forEach(s => s.classList.add('hop')); else getSelection().selectAllChildren($('.email'));
      label.textContent = ok ? 'Address copied' : 'Press Ctrl+C';
      clearTimeout(back); back = setTimeout(() => { label.textContent = 'Copy address'; }, 2400);
    };
  })();

  setPaused(paused); layout(); mark();

  /* ---------- The network: 63 inputs, two layers of 512 neurons, 42 outputs ---------- */
  const D = window.CAPSTONE;
  if (!D) { root.classList.add('no-net'); $('.open .s-flower').innerHTML = '<img src="images/stickers/flower.webp" width="400" height="400" alt="">'; return; }
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const L = D.layers.map(l => ({ out: l.out, in: l.in, w: new Int8Array(bytes(l.w).buffer), s: new Float32Array(bytes(l.s).buffer), b: new Float32Array(bytes(l.b).buffer) }));
  const SIGN = ['+', '−', '×'], BAD = 121;

  function think(a, b, op, off = -1) {
    const x = new Float32Array(63);
    [a, b].forEach((n, i) => [100, 10, 1].forEach((p, j) => { x[i * 30 + j * 10 + Math.floor(n / p) % 10] = 1; }));
    x[60 + op] = 1;
    const pass = (l, v) => {
      const r = new Float32Array(l.out);
      for (let o = 0; o < l.out; o++) { let s = 0; for (let i = 0, k = o * l.in; i < l.in; i++) if (v[i]) s += l.w[k + i] * v[i]; r[o] = s * l.s[o] + l.b[o]; }
      return r;
    };
    const relu = v => v.map(z => Math.max(0, z));
    const h1 = relu(pass(L[0], x)), h2 = relu(pass(L[1], h1));
    if (off >= 0) h2[off] = 0;
    const y = pass(L[2], h2);
    let value = 0;
    for (let d = 0; d < 4; d++) { let best = 0; for (let k = 1; k < 10; k++) if (y[2 + d * 10 + k] > y[2 + d * 10 + best]) best = k; value = value * 10 + best; }
    const act = new Float32Array(1024); act.set(h1); act.set(h2, 512);
    return { act, value: y[1] > y[0] ? -value : value, truth: op === 0 ? a + b : op === 1 ? a - b : a * b };
  }

  /* ---------- Petals: 16 rings of 64, grouped by the operation each neuron prefers ---------- */
  const N = 1024, GROW = 1.085, R0 = 1 / GROW ** 15.7, DIM = '#8b939e', INK = '#f2f4f6';
  const rgb = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)), COL = ['#ffc62b', '#ff6a3d', '#5cc8f2'].map(rgb), css = c => `rgb(${c.map(Math.round)})`, CSS = COL.map(css);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const pref = [], ringOf = new Float32Array(N), angOf = new Float32Array(N), radOf = new Float32Array(N);
  for (let i = 0; i < N; i++) { const r = D.rates.map(q => q[i]); pref[i] = Math.max(...r) ? r.indexOf(Math.max(...r)) : 3; }
  for (const layer of [0, 1]) {
    Array.from({ length: 512 }, (_, i) => i + layer * 512).sort((a, b) => pref[a] - pref[b] || a - b).forEach((n, slot) => {
      const ring = slot % 8; ringOf[n] = ring + layer * 8.7; radOf[n] = R0 * GROW ** ringOf[n];
      angOf[n] = (Math.floor(slot / 8) + (ring % 2) / 2) / 64 * TAU - Math.PI / 2;
    });
  }
  const petal = (cx, x, y, len, wid, th, alpha, fill) => { cx.globalAlpha = alpha; cx.fillStyle = fill; cx.beginPath(); cx.ellipse(x, y, len, wid, th, 0, TAU); cx.fill(); };
  /* A flower remembers which petals are lit. A new sum spreads from the middle outwards. */
  const flower = () => {
    const f = { to: new Float32Array(N), cur: new Float32Array(N), start: -1e9 };
    f.run = r => { for (let i = 0; i < N; i++) f.to[i] = Math.min(1, r.act[i] / (D.max[i] * 0.6 || 1)) ** 0.5; f.start = performance.now(); if (paused) f.cur.set(f.to); };
    f.step = (i, now, dt) => {
      const on = now - f.start - ringOf[i] * 45;
      if (on > 0) f.cur[i] += (f.to[i] - f.cur[i]) * (1 - Math.exp(-dt * 9));
      return on > 0 && on < 900 && !paused ? Math.exp(-on / 170) * f.to[i] : 0;
    };
    return f;
  };
  const SHOW = [[456, 789, 0], [805, 317, 1], [73, 68, 2], [999, 1, 0], [42, 500, 1], [12, 12, 2]];
  let spin = 0;

  /* ---------- On the lid: the same network as a sticker, and trains on the metro map ---------- */
  (() => {
    const cv = $('.open .s-flower canvas'), f = flower(); let g, k = 0, next = 0;
    const place = () => { g = fit(cv); }; new ResizeObserver(place).observe(cv); place();
    f.run(think(...SHOW[0])); f.cur.set(f.to);
    const { stations: S, lines } = window.SITE?.metro ?? {}, box = $('.open .s-metro'), trains = [];
    if (S) {
      const e = 1.378, xs = S.map(s => s[1]), ys = S.map(s => s[2]), x0 = Math.min(...xs) - e, y0 = Math.min(...ys) - e;
      box.insertAdjacentHTML('beforeend', `<svg class="trains" viewBox="${x0} ${y0} ${Math.max(...xs) - x0 + e} ${Math.max(...ys) - y0 + e}" aria-hidden="true"></svg>`);
      lines.forEach((l, n) => {
        const cutAt = l.findIndex(i => S[i][3]), pts = (cutAt < 0 ? l : l.slice(0, cutAt)).map(i => [S[i][1], S[i][2]]); if (pts.length < 3) return;
        const far = [0]; pts.forEach((q, i) => { if (i) far.push(far[i - 1] + Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1])); });
        for (const o of n < 2 ? [0.1, 0.62] : [0.3]) { const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('r', 0.62); $('.trains', box).append(c); trains.push({ c, pts, far, at: o * 2 * far.at(-1) }); }
      });
    }
    const ride = t => {
      const L = t.far.at(-1), d = t.at % (2 * L), s = d > L ? 2 * L - d : d; let i = 1; while (i < t.far.length - 1 && t.far[i] < s) i++;
      const u = (s - t.far[i - 1]) / (t.far[i] - t.far[i - 1] || 1), [a, b] = [t.pts[i - 1], t.pts[i]];
      t.c.setAttribute('cx', lerp(a[0], b[0], u).toFixed(2)); t.c.setAttribute('cy', lerp(a[1], b[1], u).toFixed(2));
    };
    trains.forEach(ride);
    whileSeen(cv, (now, dt) => {
      if (!paused) { spin += dt * 0.05; if (now > next) { if (next) f.run(think(...SHOW[++k % SHOW.length])); next = now + 2600; } trains.forEach(t => { t.at += dt * 2.2; ride(t); }); }
      const { cx, w, h } = g, R = w * 0.44; cx.clearRect(0, 0, w, h);
      for (let i = 0; i < N; i++) {
        const fl = f.step(i, now, dt), a = Math.min(1, f.cur[i] + fl), u = radOf[i] * R, th = angOf[i] + spin;
        petal(cx, w / 2 + Math.cos(th) * u, h / 2 + Math.sin(th) * u, u * (0.031 + 0.024 * a), u * (0.021 + 0.018 * a), th, 0.2 + 0.8 * a, pref[i] === 3 || a < 0.03 ? DIM : CSS[pref[i]]);
      }
      cx.globalAlpha = 1;
    });
  })();

  /* ---------- The lab: the flower beside the three parts of the capstone ---------- */
  const cv = $('#net'), lab = $('.lab'), sum = $('.sum'), ans = $('.ans'), status = $('.status'), toggle = $('.switch'), ask = $('.ask'), blocks = $$('.block'), slider = $('#epoch');
  const IDLE = status.textContent, CAP = 'It learned multiplication up to 99 × 99, so larger numbers become 99.';
  const CLOCK = 'Each dot is a number from 0 to 96. After training, adding 1 moves the hand to the next dot.';
  const TELL = () => part === 2 ? CLOCK : result.capped ? CAP : result.value !== result.truth ? `Wrong. The right answer is ${result.truth}.` : part ? 'Correct.' : IDLE;
  const f = flower(), px = new Float32Array(N), py = new Float32Array(N);
  let G, part = -1, off = false, result, shown = true, user = false, turnNo = 0, nextAt = 0, hover = -1;
  let morph = 0, dim = 0, epoch = 0, want = 0, auto = 0;

  /* 97 numbers, scaled to fill the view at each stage of training */
  const P = 97, fitPts = pts => { const m = 1.32 * pts.reduce((s, q) => s + Math.hypot(...q), 0) / pts.length; return pts.map(q => { const s = Math.max(m, Math.hypot(...q) / 1.1); return [q[0] / s, q[1] / s]; }); };
  const stages = D.k1.map(fitPts), wheel = Array.from({ length: P }, (_, i) => { const t = i / P * 3, k = Math.floor(t); return css(mix(COL[k], COL[(k + 1) % 3], t - k)); });
  const at = (arr, e) => { let i = 0; while (i < arr.length - 2 && arr[i + 1][0] < e) i++; const a = arr[i], b = arr[i + 1], t = clamp((e - a[0]) / (b[0] - a[0])); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };

  function run(a, b, op, say, capped) {
    result = { a, b, op, capped, ...think(a, b, op, off ? BAD : -1) }; f.run(result); shown = false;
    $('.q', sum).textContent = `${a} ${SIGN[op]} ${b}`; ans.textContent = ''; $('#a').value = a; $('#b').value = b;
    $$('.ops button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.op === op));
    if (paused) reveal();
    if (say) $('#live').textContent = `The network answers ${result.value}`;
  }
  function reveal() {
    shown = true; ans.textContent = String(result.value).replace('-', '−'); sum.classList.toggle('wrong', result.value !== result.truth);
    if (!paused) ans.animate([{ opacity: 0, transform: 'scale(0.94)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: OUT });
    status.textContent = TELL();
  }
  function setOff(v) { off = v; toggle.setAttribute('aria-checked', !v); ask.classList.toggle('right', v); $('.big-says').textContent = v ? '100' : '0'; }
  function enter(n) {
    part = n; user = false; hover = -1;
    lab.classList.toggle('sums', n === 0); lab.classList.toggle('clocks', n === 2);
    if (n === 0) { run(...SHOW[turnNo % SHOW.length]); nextAt = performance.now() + 3400; }
    if (n === 1) run(99, 1, 0);
    if (n === 2) { status.textContent = CLOCK; if (!auto) { auto = performance.now(); if (paused) { auto = -1; want = epoch = 3000; } } }
  }
  const pick = () => { const h = innerHeight * (phone.matches ? 0.72 : 0.5); let n = 0; blocks.forEach((b, i) => { if (b.getBoundingClientRect().top < h) n = i; }); if (n !== part) enter(n); };
  onScroll.push(pick);

  const mine = (op = result.op) => {
    user = true;
    const max = op === 2 ? 99 : 999, read = id => parseInt($(id).value.replace(/\D/g, '') || 0, 10), a = read('#a'), b = read('#b');
    run(Math.min(a, max), Math.min(b, max), op, true, a > max || b > max);
  };
  $('.try').onsubmit = e => { e.preventDefault(); mine(); };
  $$('.try input').forEach(i => { i.onfocus = () => { user = true; i.select(); }; i.onchange = () => mine(); });
  $$('.ops button').forEach(b => { b.onclick = () => mine(+b.dataset.op); });
  toggle.onclick = () => { setOff(!off); run(99, 1, 0, true); };
  slider.oninput = () => { auto = -1; want = +slider.value; };

  const JOB = ['additions', 'subtractions', 'multiplications'];
  const probe = e => {
    if (part === 2 || !G) return;
    const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top; let best = -1, bd = G.w * 0.024;
    for (let i = 0; i < N; i++) { const d = Math.hypot(px[i] - mx, py[i] - my); if (d < bd) { bd = d; best = i; } }
    if (best === hover) return;
    hover = best; const q = pref[best];
    if (shown) status.textContent = best < 0 ? TELL() : q === 3 ? `Layer 2, neuron ${best - 512} never fires.` : `Layer ${best < 512 ? 1 : 2}, neuron ${best % 512} fires for ${D.rates[q][best]}% of ${JOB[q]}.`;
  };
  cv.addEventListener('pointermove', probe); cv.addEventListener('pointerdown', probe);
  cv.addEventListener('pointerleave', () => { hover = -1; if (shown) status.textContent = TELL(); });

  const pace = t => t < 0.2 ? t / 0.2 * 600 : t < 0.75 ? 600 + (t - 0.2) / 0.55 * 500 : 1100 + (t - 0.75) / 0.25 * 1900;
  function frame(now, dt) {
    const { cx, w, h } = G, quick = paused, C = w / 2, R = w * 0.455, go = (v, t, rate) => quick ? t : v + (t - v) * (1 - Math.exp(-dt * rate));
    if (!paused && part === 0 && !user && now > nextAt) { run(...SHOW[++turnNo % SHOW.length]); nextAt = now + 3400; }
    if (!shown && now - f.start > 900) reveal();
    if (part === 2 && auto > 0) { const t = (now - auto - 700) / 7000; want = pace(clamp(t)); slider.value = want; if (t >= 1) auto = -1; }
    morph = quick ? +(part === 2) : clamp(morph + dt / 0.9 * (part === 2 ? 1 : -1)); dim = go(dim, +(part === 1), 5); epoch = go(epoch, want, 12);
    cx.clearRect(0, 0, w, h);
    const m = inOut(morph), ring = m * clamp((epoch - 850) / 200), bad = 512 + BAD; let pts = null, badAt;
    if (m > 0) {
      const E = D.epochs; let i = 0; while (i < E.length - 2 && E[i + 1] < epoch) i++;
      const t = clamp((epoch - E[i]) / (E[i + 1] - E[i]));
      pts = stages[i].map((q, n) => { const v = mix(q, stages[i + 1][n], t); return [C + v[0] * R * 0.85, C + v[1] * R * 0.85]; });
      if (ring > 0.01) {
        cx.lineWidth = 1.25;
        for (let n = 0; n < P; n++) { const a = pts[n], b = pts[(n + 1) % P]; cx.globalAlpha = ring * 0.6; cx.strokeStyle = wheel[n]; cx.beginPath(); cx.moveTo(...a); cx.lineTo(...b); cx.stroke(); }
        const T = paused ? 12 : now / 700, n = Math.floor(T) % P, [hx, hy] = mix(pts[n], pts[(n + 1) % P], inOut(clamp((T % 1) * 2.4)));
        cx.globalAlpha = ring; cx.strokeStyle = cx.fillStyle = INK; cx.lineWidth = Math.max(3, R * 0.014); cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(C, C); cx.lineTo(lerp(C, hx, 0.9), lerp(C, hy, 0.9)); cx.stroke(); cx.beginPath(); cx.arc(C, C, R * 0.03, 0, TAU); cx.fill();
      }
    }
    /* Every tenth petal becomes a number when the clock takes over */
    for (let i = 0; i < N; i++) {
      const flash = f.step(i, now, dt), num = i % 10 === 0 && i / 10 < P, n = i / 10;
      if (!num && m >= 1) continue;
      const th = angOf[i] + spin * 0.4, u = radOf[i] * R; let x = C + Math.cos(th) * u * (1 + flash * 0.025), y = C + Math.sin(th) * u * (1 + flash * 0.025);
      px[i] = x; py[i] = y;
      const a = i === bad ? Math.max(f.cur[i], part === 1 && !off ? 1 : 0) : f.cur[i] * (1 - dim * 0.72);
      let len = u * (0.031 + 0.023 * a + 0.03 * flash), wid = u * (0.021 + 0.017 * a + 0.02 * flash), alpha = 0.18 + 0.82 * Math.min(1, a + flash), fill = pref[i] === 3 || a + flash < 0.03 ? DIM : CSS[pref[i]];
      if (i === bad) badAt = [x, y];
      if (num && pts) { const dot = R * 0.02; x += (pts[n][0] - x) * m; y += (pts[n][1] - y) * m; len += (dot - len) * m; wid += (dot - wid) * m; alpha += (1 - alpha) * m; if (m > 0.5) fill = wheel[n]; }
      else if (m) { alpha *= 1 - m; len *= 1 - m * 0.4; wid *= 1 - m * 0.4; x += (x - C) * m * 0.12; y += (y - C) * m * 0.12; }
      if (alpha > 0.01) petal(cx, x, y, len, wid, th, alpha, fill);
      if (i === hover && m < 0.1) { cx.globalAlpha = 1; cx.strokeStyle = INK; cx.lineWidth = 2; cx.beginPath(); cx.arc(x, y, len * 1.7, 0, TAU); cx.stroke(); }
    }
    if (!paused) spin += dt * 0.05;
    /* The neuron behind 99 + 1 */
    if (dim > 0.02 && m < 0.5) {
      const [x, y] = badAt, beat = paused ? 0 : (now / 1600) % 1, rr = Math.max(R * 0.05, 11), left = x > C, k = dim * (1 - m * 2);
      cx.globalAlpha = k; cx.strokeStyle = INK; cx.lineWidth = 2; cx.beginPath(); cx.arc(x, y, rr, 0, TAU); cx.stroke();
      if (off) { cx.beginPath(); cx.moveTo(x - rr * 0.7, y + rr * 0.7); cx.lineTo(x + rr * 0.7, y - rr * 0.7); cx.stroke(); }
      else if (!paused) { cx.globalAlpha = k * (1 - beat); cx.beginPath(); cx.arc(x, y, rr * (1 + out(beat) * 1.4), 0, TAU); cx.stroke(); }
      const text = off ? 'Neuron 121, off' : 'Neuron 121', s = Math.max(14, R * 0.052); cx.font = `600 ${s}px ${FONT}`; cx.textAlign = left ? 'right' : 'left'; cx.textBaseline = 'middle';
      const tw = cx.measureText(text).width, tx = x + (left ? -1 : 1) * (rr + 16);
      cx.globalAlpha = k; cx.fillStyle = INK; cx.beginPath(); cx.roundRect(left ? tx - tw - 9 : tx - 9, y - s * 0.95, tw + 18, s * 1.9, 6); cx.fill(); cx.fillStyle = '#15171a'; cx.fillText(text, tx, y + 1);
    }
    if (ring > 0.05) {
      cx.font = `600 ${Math.max(12, R * 0.05)}px ${FONT}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = INK; cx.globalAlpha = ring;
      for (let n = 0; n < P; n += 10) { const dx = pts[n][0] - C, dy = pts[n][1] - C, l = Math.hypot(dx, dy) || 1; cx.fillText(n, pts[n][0] + dx / l * R * 0.075, pts[n][1] + dy / l * R * 0.075); }
    }
    cx.globalAlpha = 1;
    if (part === 2) { const [s, u] = at(D.curve, epoch), pc = v => `${Math.floor(v * 100 + 1e-6)}%`; $('#ep').textContent = Math.round(epoch); $('#seen').textContent = pc(s); $('#unseen').textContent = pc(u); }
  }
  setOff(false); new ResizeObserver(() => { G = fit(cv); }).observe(cv); G = fit(cv); pick(); whileSeen(cv, frame);
})();
