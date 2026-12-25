/* Runs the capstone network in the page and draws it. Its weights are in capstone-data.js.
   The rainfall and photo results are in data.js. */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const inOut = t => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
  const out = t => 1 - (1 - t) ** 4;
  const TAU = Math.PI * 2, OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
  let paused = reduced.matches;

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

  /* ---------- The restaurant call: the slip fills in as the caller says things ---------- */
  const slip = $('.slip');
  slip.dataset.stage = 0;
  $$('.call b').forEach(b => { if (b.textContent !== 'Check') b.insertAdjacentHTML('beforeend', '<span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>'); });
  once($$('.call li'), innerWidth <= 896 ? '0px 0px -34% 0px' : '0px 0px -24% 0px', li => {
    li.classList.add('on');
    if (li.dataset.stage) slip.dataset.stage = Math.max(slip.dataset.stage, li.dataset.stage);
  });

  /* ---------- VisionAI: the slider filters the model's real results ---------- */
  const { boxes = [], rain = [] } = window.SITE || {}, conf = $('#conf'), layer = $('.boxes'), hits = $('.hits');
  const KEY = { bus: 'var(--add)', person: '#ff8d72', 'stop sign': 'var(--multiply)' };
  let picked = -1;
  if (!boxes.length) $('.vision .needs-js').hidden = true;
  const pct = v => `${Math.round(v * 100)}%`;
  layer.innerHTML = boxes.map(([name, c, l, t, r, b], i) => `<div class="box${l > 600 ? ' flip' : ''}" style="--key:${KEY[name]};--wait:${[250, 370, 460, 530, 0, 0][i]}ms;left:${l / 8.1}%;top:${t / 10.8}%;width:${(r - l) / 8.1}%;height:${(b - t) / 10.8}%"><span>${name} ${pct(c)}</span></div>`).join('');
  hits.innerHTML = boxes.map(([name, c], i) => `<li><button type="button" aria-pressed="false" data-hit="${i}">${name} ${pct(c)}</button></li>`).join('');
  const mark = i => { layer.classList.toggle('pick', i >= 0); $$('.box', layer).forEach((b, n) => b.classList.toggle('picked', n === i)); };
  function sift() {
    const min = conf.value / 100, n = boxes.filter(b => b[1] >= min).length;
    $('#conf-out').textContent = `${conf.value}%`;
    boxes.forEach((b, i) => { const no = b[1] < min; layer.children[i].classList.toggle('off', no); hits.children[i].hidden = no; if (no && picked === i) choose(-1); });
    $('.found b').textContent = n ? `${n} object${n > 1 ? 's' : ''} found.` : 'Nothing found.';
    $('.found span').textContent = min <= 0.25 ? 'It now finds the person half out of the frame, but calls a no-parking sign a stop sign.'
      : min < 0.85 ? 'Drag below 30% to see where it slips up.' : n ? 'A stricter setting drops people who are really there.' : 'It is never this sure about anything in this photo.';
  }
  function choose(i) { picked = i; $$('button', hits).forEach((b, n) => b.setAttribute('aria-pressed', n === i)); mark(i); }
  if (boxes.length) { conf.oninput = sift; sift(); }
  $$('button', hits).forEach((b, i) => {
    b.onclick = () => choose(picked === i ? -1 : i);
    b.onpointerenter = e => { if (e.pointerType === 'mouse') mark(i); };
    b.onpointerleave = () => mark(picked);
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
      dot(at, 7, color('ink'), color('land'));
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
    const cv = $('#rain'), box = $('.years'), sec = cv.parentElement, still = document.createElement('canvas');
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
      cx.font = `500 ${font}px "Public Sans", sans-serif`; cx.textBaseline = 'middle';
      const step = W / 366, lw = Math.max(0.8, step * 0.5);
      YEARS.forEach((y, r) => { cx.globalAlpha = 1; cx.textAlign = 'left'; cx.fillStyle = '#a9c2b6'; cx.fillText(y, L - (font === 12 ? 34 : 56), T + r * gap + 5); });
      ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].forEach((m, i) => { if (font === 12 && i % 3) return; cx.fillText(m, L + (Date.UTC(2020, i, 1) - Date.UTC(2020, 0, 1)) / 864e5 / 366 * W, T + 5 * gap + 36); });
      for (const p of days) {
        const x = L + p.x * W, y = T + p.row * gap;
        if (p.v < 0) continue;
        const k = out(clamp((t - p.x * 700 - p.row * 90) / 700)), len = (1.5 + p.v * scale) * k;
        cx.globalAlpha = 0.35 + Math.min(0.6, p.v / 45); cx.fillStyle = p.v > 60 ? '#ffd04a' : '#cfe6dc';
        cx.fillRect(x, y, lw, len);
      }
      cx.globalAlpha = 1;
    };
    const show = (now, dt) => {
      const { cx, w, h } = g, t = reduced.matches ? 1e6 : begun ? now - begun : 0;
      cx.clearRect(0, 0, w, h);
      if (!paused) wind += (target - wind) * Math.min(1, dt * 2);
      cx.strokeStyle = '#cfe6dc'; cx.lineCap = 'round';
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
      if (hover) { const x = L + hover.x * W, y = T + hover.row * gap; cx.fillStyle = '#ffd04a'; cx.fillRect(x - 1, y, Math.max(3, W / 366), 1.5 + Math.max(0, hover.v) * scale); cx.beginPath(); cx.arc(x + 0.5, y, 4, 0, TAU); cx.fill(); }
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

  /* ---------- The network: 63 inputs, two layers of 512 neurons, 42 outputs ---------- */
  const D = window.CAPSTONE;
  if (!D) { document.documentElement.classList.add('no-net'); $('.copy').hidden = true; return; }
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
  const N = 1024, SPOKES = 64, GROW = 1.085, WIDE = 1.052, R0 = 1 / GROW ** 15.7, DIM = '#a9c2b6';
  const rgb = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
  const COL = ['#ffd04a', '#f4603e', '#c9a4ff'].map(rgb), css = c => `rgb(${c.map(Math.round)})`, CSS = COL.map(css);
  const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
  const pref = [], ringOf = new Float32Array(N), angOf = new Float32Array(N), radOf = new Float32Array(N), wideOf = new Float32Array(N);
  for (let i = 0; i < N; i++) { const r = D.rates.map(q => q[i]); pref[i] = Math.max(...r) ? r.indexOf(Math.max(...r)) : 3; }
  for (const layer of [0, 1]) {
    Array.from({ length: 512 }, (_, i) => i + layer * 512).sort((p, q) => pref[p] - pref[q] || p - q).forEach((n, slot) => {
      const ring = slot % 8, spoke = Math.floor(slot / 8);
      ringOf[n] = ring + layer * 8.7;
      angOf[n] = (spoke + (ring % 2) / 2) / SPOKES * TAU - Math.PI / 2;
      radOf[n] = R0 * GROW ** ringOf[n]; wideOf[n] = WIDE ** ringOf[n];
    });
  }
  /* The wide ring leaves a rounded opening just larger than the words inside it */
  const opening = (el, host) => {
    const a = el.getBoundingClientRect(), h = host.getBoundingClientRect();
    return { x: a.left - h.left + a.width / 2, y: a.top - h.top + a.height / 2, hx: Math.max(a.width / 2 + 34, h.width * 0.3), hy: Math.max(a.height / 2 + 40, h.height * 0.25) };
  };
  const wideAt = (o, i, th) => {
    const c = Math.cos(th), s = Math.sin(th), k = wideOf[i] / (Math.abs(c) ** 3 + Math.abs(s) ** 3) ** (1 / 3);
    return [o.x + c * o.hx * k, o.y + s * o.hy * k, (o.hx + o.hy) / 2 * wideOf[i]];
  };

  /* ---------- Clock data: each training stage scaled to fill the view ---------- */
  const fitPts = pts => { const m = 1.32 * pts.reduce((s, p) => s + Math.hypot(...p), 0) / pts.length; return pts.map(p => { const s = Math.max(m, Math.hypot(...p) / 1.1); return [p[0] / s, p[1] / s]; }); };
  const stages = D.k1.map(fitPts), finals = D.final.map(fitPts), P = 97;
  const wheel = Array.from({ length: P }, (_, i) => { const t = i / P * 3, k = Math.floor(t); return css(mix(COL[k], COL[(k + 1) % 3], t - k)); });
  const at = (arr, e) => { let i = 0; while (i < arr.length - 2 && arr[i + 1][0] < e) i++; const p = arr[i], q = arr[i + 1], t = clamp((e - p[0]) / (q[0] - p[0])); return [lerp(p[1], q[1], t), lerp(p[2], q[2], t)]; };

  const svg = $('#curve');
  const line = c => D.curve.map((p, i) => `${i ? 'L' : 'M'}${(p[0] / 3000 * 400).toFixed(1)} ${(78 - p[c] * 74).toFixed(1)}`).join('');
  svg.innerHTML = `<clipPath id="till"><rect x="0" y="-5" width="0" height="95"/></clipPath><path class="base" d="M0 78H400"/><g clip-path="url(#till)"><path d="${line(1)}" stroke="#c9a4ff"/><path d="${line(2)}" stroke="#ffd04a"/></g>`;
  const till = $('rect', svg);

  /* ---------- State ---------- */
  const cv = $('#net'), sky = $('.sky'), sum = $('.sum'), stage = $('.stage'), ans = $('.ans'), heroSay = $('.hero .say');
  const steps = $$('.step'), says = $$('.step .say'), toggle = $('.switch');
  const decks = [['.deck-net', 1, 2], ['.deck-switch', 3, 4], ['.deck-learn', 5, 5], ['.deck-clock', 6, 6]].map(([s, a, b]) => [$(s), a, b]);
  const statuses = $$('.deck-net .status, .deck-switch .status'), idle = statuses[0].textContent, note = $('#clock-note');
  const tell = s => statuses.forEach(p => { p.textContent = s; });
  const CAP = 'It learned multiplication up to 99 × 99, so larger numbers become 99.';
  const SHOW = [[456, 789, 0], [805, 317, 1], [73, 68, 2], [999, 1, 0], [42, 500, 1], [12, 12, 2]];
  let G, A = {}, B = {}, hole, step = -1, off = false, spin = 0, to = new Float32Array(N), cur = new Float32Array(N), near = new Float32Array(N), px = new Float32Array(N), py = new Float32Array(N);
  const learnSay = $('.learn .say');
  let start = -1e9, result = null, shown = true, user = false, capped = false, turn = 0, nextAt = 0, fold = 0, foldTo = 0, morph = 0, epoch = 0, epochTo = 0, lines = 0;
  let clock = 0, prevClock = 0, clockAt = -1e9, clockNext = 0, clockUser = false, hover = -1, mouse = null, dim = 0, born = 0;

  function measure() {
    G = fit(cv); const { w, h } = G, narrow = innerWidth <= 896;
    const r = narrow ? Math.min(w * 0.46, h * (h < 640 ? 0.18 : 0.215)) : Math.min(h * 0.385, w * 0.225), y = narrow ? r + 10 : h * 0.44;
    A = { x: narrow ? w / 2 : w * 0.7, y, r }; B = { x: narrow ? w / 2 : w * 0.3, y, r };
    hole = opening(heroSay, steps[0]);
    for (const [k, v] of [['--ax', A.x], ['--bx', B.x], ['--ay', y], ['--r', r], ['--deck', y + r + (narrow ? 8 : 16)]]) stage.style.setProperty(k, `${v}px`);
    onScroll();
  }
  function run(a, b, op, say) {
    result = { a, b, op, ...think(a, b, op, off ? BAD : -1) };
    for (let i = 0; i < N; i++) to[i] = Math.min(1, result.act[i] / (D.max[i] * 0.6 || 1)) ** 0.5;
    start = performance.now(); shown = false;
    $$('.stage .q').forEach(q => { q.textContent = `${a} ${SIGN[op]} ${b}`; }); ans.textContent = '';
    $('#a').value = a; $('#b').value = b;
    $$('[data-op]').forEach(x => x.setAttribute('aria-pressed', +x.dataset.op === op));
    if (reduced.matches || paused) { cur.set(to); reveal(); }
    if (say) $('#live').textContent = `The network answers ${result.value}`;
  }
  function reveal() {
    shown = true;
    const wrong = result.value !== result.truth;
    ans.textContent = String(result.value).replace('-', '−');
    sum.classList.toggle('wrong', wrong);
    if (!reduced.matches) ans.animate([{ opacity: 0, transform: 'scale(0.94)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: OUT });
    tell(capped ? CAP : wrong ? `Wrong. The right answer is ${result.truth}.` : step === 3 || step === 4 ? 'Correct.' : idle);
  }
  function setOff(v) { off = v; toggle.setAttribute('aria-checked', !v); }

  function enter(s) {
    const was = step; step = s; user = capped = false;
    decks.forEach(([el, a, b]) => el.classList.toggle('on', s >= a && s <= b));
    sum.classList.toggle('on', s > 0 && s < 5);
    const wasOff = off; setOff(s === 4);
    if (s >= 2 && s <= 4) { if (was < 2 || was > 4 || off !== wasOff) run(99, 1, 0); }
    else if (s < 2 && (was > 1 || was < 0)) { run(...SHOW[turn % SHOW.length]); nextAt = performance.now() + 3400; }
    if (s === 6) { clockUser = false; pick(0); clockNext = performance.now() + 4200; }
  }
  function pick(i) {
    prevClock = clock; clock = i; clockAt = performance.now();
    $$('[data-clock]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.clock === i));
    const k = D.clocks[i];
    note.textContent = `Here, adding 1 turns the hand ${k} ${k === 1 ? 'step' : 'steps'} out of 97.`;
  }

  function onScroll() {
    const vh = innerHeight, narrow = innerWidth <= 896, top = stage.getBoundingClientRect().top;
    const gone = -(top - (vh - G.h));
    foldTo = clamp((gone / vh - 0.08) / 0.62);
    heroSay.style.opacity = clamp(1.25 - gone / vh * 4.2);
    let s = 0;
    if (foldTo > 0.75) says.forEach((el, i) => { if (i && el.getBoundingClientRect().top < vh * (narrow ? 0.9 : 0.72)) s = i; });
    if (foldTo > 0.75 && s === 0) s = 1;
    const r = steps[5].getBoundingClientRect(), p = clamp((vh * 0.2 - r.top) / (r.height - vh * 1.05));
    epochTo = p < 0.2 ? p / 0.2 * 600 : p < 0.75 ? 600 + (p - 0.2) / 0.55 * 500 : 1100 + (p - 0.75) / 0.25 * 1900;
    if (s === 6) epochTo = 3000;
    if (s !== step) enter(s);
  }

  /* ---------- Controls ---------- */
  function mine(op = result.op) {
    user = true; capped = false;
    const max = op === 2 ? 99 : 999, read = id => clamp(parseInt($(id).value.replace(/\D/g, '') || 0, 10), 0, max);
    const over = op === 2 && (+$('#a').value > 99 || +$('#b').value > 99);
    run(read('#a'), read('#b'), op, true);
    capped = over; if (over) tell(CAP);
  }
  $('.deck-net').onsubmit = e => { e.preventDefault(); mine(); };
  $$('.try input').forEach(i => { i.onfocus = () => { user = true; i.select(); }; i.onchange = () => mine(); });
  $$('[data-op]').forEach(b => { b.onclick = () => mine(+b.dataset.op); });
  $$('[data-clock]').forEach(b => { b.onclick = () => { clockUser = true; pick(+b.dataset.clock); }; });
  toggle.onclick = () => { setOff(!off); run(99, 1, 0, true); };
  const pause = $('.pause'), showPause = () => { pause.classList.toggle('play', paused); pause.setAttribute('aria-label', paused ? 'Play motion' : 'Pause motion'); };
  pause.onclick = () => { paused = !paused; showPause(); }; showPause();

  const JOB = ['additions', 'subtractions', 'multiplications'];
  function probe(e) {
    const r = cv.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top, fine: e.pointerType === 'mouse' };
    if (step < 1 || step > 4) return;
    let best = -1, bd = A.r * 0.045;
    for (let i = 0; i < N; i++) { const d = Math.hypot(px[i] - mouse.x, py[i] - mouse.y); if (d < bd) { bd = d; best = i; } }
    if (best === hover) return;
    hover = best;
    const p = pref[best];
    if (shown) tell(best < 0 ? result.value === result.truth ? idle : `Wrong. The right answer is ${result.truth}.` : p === 3 ? `Layer 2, neuron ${best - 512} never fires.` : `Layer ${best < 512 ? 1 : 2}, neuron ${best % 512} fires for ${D.rates[p][best]}% of ${JOB[p]}.`);
  }
  stage.addEventListener('pointermove', probe); cv.addEventListener('pointerdown', probe);
  stage.addEventListener('pointerleave', () => { mouse = null; hover = -1; });

  /* ---------- Drawing ---------- */
  const petal = (cx, x, y, len, wid, th, alpha, fill) => { cx.globalAlpha = alpha; cx.fillStyle = fill; cx.beginPath(); cx.ellipse(x, y, len, wid, th, 0, TAU); cx.fill(); };
  const alive = () => !paused && !reduced.matches;

  function frame(now, dt) {
    const { cx, w, h } = G, quick = reduced.matches, still = !alive();
    born ||= now;
    if (!still) spin += dt * 0.02;
    if (!still && step < 2 && !user && now > nextAt) { run(...SHOW[++turn % SHOW.length]); nextAt = now + 3400; }
    if (!still && step === 6 && !clockUser && now > clockNext) { pick((clock + 1) % 3); clockNext = now + 4200; }
    if (!shown && now - start > 900) reveal();
    const go = (v, t, rate) => quick ? t : v + (t - v) * (1 - Math.exp(-dt * rate));
    fold = quick ? +(foldTo > 0.4) : go(fold, foldTo, 14);
    morph = quick ? +(step > 4) : clamp(morph + dt / 1.1 * (step > 4 ? 1 : -1));
    // On wide screens the words wait until the petals have moved out of their place
    learnSay.style.opacity = innerWidth > 896 ? clamp((morph - 0.5) / 0.2) : '';
    lines = go(lines, +(step === 6), 3); dim = go(dim, +(step === 3 || step === 4), 5); epoch = go(epoch, epochTo, 9);
    cx.clearRect(0, 0, w, h);
    const m = inOut(morph), C = { x: lerp(A.x, B.x, m), y: A.y }, R = A.r * 0.96, wide = fold < 0.999;

    /* where each of the 97 numbers sits */
    let pts = null;
    if (morph > 0) {
      const E = D.epochs; let i = 0; while (i < E.length - 2 && E[i + 1] < epoch) i++;
      const t = clamp((epoch - E[i]) / (E[i + 1] - E[i])), k = quick ? 1 : inOut(clamp((now - clockAt) / 1200)), f = finals;
      pts = stages[i].map((p, n) => {
        let q = mix(p, stages[i + 1][n], t);
        if (lines > 0.002) q = mix(q, mix(f[prevClock][n], f[clock][n], k), step === 6 ? 1 : lines);
        return [B.x + q[0] * R * 0.92, B.y + q[1] * R * 0.92];
      });
      if (lines > 0.01) {
        cx.lineWidth = 1.25; cx.globalAlpha = lines * m * 0.75;
        for (let n = 0; n < P; n++) { const p = pts[n], q = pts[(n + 1) % P]; cx.strokeStyle = wheel[n]; cx.beginPath(); cx.moveTo(p[0], p[1]); cx.lineTo(q[0], q[1]); cx.stroke(); }
      }
    }

    /* petals: a wide ring around the headline folds into the flower; later, every tenth one becomes a number */
    const bad = 512 + BAD; let badAt = null;
    for (let i = 0; i < N; i++) {
      const on = now - start - ringOf[i] * 45;
      if (quick) cur[i] = to[i]; else if (on > 0) cur[i] += (to[i] - cur[i]) * (1 - Math.exp(-dt * 9));
      const flash = on > 0 && on < 900 && !quick ? Math.exp(-on / 170) * to[i] : 0;
      const isNum = i % 10 === 0 && i / 10 < P, n = i / 10;
      if (!isNum && m >= 1) continue;
      const t = wide ? inOut(clamp(fold * 1.35 - ringOf[i] / 15.7 * 0.35)) : 1;
      const th = angOf[i] + spin + (wide ? Math.sin(t * Math.PI) * 0.3 : 0);
      let u = radOf[i] * R, x = C.x + Math.cos(th) * u * (1 + flash * 0.025), y = C.y + Math.sin(th) * u * (1 + flash * 0.025), alphaIn = 1;
      if (t < 1) {
        const [wx, wy, wu] = wideAt(hole, i, th), b = quick ? 1 : out(clamp((now - born - 60 - ringOf[i] * 26) / 700)), g = lerp(0.93, 1, b);
        x = lerp(hole.x + (wx - hole.x) * g, x, t); y = lerp(hole.y + (wy - hole.y) * g, y, t); u = lerp(wu * 0.92, u, t); alphaIn = lerp(b, 1, t);
      }
      px[i] = x; py[i] = y;
      const reach = mouse && mouse.fine && m < 0.1 ? clamp(1 - Math.hypot(x - mouse.x, y - mouse.y) / (60 + 60 * (1 - t))) : 0;
      near[i] = go(near[i], reach, 10);
      const a = i === bad ? Math.max(cur[i], step === 3 ? 1 : 0) : Math.max(cur[i], near[i] * 0.8) * (1 - dim * 0.72);
      let len = u * (0.03 + 0.022 * a + 0.03 * flash) * (1 + near[i] * 0.3), wid = u * (0.02 + 0.017 * a + 0.02 * flash) * (1 + near[i] * 0.3), alpha = (0.16 + 0.84 * Math.min(1, a + flash)) * alphaIn;
      let fill = pref[i] === 3 ? DIM : a + flash > 0.03 ? CSS[pref[i]] : DIM;
      if (i === bad) badAt = [x, y];
      if (isNum && pts) {
        x += (pts[n][0] - x) * m; y += (pts[n][1] - y) * m;
        const dot = R * 0.018; len += (dot - len) * m; wid += (dot - wid) * m; alpha += (1 - alpha) * m;
        if (m > 0.5) fill = wheel[n];
      } else if (m) { alpha *= 1 - m; len *= 1 - m * 0.4; wid *= 1 - m * 0.4; x += (x - C.x) * m * 0.3; y += (y - C.y) * m * 0.3; }
      if (alpha < 0.01) continue;
      petal(cx, x, y, len, wid, th, alpha, fill);
      if (i === hover && m < 0.1 && t === 1) { cx.globalAlpha = 1; cx.strokeStyle = '#f3f6ec'; cx.lineWidth = 2; cx.beginPath(); cx.arc(x, y, len * 1.7, 0, TAU); cx.stroke(); }
    }

    /* the neuron behind 99 + 1 */
    if (dim > 0.02 && badAt && m < 0.5) {
      const [x, y] = badAt, beat = still ? 0 : (now / 1600) % 1, rr = Math.max(R * 0.05, 11), left = x > C.x;
      cx.globalAlpha = dim * (1 - m * 2); cx.strokeStyle = '#f3f6ec'; cx.lineWidth = 2;
      cx.beginPath(); cx.arc(x, y, rr, 0, TAU); cx.stroke();
      if (off) { cx.beginPath(); cx.moveTo(x - rr * 0.7, y + rr * 0.7); cx.lineTo(x + rr * 0.7, y - rr * 0.7); cx.stroke(); }
      else if (!still) { cx.globalAlpha *= 1 - beat; cx.beginPath(); cx.arc(x, y, rr * (1 + out(beat) * 1.4), 0, TAU); cx.stroke(); }
      const text = off ? 'Neuron 121, off' : 'Neuron 121', s = Math.max(14, R * 0.05);
      cx.font = `600 ${s}px "Public Sans", sans-serif`; cx.textAlign = left ? 'right' : 'left'; cx.textBaseline = 'middle';
      const tw = cx.measureText(text).width, tx = x + (left ? -1 : 1) * (rr + 14);
      cx.globalAlpha = dim * 0.92 * (1 - m * 2); cx.fillStyle = '#0d2b24'; cx.beginPath(); cx.roundRect(left ? tx - tw - 8 : tx - 8, y - s, tw + 16, s * 2, s); cx.fill();
      cx.globalAlpha = dim * (1 - m * 2); cx.fillStyle = '#f3f6ec'; cx.fillText(text, tx, y + 1);
    }

    /* number labels on the clock */
    if (lines > 0.05 && pts) {
      cx.font = `500 ${Math.max(12, R * 0.044)}px "Public Sans", sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = '#f3f6ec'; cx.globalAlpha = lines * m;
      for (let n = 0; n < P; n += 10) { const dx = pts[n][0] - B.x, dy = pts[n][1] - B.y, l = Math.hypot(dx, dy) || 1; cx.fillText(n, pts[n][0] + dx / l * R * 0.075, pts[n][1] + dy / l * R * 0.075); }
    }
    cx.globalAlpha = 1;

    if (step === 5) {
      const [s, un] = at(D.curve, epoch), pc = v => `${Math.floor(v * 100 + 1e-6)}%`;
      $('#ep').textContent = Math.round(epoch); $('#seen').textContent = pc(s); $('#unseen').textContent = pc(un);
      till.setAttribute('width', epoch / 3000 * 400);
    }
  }

  measure(); new ResizeObserver(measure).observe(sky); document.fonts?.ready.then(measure);
  whileSeen(stage, frame);
  addEventListener('scroll', onScroll, { passive: true });

  /* ---------- Contact: the petals come back, and copying the address sends a wave through them ---------- */
  (() => {
    const cv = $('#ring'), words = $('.contact .say'), copy = $('.copy'), label = $('span', copy);
    let g, o, seenAt = 0, waveAt = -1e9, back;
    const place = () => { g = fit(cv); o = opening(words, cv.parentElement); };
    new ResizeObserver(place).observe(cv); document.fonts?.ready.then(place);
    whileSeen(cv, (now, dt) => {
      if (!g) return;
      const { cx, w, h } = g, r = cv.getBoundingClientRect(), quick = reduced.matches;
      if (!seenAt && r.top < innerHeight * 0.6) seenAt = now;
      if (alive()) spin += dt * 0.02;
      cx.clearRect(0, 0, w, h);
      for (let i = 0; i < N; i++) {
        const b = quick ? 1 : seenAt ? out(clamp((now - seenAt - ringOf[i] * 26) / 700)) : 0;
        if (!b) continue;
        const on = now - waveAt - ringOf[i] * 40, wave = on > 0 && on < 1200 && !quick ? Math.exp(-on / 260) : 0;
        const th = angOf[i] + spin, [x, y, u] = wideAt(o, i, th), k = lerp(0.93, 1, b) + wave * 0.02, a = Math.min(1, to[i] + wave);
        petal(cx, o.x + (x - o.x) * k, o.y + (y - o.y) * k, u * 0.92 * (0.03 + 0.022 * a + 0.008 * wave), u * 0.92 * (0.02 + 0.017 * a + 0.006 * wave), th, (0.16 + 0.84 * a) * b, pref[i] === 3 || a < 0.03 ? DIM : CSS[pref[i]]);
      }
      cx.globalAlpha = 1;
    });
    copy.onclick = async () => {
      let ok = true;
      try { await navigator.clipboard.writeText($('.email').textContent); } catch { ok = false; }
      if (ok) waveAt = performance.now();
      else getSelection().selectAllChildren($('.email'));
      label.textContent = ok ? 'Address copied' : 'Press Ctrl+C';
      clearTimeout(back); back = setTimeout(() => { label.textContent = 'Copy address'; }, 2400);
    };
  })();
})();
