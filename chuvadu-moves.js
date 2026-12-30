/* Draws the Chuvadu figure and moves her. This is the app's own code, copied from github.com/abelbobyGH/chuvadu (web/js/body.js, figure.js and five of the moves). */
window.CHUVADU = (() => {
const BODY = (() => {
// Draws one woman from solved joints: body outline, clothes, hands, feet, face.
// All sizes are in board units (a standing woman is about 285 units tall).
const LEN = { thigh: 70, shin: 68, torso: 82, upper: 46, fore: 42, neck: 30 };
const FLOOR = 350;
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const n1 = (v) => Math.round(v * 10) / 10;
const lerp = (a, b, t) => a + (b - a) * t;
const add = (p, q, k = 1) => [p[0] + q[0] * k, p[1] + q[1] * k];
const mixP = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
const rot = (p, a) => {
  const c = Math.cos(rad(a)), s = Math.sin(rad(a));
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
};
const unit = (a, b) => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
};
const hex = new Map();
function mixColor(a, b, t) {
  const key = a + b + t;
  if (hex.has(key)) return hex.get(key);
  const h = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const A = h(a), B = h(b), v = '#' + A.map((x, i) => Math.round(lerp(x, B[i], t)).toString(16).padStart(2, '0')).join('');
  hex.set(key, v);
  return v;
}
const dark = (c, t) => mixColor(c, '#1E1830', t);
const light = (c, t) => mixColor(c, '#FFFFFF', t);
const inSkin = (c, t) => mixColor(c, '#4A1F1A', t);

const LOOKS = {
  bun:   { skin: '#B87950', hair: '#3A3230', grey: '#8E8683', kurta: '#B5324C', trim: '#F0BE55', pants: '#46558C', head: 'bun', bindi: '#8E1B2E', anklet: true },
  short: { skin: '#A5683F', hair: '#8B8684', grey: '#C9C5C2', kurta: '#1F7C84', trim: '#F3CF7A', pants: '#7A4263', head: 'short', glasses: true },
  hijab: { skin: '#C48A5F', hair: '#5B73B8', grey: '#6F82C2', kurta: '#33457F', trim: '#F2C46A', pants: '#8E78B4', head: 'hijab' },
  green: { skin: '#8F5632', hair: '#4A4341', grey: '#A09895', kurta: '#3B8350', trim: '#F4C95D', pants: '#535A78', head: 'bun', bindi: '#7A1626', anklet: true },
};

// ---------- shapes ----------
const f2 = (p) => n1(p[0]) + ' ' + n1(p[1]);
// A smooth curve through the points.
function curveThrough(p, closed = true) {
  const n = p.length, at = (i) => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
  let d = 'M' + f2(p[0]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), e = at(i + 2);
    d += `C${n1(b[0] + (c[0] - a[0]) / 6)} ${n1(b[1] + (c[1] - a[1]) / 6)} ${n1(c[0] - (e[0] - b[0]) / 6)} ${n1(c[1] - (e[1] - b[1]) / 6)} ${f2(c)}`;
  }
  return closed ? d + 'Z' : d;
}
const P = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d, col, w, extra = '') => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const C = (p, r, fill, extra = '') => `<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="${r}" fill="${fill}" ${extra}/>`;

// Points down one side of a bone and back up the other. prof: [t, front width, back width].
function sides(a, b, prof, s = 1) {
  const u = unit(a, b), nrm = [u[1] * s, -u[0] * s];
  const F = [], B = [];
  for (const [t, f, k] of prof) { const m = mixP(a, b, t); F.push(add(m, nrm, f)); B.push(add(m, nrm, -k)); }
  return { F, B, nrm, u };
}
const tube = (a, b, prof, s) => { const o = sides(a, b, prof, s); return curveThrough([...o.F, ...o.B.reverse()]); };
// A soft shadow along the back (or front) edge of a bone.
const edge = (a, b, prof, s, depth = 0.45) => {
  const o = sides(a, b, prof, s), inner = sides(a, b, prof.map(([t, , k]) => [t, 0, k * (1 - depth)]), s).B;
  return curveThrough([...o.B, ...inner.reverse()]);
};
function hem(a, b, t0, t1, wf, wb, fill, s = 1, bow = 3) {
  const { F, B, u } = sides(a, b, [[t0, wf, wb], [t1, wf + 0.4, wb + 0.4]], s);
  const m0 = add(mixP(F[0], B[0], 0.5), u, bow * 2), m1 = add(mixP(F[1], B[1], 0.5), u, bow * 2);
  return P(`M${f2(F[0])}L${f2(F[1])}Q${f2(m1)} ${f2(B[1])}L${f2(B[0])}Q${f2(m0)} ${f2(F[0])}Z`, fill);
}

// ---------- legs and feet ----------
const THIGH = [[-0.02, 17, 17], [0.12, 18.2, 18.4], [0.35, 17, 16.4], [0.62, 14.2, 13], [0.86, 12, 10.8], [1.02, 10.4, 10]];
const SHANK = [[-0.03, 10.4, 9.8], [0.08, 11, 10.2], [0.2, 9.2, 12], [0.34, 8.4, 13.2], [0.5, 7.6, 11.6], [0.7, 6.9, 8.2], [0.87, 6.7, 6.9]];
const ANKLE = [[0.78, 5.6, 5.8], [0.9, 5.3, 5.5], [1.02, 5.8, 6]];
const THIGH_F = [[0.08, 10.5, 11.5], [0.2, 12.6, 13], [0.42, 13.6, 13], [0.7, 12, 11], [0.92, 10.6, 10], [1.02, 10, 9.6]];
const SHANK_F = [[-0.03, 9.8, 9.4], [0.1, 10, 9.6], [0.28, 11, 10.6], [0.45, 9.8, 9.6], [0.7, 7.4, 7.2], [0.87, 6.8, 6.6]];

const BALL = [17, 10], HEEL = [-7, 10];
function foot(l, c, far, shoe) {
  const skin = far ? inSkin(c.skin, 0.3) : c.skin, fill = shoe ? (far ? dark(shoe, 0.25) : shoe) : skin;
  const at = (p) => add(l.an, rot(p, l.footA));
  const ball = at([17, 6]);
  // Toes stay flat on the floor while the heel lifts.
  const flat = ball[1] > FLOOR - 9 && l.footA > 0 && l.footA < 88;
  const ta = flat ? 0 : l.footA > 95 ? l.footA + 6 : l.footA;
  const toe = (p) => add(ball, rot(p, ta));
  const main = [[-5.6, -8], [-6.6, -1], [-9.8, 4], [-9.4, 8.4], [-5, 10.4], [4, shoe ? 10 : 8.9], [13, 10.2], [19.6, 9.4], [21, 5.6], [15.6, 1.6], [9, -2.4], [6, -8]].map(at);
  const tip = [[-3, -4.4], [3.4, -3.3], [9.6, -1.6], [12.8, 1], [11.4, 3.5], [4, 4.1], [-3, 4.2]].map(toe);
  let o = P(curveThrough(main), fill) + P(curveThrough(tip), fill);
  if (far) return o;
  const ink = shoe ? dark(shoe, 0.35) : inSkin(c.skin, 0.38);
  if (shoe) {
    const sole = [[-9.6, 8.2], [-4, 10], [4, 9.8], [13, 10], [18, 9.6]].map(at).concat([[6, 3.6], [11.6, 3.2]].map(toe));
    return o + line(curveThrough(sole, false), '#FFFFFF', 3) + line(`M${f2(at([6, -1]))}L${f2(at([10, 2.4]))}M${f2(at([9.4, 0]))}L${f2(at([13, 3.4]))}`, '#FFFFFF', 1.5);
  }
  o += line(curveThrough([[5.4, -1.2], [8.4, 0.2], [11.4, 0.4]].map(toe), false), ink, 0.9) + line(curveThrough([[4.6, 1.2], [7.4, 1.9], [10.6, 1.6]].map(toe), false), ink, 0.7);
  o += line(curveThrough([[-2.2, 0.2], [0.2, 1.8], [2.6, 0.4]].map(at), false), ink, 0.9);
  return o;
}
function footFront(l, c, s, shoe) {
  const fill = shoe || c.skin, ink = inSkin(c.skin, 0.38), a = l.footA || 0;
  const at = (p) => add(l.an, rot([p[0] * s, p[1]], a));
  const o = P(curveThrough([[-5.2, -8], [-5.8, 0], [-7, 6], [-5.6, 10], [0, 11.6], [6, 11.6], [10, 9.4], [10.4, 5.6], [7.2, 0], [5.4, -8]].map(at)), fill);
  if (shoe) return o;
  return o + line([[-2.4, 7.4, -3, 10.6], [1, 7.6, 1, 11.2], [4, 7.4, 4.4, 11], [6.8, 6.6, 7.6, 10]].map(([a1, b1, a2, b2]) => `M${f2(at([a1, b1]))}L${f2(at([a2, b2]))}`).join(''), ink, 0.8);
}
const bendOf = (a, m, b) => { const u = unit(a, m), v = unit(m, b); return deg(Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])))); };

function leg(l, c, { far = false, front = false, s = 1, shoe } = {}) {
  const cloth = far ? dark(c.pants, 0.34) : c.pants, skin = far ? inSkin(c.skin, 0.3) : c.skin;
  const T = front ? THIGH_F : THIGH, K = front ? SHANK_F : SHANK, sg = front ? s : 1;
  let o = P(tube(l.kn, l.an, ANKLE, sg), skin);
  o += front && !l.sideFoot ? footFront(l, c, s, shoe) : foot(front ? { ...l } : l, c, far, shoe);
  if (c.anklet && !far && !shoe) o += line(curveThrough(sides(l.kn, l.an, [[0.93, 5.6, 5.8]], sg).F.concat([add(mixP(l.kn, l.an, 0.93), unit(l.kn, l.an), 2)], sides(l.kn, l.an, [[0.93, 5.6, 5.8]], sg).B), false), c.trim, 1.5);
  o += P(tube(l.hp, l.kn, T, sg), cloth) + P(tube(l.kn, l.an, K, sg), cloth) + C(l.kn, 10.3, cloth);
  if (far) return o + hem(l.kn, l.an, 0.82, 0.88, 6.8, 7, dark(cloth, 0.2), sg, 1);
  const sh = dark(c.pants, 0.2);
  o += P(edge(l.hp, l.kn, T.slice(1), sg, 0.42), sh) + P(edge(l.kn, l.an, K.slice(1), sg, 0.42), sh);
  const { u: ut } = sides(l.hp, l.kn, T, sg), { u: us, nrm: ns } = sides(l.kn, l.an, K, sg), bend = bendOf(l.hp, l.kn, l.an);
  if (!front) {
    // kneecap and the folds of cloth behind a bent knee
    const cap = add(add(l.kn, ns, 7.2), us, 1);
    o += line(curveThrough([add(cap, us, -6), add(add(cap, ns, -2.4), us, 0.5), add(cap, us, 7)], false), light(c.pants, 0.22), 1.5);
    if (bend > 28) {
      const inn = add(add(l.kn, ns, -5.5), ut, -3), k = Math.min(1, (bend - 28) / 50);
      o += line(`M${f2(inn)}Q${f2(add(add(inn, ut, -5), ns, 4))} ${f2(add(add(inn, ut, -4), ns, 9 * k + 2))}M${f2(add(inn, us, 5))}Q${f2(add(add(inn, us, 8), ns, 4))} ${f2(add(add(inn, us, 8), ns, 7 * k + 2))}`, dark(c.pants, 0.34), 1.3);
    }
  } else o += line(curveThrough([add(add(l.kn, ns, 5), us, 5), add(l.kn, us, 7.6), add(add(l.kn, ns, -5), us, 5)], false), sh, 1.4);
  return o + hem(l.kn, l.an, 0.82, 0.88, 6.9, 7.1, c.trim, sg, 1);
}

// ---------- arms and hands ----------
const UPPER = [[-0.06, 9, 9], [0.1, 9.8, 9.6], [0.4, 9.2, 8.8], [0.75, 7.6, 7.6], [1.02, 6.9, 7]];
const FORE = [[-0.04, 6.8, 6.8], [0.14, 7.8, 7.2], [0.32, 7.7, 7], [0.65, 5.9, 5.6], [0.92, 4.6, 4.5], [1.04, 4.5, 4.4]];
// Hand shapes in local units: wrist at 0,0, fingers along +x, thumb towards -y.
const finger = (a, b, w, col, ink) => line(`M${f2(a)}L${f2(b)}`, ink, w + 1.3) + line(`M${f2(a)}L${f2(b)}`, col, w);
const HANDS = {
  relax: (k, i) => {
    const bent = (a, m, b, w) => line(`M${f2(a)}Q${f2(m)} ${f2(b)}`, i, w + 1.2) + line(`M${f2(a)}Q${f2(m)} ${f2(b)}`, k, w);
    return bent([9, 2.8], [14, 4], [16, 7.4], 3) + bent([9.5, 1], [16, 1.6], [18.4, 5.4], 3.2) + bent([10, -1], [17, -0.8], [19.4, 3], 3.3) +
      P(curveThrough([[-1, -4.4], [4, -5.4], [10, -4], [12, -0.4], [10.6, 4], [5, 5], [-1, 4.4]]), k) + bent([10, -2.6], [15.6, -3], [18.6, 0], 3.3) + bent([4, -4], [8, -8], [13, -6.2], 3.3);
  },
  open: (k, i) => finger([9, 3], [16, 6.6], 2.9, k, i) + finger([10, 1.2], [19, 2.8], 3.1, k, i) + finger([10, -1], [20, -1], 3.2, k, i) + finger([9.6, -2.8], [18.6, -4.6], 3.1, k, i) + finger([4, -3.4], [10.6, -10], 3.4, k, i) +
    P(curveThrough([[-1, -4.4], [5, -5.6], [10.6, -4.4], [11.6, 0], [10.6, 4.4], [5, 5.4], [-1, 4.4]]), k) + line('M3 -3.4Q7 -1 6.4 3.6', i, 0.8),
  // Seen from the edge, pressed flat on a wall, the floor or the other palm.
  flat: (k, i) => P(curveThrough([[-1, -4.3], [4, -4.8], [10, -3.4], [17, -2], [20.4, 0], [18, 1.9], [10, 3], [4, 4], [-1, 4.3]]), k) + line('M10.6 -.2L18.4 .1', i, 0.8) + finger([4, -3.6], [11.4, -6], 3, k, i),
  grip: (k, i) => P(curveThrough([[-1, -4.4], [5, -6.4], [11, -6], [14, -2.4], [13.6, 3], [9.6, 6.2], [4, 5.6], [-1, 4.4]]), k) + line('M13.4 -3.2Q9.6 -3.6 7.6 -2.6M14 0Q10 -.4 7.8 .4M12.8 3.2Q9.6 2.4 7.6 3.2', i, 1) + finger([4.6, -4], [10.6, -5.2], 3.2, k, i),
};
function hand(l, c, far, held) {
  const k = far ? inSkin(c.skin, 0.3) : c.skin, i = inSkin(c.skin, far ? 0.52 : 0.36);
  const kind = l.shape || (l.free ? 'relax' : 'flat');
  return `<g transform="translate(${f2(l.ha)}) rotate(${n1(l.handA)})${l.flip < 0 ? ' scale(1 -1)' : ''}">${held ? bottle(far) : ''}${HANDS[kind](k, i)}</g>`;
}
function bottle(far) {
  const b = far ? '#5E97AB' : '#7CC4DC', k = far ? '#24557F' : '#2C6EA6';
  return `<g transform="translate(8 0)"><rect x="-6.5" y="-19" width="13" height="38" rx="4.5" fill="${b}"/><rect x="-6.5" y="-4" width="13" height="11" fill="#F7FBFD" opacity=".85"/><path d="M-3.6 -14V14" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".6"/><rect x="-3.8" y="-25" width="7.6" height="7" rx="2" fill="${k}"/></g>`;
}
function arm(l, c, { far = false, s = 1, held = false } = {}) {
  const skin = far ? inSkin(c.skin, 0.3) : c.skin, cloth = far ? dark(c.kurta, 0.32) : c.kurta, ink = dark(c.kurta, far ? 0.5 : 0.34);
  const SL = [[-0.27, 3.4, 3.4], [-0.2, 7.6, 7.6], [-0.08, 10.6, 10.6], [0.08, 11.7, 11.7], [0.27, 11.4, 11.3], [0.5, 10.6, 10.8], [0.6, 10.4, 10.8]];
  let o = hand(l, c, far, held);
  o += P(tube(l.el, l.ha, FORE, s), skin) + P(tube(l.sh, l.el, UPPER, s), skin) + C(l.el, 6.9, skin);
  if (!far) o += P(edge(l.el, l.ha, FORE.slice(1, 5), s, 0.4), inSkin(c.skin, 0.13)) + line(curveThrough(sides(l.sh, l.el, [[0.93, 0, 5.4], [1.04, 0, 4.4]], s).B, false), inSkin(c.skin, 0.32), 1.1);
  o += P(tube(l.sh, l.el, SL, s), cloth, `stroke="${ink}" stroke-width="1.1"`);
  if (!far) o += P(edge(l.sh, l.el, SL.slice(1), s, 0.4), dark(c.kurta, 0.16));
  return o + hem(l.sh, l.el, 0.53, 0.62, 10.6, 11, far ? dark(c.trim, 0.3) : c.trim, s, 2);
}

// ---------- heads ----------
const eyeSide = (b) => (b > 0.6
  ? '<path d="M7.6 -.4Q11 1.6 14.6 -.6" fill="none" stroke="#2B1A17" stroke-width="1.7" stroke-linecap="round"/>'
  : '<path d="M7.6 -.2Q10.6 -4 14.8 -1.6Q15 .8 12.6 1.5Q9.6 1.9 7.6 -.2Z" fill="#FFFDF8"/><circle cx="12.7" cy="-.8" r="2.15" fill="#3B211A"/><circle cx="13.3" cy="-1.6" r=".65" fill="#fff"/><path d="M7 .2Q10.4 -4.4 15 -1.9" fill="none" stroke="#2B1A17" stroke-width="1.3" stroke-linecap="round"/>');
const eyesFront = (b) => [-1, 1].map((s) => `<g transform="translate(${s * 7.6} 0)">${b > 0.6
  ? '<path d="M-3.8 0Q0 2.2 3.8 0" fill="none" stroke="#2B1A17" stroke-width="1.7" stroke-linecap="round"/>'
  : '<path d="M-4 .2Q0 -4 4 .2Q0 2.8 -4 .2Z" fill="#FFFDF8"/><circle cy="-.4" r="2.1" fill="#3B211A"/><circle cx=".7" cy="-1.1" r=".6" fill="#fff"/><path d="M-4.4 .4Q0 -4.6 4.4 .4" fill="none" stroke="#2B1A17" stroke-width="1.3" stroke-linecap="round"/>'}</g>`).join('');
const streak = (c, d) => line(d, c.grey, 1.6);
const flowers = (list) => list.map((f) => C(f, 3, '#FFFDF3') + C(f, 0.9, '#F3D98A')).join('');

function sideHead(c, blink) {
  const ink = inSkin(c.skin, 0.62), soft = inSkin(c.skin, 0.3), lip = mixColor(c.skin, '#A8303A', 0.5);
  const face = P('M-4 -22C5 -23.4 13.6 -19 16.4 -11C17.2 -8.4 17.2 -6 16.6 -3.4C16.6 -1.6 18.6 1 21.6 4.6C22.9 6.3 22 7.8 19.4 8C18.5 8.3 18.6 9 19 9.8C20.6 10.6 20.9 11.8 19.4 12.7C20.4 13.6 20.2 15 18.6 15.6C18 16.2 18.4 17 18.6 18C18.6 21.4 15.4 23.6 11.6 23.2C4 22.6 -4 18.6 -9 11L-14 -4C-14 -16 -10 -21.4 -4 -22Z', c.skin);
  const feat = P('M-6 13C0 20 6 22.6 12 23.2C6 23.8 -4 20 -9 11Z', soft, 'opacity=".55"') +
    `<ellipse cx="10.4" cy="8" rx="4.4" ry="3.2" fill="${mixColor(c.skin, '#D8473F', 0.4)}" opacity=".42"/>` + eyeSide(blink) +
    line('M7.2 -7.4Q11 -11 15.8 -8.6', mixColor(c.hair, '#3A2620', c.head === 'hijab' ? 0.85 : 0.5), 1.6) +
    P('M19.3 10.4C17.4 10.8 15 11 13 11C14.6 14.4 17.4 15.8 18.9 15C20 14.2 19.4 13.2 18.8 12.9C19.8 12.4 20 11 19.3 10.4Z', lip) + line('M12.4 10.5Q14.4 13 18.8 12.8', ink, 1) + line('M14.2 7.4Q11.4 8.6 10.8 11.6', soft, 1) + line('M18 7.2Q19 6.4 19.9 7', ink, 0.9) + line('M8.6 3.2Q11 4.4 13.4 3.6', soft, 0.8) +
    (c.bindi ? C([16.3, -5.4], 1.3, c.bindi) : '') +
    (c.glasses ? `<ellipse cx="13" cy="-.2" rx="4.9" ry="5.2" fill="#fff" fill-opacity=".14" stroke="#4A3B3A" stroke-width="1.3"/>` + line('M8 -1L-2 -.6', '#4A3B3A', 1.3) : '');
  const ear = P(curveThrough([[-5.4, -1.6], [-2.4, -2.6], [0.4, 0], [-0.4, 4.4], [-2.6, 8], [-5.2, 6]]), inSkin(c.skin, 0.08)) + line('M-3.8 .4Q-1.2 .4 -2 3.6', soft, 1) + C([-2.8, 9.6], 1.8, c.trim);
  if (c.head === 'hijab') {
    const dk = dark(c.hair, 0.24);
    return face + feat +
      P('M14.6 -16C8 -28 -12 -29 -21 -17C-29 -5 -27 14 -21 28C-14 39 8 41 17 33C16 29 14 26 10.6 23.8C3 22 -1.4 14 -.6 5C.4 -4 8.4 -8 14.6 -16Z', c.hair) +
      P('M-21 -17C-29 -5 -27 14 -21 28C-18 33 -13 36 -7 37.4C-16 28 -20 10 -17 -8C-16 -14 -13 -19 -9 -23C-14 -22.6 -18 -21 -21 -17Z', dk, 'opacity=".55"') +
      line('M-3 12C-8 20 -14 24 -20 24M0 19C-3 27 -9 31 -15 32M4 25C3 30 0 34 -5 36', dk, 1.5) + line('M14.6 -16C8.4 -8 .4 -4 -.6 5C-1.4 14 3 22 10.6 23.8', c.trim, 1.8);
  }
  if (c.head === 'short')
    return face + feat + P('M15.6 -13C13.6 -27 -7 -31 -18 -21C-27 -12 -26 4 -19 14C-15 19 -9 17 -7 12C-8 6 -7 2 -4 -2C3 -5 11 -7 15.6 -13Z', c.hair) +
      streak(c, 'M9 -17C1 -20 -10 -18 -16 -8M4 -11C-6 -13 -15 -6 -17 4M12 -19C4 -24 -8 -23 -15 -16') + ear;
  return C([-25, 5], 10.5, c.hair) + streak(c, 'M-31 3Q-26 -1 -20 2M-31 8Q-26 4 -20 7') + flowers([[-19, -5], [-25, -5.5], [-31, -2], [-34.5, 4], [-33.5, 10.5], [-29, 15.5]]) + face + feat +
    P('M14 -16.6C8 -27.5 -9 -28 -17.5 -19C-25.5 -10 -24 4 -17 12C-13 16 -8 15 -6.4 11C-8 6 -7 1 -4 -2C2 -5 10 -8 14 -16.6Z', c.hair) +
    streak(c, 'M9 -17C1 -18 -10 -15 -17 -4M4 -11.5C-5 -11 -13 -5 -17 4M11 -20C3 -24 -8 -22 -15 -14') + ear;
}
function frontHead(c, blink) {
  const soft = inSkin(c.skin, 0.3), lip = mixColor(c.skin, '#A8303A', 0.5), ink = inSkin(c.skin, 0.62);
  const face = P('M0 -23C13 -23 18.6 -13 18 -2C17.6 9 11.4 19.6 5 22.8C2 24 -2 24 -5 22.8C-11.4 19.6 -17.6 9 -18 -2C-18.6 -13 -13 -23 0 -23Z', c.skin);
  const brow = mixColor(c.hair, '#3A2620', c.head === 'hijab' ? 0.85 : 0.5);
  const feat = [-1, 1].map((s) => `<ellipse cx="${s * 10.4}" cy="8" rx="4" ry="3" fill="${mixColor(c.skin, '#D8473F', 0.4)}" opacity=".42"/>`).join('') + eyesFront(blink) +
    line('M-12 -6.8Q-8.4 -10.6 -4 -8.2M4 -8.2Q8.4 -10.6 12 -6.8', brow, 1.6) + line('M-1.2 -1Q-2 4 -3 6.4Q0 8.8 3 6.4', soft, 1.2) +
    P('M-6.6 11.6Q-2.8 11.2 0 12.2Q2.8 11.2 6.6 11.6Q4 17.6 0 17.6Q-4 17.6 -6.6 11.6Z', lip) + line('M-7.2 11Q-4 14.8 0 14.8Q4 14.8 7.2 11', ink, 1) + line('M-8 8.6Q-9.6 11 -8.6 14M8 8.6Q9.6 11 8.6 14', soft, 0.9) + (c.bindi ? C([0, -9.4], 1.7, c.bindi) : '') +
    (c.glasses ? [-1, 1].map((s) => `<ellipse cx="${s * 7.8}" cy=".2" rx="6.2" ry="5.6" fill="#fff" fill-opacity=".14" stroke="#4A3B3A" stroke-width="1.3"/>`).join('') + line('M-1.6 -.6Q0 -1.6 1.6 -.6M-14 -.6L-18 -1.4M14 -.6L18 -1.4', '#4A3B3A', 1.3) : '');
  const ears = [-1, 1].map((s) => `<ellipse cx="${s * 18.2}" cy="2" rx="3" ry="5" fill="${inSkin(c.skin, 0.12)}"/>` + C([s * 18.8, 8], 1.8, c.trim)).join('');
  if (c.head === 'hijab')
    return P('M0 -30C17 -30 25 -17 24 -1C24 10 26 22 29 32C18 42 -18 42 -29 32C-26 22 -24 10 -24 -1C-25 -17 -17 -30 0 -30Z', c.hair) + face + feat +
      line('M0 -22C12 -22 17.6 -13 17.2 -2C16.8 11 8.6 22.4 0 22.4C-8.6 22.4 -16.8 11 -17.2 -2C-17.6 -13 -12 -22 0 -22Z', c.hair, 5) + line('M-12 25C-4 31 8 31 17 24M-17 31C-6 37 8 37 20 32', dark(c.hair, 0.25), 1.6);
  const cap = P('M0 -29C16 -29 24 -18 22.5 -2C21.6 2 20 3 18.6 -2C18 -10 10 -14 1 -20C-9 -14 -18 -10 -18.6 -2C-20 3 -21.6 2 -22.5 -2C-24 -18 -16 -29 0 -29Z', c.hair) + streak(c, 'M2 -23C9 -21 16 -16 19 -8M-2 -23C-9 -21 -16 -16 -19 -8M4 -26C12 -24 18 -18 20.6 -10M-4 -26C-12 -24 -18 -18 -20.6 -10');
  if (c.head === 'short') return P('M0 -29C18 -29 26 -14 24 2C23 12 19 17 14 17L-14 17C-19 17 -23 12 -24 2C-26 -14 -18 -29 0 -29Z', c.hair) + face + ears + cap + feat;
  return P('M-20 4C-24 14 -18 22 -10 22L10 22C18 22 24 14 20 4Z', c.hair) + flowers([[-20, 8], [-23.5, 13.5], [-22.5, 19.5], [20, 8], [23.5, 13.5], [22.5, 19.5]]) + face + feat + ears + cap;
}
const backHead = (c) => P('M0 -29C17 -29 24 -16 22.6 -2C21.6 12 14 23 0 23C-14 23 -21.6 12 -22.6 -2C-24 -16 -17 -29 0 -29Z', c.hair) + streak(c, 'M-4 -26C-14 -20 -18 -8 -14 6M4 -26C14 -20 18 -8 14 6M0 -27C-3 -18 -4 -8 -3 0') + C([0, 8], 12, dark(c.hair, 0.14)) + streak(c, 'M-7 6Q0 0 7 6M-7 12Q0 7 7 12') +
  flowers([[-12, 3], [-9, -3.4], [-3, -6.4], [4, -6.2], [9.6, -2.8], [12.2, 3.6]]);

// ---------- torso ----------
// Forward or backward shift of the spine at height u: its natural S shape plus any bend.
const bump = (u, at, w) => Math.exp(-(((u - at) / w) ** 2));
const spine = (j, u) => 2.4 * bump(u, 24, 15) - 2.6 * bump(u, 60, 16) + (j.curve || 0) * Math.sin(Math.PI * Math.max(0, Math.min(1, (u + 4) / 90)));
const onBody = (j, u, f) => add(add(j.hip, j.up, u), j.face, f + (j.view === 'front' ? 0 : spine(j, u)));
const FRONT = [[-15, 7], [-6, 15], [4, 17.4], [16, 18.4], [28, 18], [38, 17], [47, 18.8], [55, 20.2], [63, 17.6], [71, 13], [78, 9.6], [84, 7]];
const BACK = [[90, 6.4], [83, 9.4], [75, 12.4], [64, 13.8], [50, 13], [36, 12.4], [23, 14.2], [11, 18.6], [1, 20.4], [-8, 18.8], [-16, 8]];
const HALF = [[-14, 19], [0, 21.4], [12, 20.6], [28, 18.4], [38, 18], [50, 19.8], [60, 20.8], [69, 22], [76, 19.4], [82, 12.6], [88, 8.8]];

function torso(j, c, id, opt) {
  const shade = dark(c.kurta, 0.17), fold = dark(c.kurta, 0.36);
  if (j.view === 'front') {
    const R = HALF.map(([u, w]) => onBody(j, u, w)), L = HALF.map(([u, w]) => onBody(j, u, -w));
    const d = curveThrough([...R, ...L.reverse()]), at = (u, f) => f2(onBody(j, u, f));
    let o = P(d, c.kurta) + P(d, `url(#${id})`) + P(curveThrough([...HALF.slice(1, 8).map(([u, w]) => onBody(j, u, -w)), ...HALF.slice(1, 8).reverse().map(([u, w]) => onBody(j, u, -w * 0.72))]), shade);
    if (j.back) {
      const k = j.squeeze || 0; // shoulder blades slide together
      return o + [-1, 1].map((s) => line(curveThrough([onBody(j, 70, s * (13 - 5 * k)), onBody(j, 60, s * (7.6 - 4.6 * k)), onBody(j, 50, s * (10 - 5 * k)), onBody(j, 56, s * (16 - 5 * k))], false), fold, 2)).join('') + line(`M${at(72, 0)}L${at(14, 0)}`, fold, 1.2, 'opacity=".6"');
    }
    return o + line(`M${at(53, -14)}Q${at(46, -8)} ${at(49, -2)}M${at(53, 14)}Q${at(46, 8)} ${at(49, 2)}`, shade, 1.5) + line(`M${at(24, 16)}Q${at(22, 9)} ${at(25, 4)}`, shade, 1.3);
  }
  const bl = (u) => (j.belly || 0) * 6 * bump(u, 24, 13);
  const F = FRONT.map(([u, w]) => onBody(j, u, w + bl(u))), B = BACK.map(([u, w]) => onBody(j, u, -w));
  const d = curveThrough([...F, ...B]), back = BACK.slice(2, 10);
  let o = P(d, c.kurta) + P(d, `url(#${id})`) + P(curveThrough([...back.map(([u, w]) => onBody(j, u, -w)), ...back.slice().reverse().map(([u, w]) => onBody(j, u, -w * 0.52))]), shade);
  o += line(curveThrough([onBody(j, 49, 17), onBody(j, 45.5, 11), onBody(j, 48, 5)], false), shade, 1.6);
  // Folds where the body bends at the hip or waist.
  const flex = opt.flex || 0;
  if (flex > 35) o += line(`M${f2(onBody(j, 13, 17))}Q${f2(onBody(j, 9, 8))} ${f2(onBody(j, 10, -1))}M${f2(onBody(j, 21, 16.6))}Q${f2(onBody(j, 17, 9))} ${f2(onBody(j, 18, 3))}`, fold, 1.4);
  return o;
}

function panel(l, c, id, far) {
  const cloth = far ? dark(c.kurta, 0.26) : c.kurta, W = [[-0.16, 15, 15], [0, 18.4, 18.6], [0.2, 18.8, 18.6], [0.36, 18.8, 18.2], [0.44, 18.9, 18]];
  const t = tube(l.hp, l.kn, W);
  return P(t, cloth) + (far ? '' : P(t, `url(#${id})`) + P(edge(l.hp, l.kn, W.slice(1), 1, 0.42), dark(c.kurta, 0.17))) + hem(l.hp, l.kn, 0.38, 0.47, 18.7, 18, far ? dark(c.trim, 0.3) : c.trim, 1, 3);
}

// ---------- the whole figure ----------
const thighA = (l) => deg(Math.atan2(l.kn[0] - l.hp[0], l.kn[1] - l.hp[1]));
function drawFigure(j, look, id, opt = {}, blink = 0) {
  const c = LOOKS[look], front = j.view === 'front', L = j.limbs;
  const neckSkin = inSkin(c.skin, 0.16), hu = [Math.sin(rad(j.headDir)), -Math.cos(rad(j.headDir))];
  const nb = add(j.neck, j.up, -5), nt = add(j.hc, hu, -12);
  const neck = P(tube(nb, nt, [[-0.1, 11, 11.5], [0.25, 9.6, 9.8], [0.7, 9, 9.2], [1, 9, 9.4]]), neckSkin);
  const head = `<g transform="translate(${f2(j.hc)}) rotate(${n1(j.headDir)}) scale(.9)">${j.back ? backHead(c) : front ? frontHead(c, blink) : sideHead(c, blink)}</g>`;
  let out = `<defs><pattern id="${id}" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="translate(${f2(j.hip)}) rotate(${n1(j.torso)})"><path d="M3 1.6L4.4 3L3 4.4L1.6 3ZM9.5 8.1L10.9 9.5L9.5 10.9L8.1 9.5Z" fill="${c.trim}" opacity=".7"/></pattern></defs>`;
  if (!front) {
    const flex = Math.max(...['n', 'f'].map((k) => thighA(L[k]) + j.torso));
    out += arm(L.f, c, { far: true, held: opt.bottle }) + leg(L.f, c, { far: true, shoe: opt.shoes }) + panel(L.f, c, id, true) + leg(L.n, c, { shoe: opt.shoes }) + neck + torso(j, c, id, { flex }) + panel(L.n, c, id);
    if (c.head !== 'hijab') out += line(curveThrough([onBody(j, 86, -8), onBody(j, 80, 1), onBody(j, 79, 9)], false), c.trim, 2.6);
    return out + head + arm(L.n, c, { held: opt.bottle });
  }
  const at = (u, f) => f2(onBody(j, u, f));
  const yoke = j.back ? line(`M${at(82, -10)}Q${at(77, 0)} ${at(82, 10)}`, c.trim, 2.6) : P(`M${at(85, -9.5)}Q${at(70, -8)} ${at(63, 0)}Q${at(70, 8)} ${at(85, 9.5)}Z`, neckSkin, `stroke="${c.trim}" stroke-width="2.4" stroke-linejoin="round"`);
  const legs = leg(L.l, c, { front, s: -1, shoe: opt.shoes }) + leg(L.r, c, { front, s: 1, shoe: opt.shoes });
  const arms = arm(L.l, c, { s: -1 }) + arm(L.r, c, { s: 1 });
  let skirt;
  if (opt.seated) skirt = P(curveThrough([add(L.l.hp, [-15, -6]), add(mixP(L.l.hp, L.l.kn, 0.6), [-14, 0]), add(mixP(L.l.hp, L.l.kn, 0.7), [0, 6]), add(j.hip, [0, 6]), add(mixP(L.r.hp, L.r.kn, 0.7), [0, 6]), add(mixP(L.r.hp, L.r.kn, 0.6), [14, 0]), add(L.r.hp, [15, -6])]), dark(c.kurta, 0.08));
  else {
    const e = 0.5, a = add(mixP(L.l.hp, L.l.kn, e), [-17, 0]), b = add(mixP(L.r.hp, L.r.kn, e), [17, 0]), m = [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + 6];
    const tl = onBody(j, 12, -20.6), tr = onBody(j, 12, 20.6), up = (p, k) => [p[0], p[1] - k];
    const d = `M${f2(tl)}C${f2(add(L.l.hp, [-14, 4]))} ${f2(up(a, 14))} ${f2(a)}Q${f2(m)} ${f2(b)}C${f2(up(b, 14))} ${f2(add(L.r.hp, [14, 4]))} ${f2(tr)}Z`;
    skirt = P(d, c.kurta) + P(d, `url(#${id})`) + line(`M${f2(mixP(tl, a, 0.35))}L${f2(up(mixP(a, b, 0.22), 2))}M${f2(mixP(tr, b, 0.35))}L${f2(up(mixP(a, b, 0.78), 2))}`, dark(c.kurta, 0.2), 1.5) + P(`M${f2(up(a, 6))}L${f2(a)}Q${f2(m)} ${f2(b)}L${f2(up(b, 6))}Q${f2(up(m, 6))} ${f2(up(a, 6))}Z`, c.trim);
  }
  return out + (opt.armsBehind ? arms : '') + (opt.seated ? leg(L.l, c, { front, s: -1 }) + leg(L.r, c, { front, s: 1 }) + skirt : legs + skirt) + torso(j, c, id, {}) + neck + yoke + head + (opt.armsBehind ? '' : arms);
}

return { LEN, FLOOR, LOOKS, rad, deg, n1, lerp, add, mixP, unit, mixColor, curveThrough, P, C, line, onBody, drawFigure };
})();
const MOVES = (() => {
// How each exercise is drawn: poses, props, setting, cues and character.
// Coordinates are on a 400 x 400 board with the floor at y = 350.
// n = near side, f = far side (side view); l / r = screen left / right (front view).
// Hands: [x, y, angle] is planted on something; { r: [dx, dy] } hangs from the shoulder.
// Frames: go = word shown while moving into the pose, at = word while staying in it.
// arrows: drawn along the real path of a joint between two poses. feel: where it works.
// pics: one picture per written step. f = pose, a = arrows, g = faint starting pose, z = close-up.
const S = (o) => ({ view: 'side', hip: [190, 203], torso: 1, nf: [187, 340, 0], ff: [195, 340, 0], nh: { r: [7, 86] }, fh: { r: [13, 85] }, ...o });
const F = (o) => ({ view: 'front', hip: [200, 203], torso: 0, lf: [188, 340], rf: [212, 340], lh: { r: [-13, 85] }, rh: { r: [13, 85] }, ...o });
const SIT = (o) => S({ hip: [164, 254], torso: 1, nf: [226, 340, 0], ff: [234, 340, 0], nh: [212, 243, 14], fh: [222, 243, 14], ...o });
const LIE = (o) => S({ hip: [206, 328], torso: -90, head: -6, nf: [270, 340, 0], ff: [279, 340, 0], nh: { r: [85, 15], a: 0 }, fh: { r: [85, 11], a: 0 }, nhs: 'flat', fhs: 'flat', ...o });
const SITF = (o) => F({ hip: [200, 256], lk: [178, 274], rk: [222, 274], lf: [176, 340], rf: [224, 340], lh: [181, 258, 84], rh: [219, 258, 96], ...o });
const hold = { nh: [250, 176, 24], fh: [256, 176, 24], hs: 'grip' };
const seat = { nh: [172, 266, 66], fh: [182, 266, 66], hs: 'grip' };
const slow = (f) => ({ ...f, hold: 3300, move: 1700 });
const room = [['window', 40], ['plant', 356]], roomR = [['window', 236], ['plant', 322]];
const rotate = ([x, y], a) => { const r = (a * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r); return [x * c - y * s, x * s + y * c]; };
// Ankle position when the ball (toe) or the heel stays on the floor and the foot tips by a degrees.
const toe = (x, a) => { const [u, v] = rotate([17, 10], a); return [x + 17 - u, 350 - v, a]; };
const heel = (x, a) => { const [u, v] = rotate([-7, 10], a); return [x - 7 - u, 350 - v, a]; };
const arc = (x, y, rx, ry, a0, a1) => Array.from({ length: 9 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / 8) * Math.PI) / 180; return [x + rx * Math.cos(a), y + ry * Math.sin(a)]; });

// Walking, built from how a foot really travels: heel strike, foot flat, roll over the
// toes, then swing through. While on the floor the foot moves back at a steady speed.
function gait({ step, stance, lift, strike, push, ms, hipY, bob, lean = 3, arms, n = 12 }) {
  const mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
  const footAt = (p) => {
    p = ((p % 1) + 1) % 1;
    const x0 = 190 + step / 2 - 6, X = (q) => x0 - step * (q / stance);
    if (p <= stance) {
      const q = p / stance;
      return q < 0.16 ? heel(X(p), strike * (1 - q / 0.16)) : q > 0.55 ? toe(X(p), push * ((q - 0.55) / 0.45) ** 1.6) : [X(p), 340, 0];
    }
    const t = (p - stance) / (1 - stance), A = toe(X(stance), push), B = heel(X(0), strike), e = ease(t);
    return [mix(A[0], B[0], e), mix(A[1], B[1], e) - Math.sin(Math.PI * t) * lift, t < 0.55 ? mix(push, 4, t / 0.55) : mix(4, strike, (t - 0.55) / 0.45)];
  };
  return Array.from({ length: n }, (_, i) => {
    const p = i / n;
    return S({ hip: [190, hipY - bob * Math.cos(4 * Math.PI * (p - stance / 2))], torso: lean, head: -lean, nf: footAt(p), ff: footAt(p + 0.5), nh: arms(p), fh: arms(p + 0.5), hold: 0, move: ms / n });
  });
}
const swingArm = (back, fwd, elbow) => (p) => {
  const c = -Math.cos(2 * Math.PI * (p - 0.03)), u = ((c > 0 ? fwd : back) * c * Math.PI) / 180, w = u + ((elbow + 12 * c) * Math.PI) / 180;
  return { r: [46 * Math.sin(u) + 42 * Math.sin(w), 46 * Math.cos(u) + 42 * Math.cos(w)] };
};

const tandem = S({ hip: [190, 205], nf: [212, 340, 0], ff: [168, 340, 0], nh: { r: [14, 84] }, fh: [240, 158, -60], fhs: 'flat' });
// The same front pose seen from the other side.
const flipF = ({ lf, rf, lh, rh, leb, reb, ...p }) => { const h = (o) => ({ r: [-o.r[0], o.r[1]], ...(o.a != null ? { a: 180 - o.a } : {}) }), f = (o) => [400 - o[0], o[1], -(o[2] || 0)]; return { ...p, hip: [400 - p.hip[0], p.hip[1]], torso: -p.torso, head: -(p.head || 0), lf: f(rf), rf: f(lf), lh: h(rh), rh: h(lh), ...(leb != null ? { leb: -reb, reb: -leb } : {}) }; };

const MOVES = {
  'thiruvathira': { look: 'bun', key: 1, set: [['palms']], frames: [
    F({ lh: { r: [18, 41], a: -64 }, rh: { r: [-18, 41], a: -116 }, hs: 'flat', hold: 200, move: 750, go: 'clap', at: 'clap' }),
    F({ hip: [218, 207], lf: [176, 340, 0], rf: [244, 340, 0], torso: 3, head: 5, lh: { r: [-72, -24] }, rh: { r: [71, -36] }, hs: 'open', leb: 1, reb: -1, hold: 200, move: 750, go: 'stepSide', at: 'stepSide' }),
    F({ hip: [212, 203], lf: [200, 340], rf: [224, 340], lh: { r: [18, 41], a: -64 }, rh: { r: [-18, 41], a: -116 }, hs: 'flat', hold: 200, move: 750, go: 'clap', at: 'clap' }),
    F({ hip: [182, 207], lf: [156, 340], rf: [224, 340], torso: -3, head: -5, lh: { r: [-71, -36] }, rh: { r: [72, -24] }, hs: 'open', leb: 1, reb: -1, hold: 200, move: 750, go: 'stepSide', at: 'stepSide' }),
  ].map(flipF),
  pics: [{ f: 0 }, { f: 1, a: [{ d: [[138, 330], [120, 330], [102, 330]] }, { d: [[132, 160], [108, 146], [94, 124]] }] }, { f: 2 }, { f: 3, a: [{ d: [[262, 330], [280, 330], [298, 330]] }, { d: [[268, 160], [292, 146], [306, 124]] }] }] },
  'tree': { look: 'green', key: 1, set: [['window', 270]], props: [['chair', 126, 1]], frames: [
    F({ lh: [130, 176, 150], rh: { r: [16, 84] }, lhs: 'grip', hold: 700, move: 1500, go: 'lower' }),
    F({ hip: [196, 203], lh: [130, 176, 150], rh: [204, 158, -112], lhs: 'grip', rhs: 'flat', rf: [202, 303, 98, 's'], lf: [192, 340], hold: 4000, move: 1500, go: 'kneeOut' }),
  ], arrows: [{ from: 0, to: 1, d: [[232, 300], [256, 288], [274, 268]] }],
  pics: [{ f: 0 }, { pose: F({ hip: [196, 203], lh: [130, 176, 150], rh: { r: [16, 84] }, lhs: 'grip', rf: [202, 303, 98, 's'], lf: [192, 340] }), a: [0], g: 0 }, { f: 1, a: [{ d: [[262, 204], [256, 180], [236, 162]] }] }, { f: 0, a: [{ d: [[262, 292], [256, 312], [240, 328]] }] }] },
  'bottle-curl': { look: 'hijab', key: 2, set: room, opt: { bottle: true }, feel: [['arm', 'n']], frames: [
    S({ nh: { r: [5, 87] }, fh: { r: [15, 86] }, hs: 'grip', hold: 700, move: 700, go: 'lower' }),
    S({ nh: { r: [43, 46] }, fh: { r: [51, 45] }, hs: 'grip', hold: 0, move: 700, glow: 0.7 }),
    S({ nh: { r: [28, 13] }, fh: { r: [37, 13] }, hs: 'grip', hold: 700, move: 900, go: 'curl', glow: 1 }),
    S({ nh: { r: [43, 46] }, fh: { r: [51, 45] }, hs: 'grip', hold: 0, move: 900, glow: 0.7 }),
  ], arrows: [{ from: 0, to: 2, j: 'nh', o: [30, -2] }, { from: 2, to: 0, j: 'nh', o: [30, 6] }],
  pics: [{ f: 0 }, { f: 0, z: [204, 166, 170], guide: 0 }, { f: 2, g: 0, a: [0], feel: 1 }, { f: 1, g: 2, a: [1] }] },
  'wall-push-up': { look: 'short', key: 1, guide: 0, set: [['window', 36], ['wall', 306]], feel: [['chest'], ['shoulder', 'n']], frames: [
    S({ hip: [197, 206.5], torso: 13, head: -10, nf: [166, 340, 0], ff: [174, 340, 0], nh: [301, 137, -86], fh: [303, 132, -86], hs: 'flat', hold: 700, move: 1500, go: 'pushOut' }),
    S({ hip: [221, 214], torso: 24, head: -14, nf: toe(166, 7), ff: toe(174, 7), nh: [301, 137, -86], fh: [303, 132, -86], hs: 'flat', hold: 500, move: 1300, go: 'bendIn' }),
  ], arrows: [{ from: 0, to: 1, j: 'chest', o: [-54, 26] }, { from: 1, to: 0, j: 'chest', o: [-72, 26] }],
  pics: [{ f: 0 }, { f: 0, guide: 1 }, { f: 1, g: 0, a: [0], feel: 1 }, { f: 0, g: 1, a: [1] }] },
  'walk': { look: 'hijab', key: 0, linear: true, scroll: 0.098, set: [['palms'], ['tufts']], opt: { shoes: '#E0637C' }, frames: gait({ step: 80, stance: 0.62, lift: 13, strike: -20, push: 44, ms: 1320, hipY: 207, bob: 2.4, lean: 4, arms: swingArm(34, 30, 62) }),
  pics: [{ pose: S({}) }, { f: 0, z: [206, 306, 150], a: [{ d: [[272, 322], [262, 338], [246, 341]], size: 0.8 }] }, { f: 0, a: [{ d: [[262, 212], [272, 190], [268, 166]] }] }, { f: 9 }] },
};
return MOVES;
})();
const { LEN, FLOOR, LOOKS, rad, deg, n1, lerp, add, mixP, unit, mixColor, curveThrough, P, C, line, onBody, drawFigure } = BODY;
// Poses, movement and pictures. A pose is a small set of joint targets; the limbs are
// solved from those, so every exercise shares one body (body.js) and one way of moving.


// Two-bone solve: returns the middle joint and the reachable end point.
function solve(a, t, l1, l2, sign) {
  t = [t[0], t[1]];
  let d = Math.hypot(t[0] - a[0], t[1] - a[1]);
  const u = unit(a, t), max = l1 + l2 - 0.4;
  if (d > max) { d = max; t = add(a, u, d); }
  d = Math.max(d, Math.abs(l1 - l2) + 1);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  return { mid: [a[0] + u[0] * along + u[1] * h * sign, a[1] + u[1] * along - u[0] * h * sign], end: t };
}
const ang = (a, b) => deg(Math.atan2(b[1] - a[1], b[0] - a[0]));
const dirOf = (a) => [Math.cos(rad(a)), Math.sin(rad(a))];

// ---------- pose -> joints ----------
function joints(p) {
  const T = p.torso || 0, H = p.head || 0, up = [Math.sin(rad(T)), -Math.cos(rad(T))], face = [-up[1], up[0]];
  const front = p.view === 'front', neck = add(p.hip, up, LEN.torso);
  const j = { view: p.view, back: p.back, squeeze: p.squeeze || 0, hip: p.hip, neck, up, face, torso: T, curve: p.curve || 0, belly: p.belly || 0, glow: p.glow ?? 0, headDir: T + H, limbs: {} };
  const nd = rad(T + H * 0.55 + (front ? 0 : 9)); // the neck shares the bend and leans a little forward
  j.hc = add(add(neck, up, (p.shrug || 0) * -0.1), [Math.sin(nd), -Math.cos(nd)], LEN.neck);
  (front ? ['l', 'r'] : ['n', 'f']).forEach((k, i) => {
    const side = front ? (i ? 1 : -1) : 0, HD = p[k + 'h'], F = p[k + 'f'];
    let sh = front ? add(add(neck, face, 21 * side), up, -5 + (p.shrug || 0)) : add(add(neck, up, -5 + (p.shrug || 0)), face, (p.roll || 0) + (k === 'f' ? 2 : 0));
    let hd = HD.r ? add(sh, HD.r) : HD;
    // The shoulder rises with the arm, as the shoulder blade turns.
    const rise = Math.max(0, Math.min(1, ((hd[0] - sh[0]) * up[0] + (hd[1] - sh[1]) * up[1]) / 85)) * 6;
    sh = add(sh, up, rise);
    if (HD.r) hd = add(hd, up, rise);
    const hp = front ? add(p.hip, face, 11 * side) : p.hip;
    const eSign = p[k + 'eb'] ?? (front ? side : -1), kSign = p[k + 'kb'] ?? (front ? side : 1);
    const A = solve(sh, hd, LEN.upper, LEN.fore, eSign);
    const G = p[k + 'k'] ? { mid: p[k + 'k'], end: [F[0], F[1]] } : solve(hp, F, LEN.thigh, LEN.shin, kSign);
    const l = { sh, el: A.mid, ha: A.end, handA: (HD.r ? HD.a : HD[2]) ?? ang(A.mid, A.end), free: !!HD.r, shape: p[k + 'hs'] || p.hs, hp, eSign, kSign, kn: G.mid, an: G.end, footA: F[2] || 0, legFree: F[3] === 'f', sideFoot: F[3] === 's', kFix: !!p[k + 'k'] };
    if (front) l.flip = thumb(l.handA, side);
    j.limbs[k] = l;
  });
  return j;
}
// Front view: turn the hand so the thumb points up and inward.
const thumb = (a, side) => (Math.sin(rad(a)) * -side * 0.6 + Math.cos(rad(a)) * 0.8 >= 0 ? 1 : -1);

// ---------- movement ----------
const near = (a, ref) => ref + (((a - ref) % 360) + 540) % 360 - 180;
const spline = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
// The speed curve of a real reach or step: slow start, fast middle, soft arrival.
const natural = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const NUM = ['torso', 'head', 'curve', 'belly', 'glow', 'shrug', 'roll', 'squeeze'];
// Planted hands never slide, so the body stays within arm's reach; knees rest on the
// floor, so the hips stay high enough. Each rule nudges the hips, so settle them together.
const sunk = (q) => Math.max(...Object.values(q.limbs).map((l) => l.kn[1])) > FLOOR - 6;
function settle(m, planted) {
  let J = joints(m);
  for (let round = 0; round < 4; round++) {
    let moved = false;
    for (const k of planted) {
      const l = J.limbs[k], h = m[k + 'h'], far = Math.hypot(h[0] - l.sh[0], h[1] - l.sh[1]) - (LEN.upper + LEN.fore - 1.5);
      if (far > 0.01) { m.hip = add(m.hip, unit(l.sh, h), far); J = joints(m); moved = true; }
    }
    if (sunk(J)) {
      // Hips rise while the shoulders stay where they are, so the trunk tips with them.
      const y = m.hip[1], T = m.torso, tip = 57 / (LEN.torso * Math.max(0.5, Math.sin(rad(T))));
      const lift = (c) => { m.hip = [m.hip[0], y - c]; if (T > 30) m.torso = T + c * tip; return joints(m); };
      let lo = 0, hi = 60;
      for (let q = 0; q < 9; q++) { const c = (lo + hi) / 2; if (sunk(lift(c))) lo = c; else hi = c; }
      J = lift(hi); moved = true;
    }
    if (!moved) break;
  }
  return J;
}
const ready = new WeakMap();
function prep(ex) {
  if (ready.has(ex)) return ready.get(ex);
  const fr = ex.frames, key = ex.key ?? 1, any = fr.some((f) => f.glow != null);
  const V = fr.map((f, i) => {
    const g = { ...f }, j = f.view === 'front' ? joints(f) : settle(g, ['n', 'f'].filter((k) => !f[k + 'h'].r)), v = { hx: g.hip[0], hy: g.hip[1] };
    for (const k of NUM) v[k] = g[k] || 0;
    if (!any) v.glow = i === key ? 1 : 0.15;
    for (const [k, l] of Object.entries(j.limbs))
      Object.assign(v, { [k + 'hx']: l.ha[0], [k + 'hy']: l.ha[1], [k + 'fx']: l.an[0], [k + 'fy']: l.an[1], [k + 'kx']: l.kn[0], [k + 'ky']: l.kn[1], [k + 'e']: l.eSign, [k + 'k']: l.kSign, [k + 'A']: l.handA, [k + 'U']: ang(l.sh, l.el), [k + 'W']: ang(l.el, l.ha), [k + 'F']: l.footA, [k + 'T']: ang(l.hp, l.kn), [k + 'S']: ang(l.kn, l.an) });
    for (const [k, l] of Object.entries(j.limbs)) if (!l.free) { v[k + 'hx'] = f[k + 'h'][0]; v[k + 'hy'] = f[k + 'h'][1]; }
    // From the side an arm always swings through the front of the body, never behind the head.
    if (f.view !== 'front') for (const k of Object.keys(j.limbs)) {
      v[k + 'U'] = j.torso + wrap(v[k + 'U'] - j.torso, -135);
      v[k + 'W'] = v[k + 'U'] + wrap(v[k + 'W'] - v[k + 'U'], -200);
    }
    return { v, j };
  });
  ready.set(ex, V);
  return V;
}
const ANGLE = /^.[AUWFTS]$/, SWING = /^[nf][UW]$/;
const wrap = (a, lo) => lo + ((((a - lo) % 360) + 360) % 360);
const holdOf = (f) => f.hold ?? 600, moveOf = (f) => f.move ?? 1100;
const cycle = (ex) => ex.frames.reduce((a, f) => a + holdOf(f) + moveOf(f), 0);

// Where the loop is at a moment: which movement, how far along, and how long is left.
function locate(ex, ms) {
  const fr = ex.frames, n = fr.length;
  let t = ((ms % cycle(ex)) + cycle(ex)) % cycle(ex), i = 0;
  while (t >= holdOf(fr[i]) + moveOf(fr[i])) t -= holdOf(fr[i]) + moveOf(fr[i++]);
  if (t < holdOf(fr[i])) return { i, a: i, span: 0, still: true, left: holdOf(fr[i]) - t };
  t -= holdOf(fr[i]);
  if (ex.linear) return { i, a: i, segs: 1, span: moveOf(fr[i]), t, to: (i + 1) % n };
  // Poses without a pause are passed through, so a movement never stutters halfway.
  let a = i, b = (i + 1) % n, segs = 1, span = moveOf(fr[i]), g = 0;
  while (holdOf(fr[a]) === 0 && g++ < n) { a = (a + n - 1) % n; t += moveOf(fr[a]); span += moveOf(fr[a]); segs++; }
  while (holdOf(fr[b]) === 0 && g++ < n) { span += moveOf(fr[b]); b = (b + 1) % n; segs++; }
  return { i, a, segs, span, t, to: b };
}
function poseAt(ex, ms, alive = false) {
  return build(ex, locate(ex, ms), alive ? ms : null);
}
function build(ex, at, life) {
  const fr = ex.frames, n = fr.length, V = prep(ex);
  // Value of one channel, with a delay so that head and hands follow the body.
  const seg = (lag) => {
    if (at.still) return [at.i, 0];
    const k = Math.min(1, Math.max(0, (at.t / at.span) * (ex.linear ? 1 : 1.08) - (ex.linear ? 0 : lag)));
    let d = (ex.linear ? k : natural(k)) * at.span, i = at.a, c = 1;
    while (c < at.segs && d > moveOf(fr[i])) { d -= moveOf(fr[i]); i = (i + 1) % n; c++; }
    return [i, Math.min(1, d / moveOf(fr[i]))];
  };
  const get = (key, lag = 0) => {
    const [i, t] = seg(lag), b = V[i].v[key], j = (i + 1) % n;
    if (!t) return b;
    const soft = (x) => ex.linear || holdOf(fr[x]) === 0, isA = ANGLE.test(key) && !SWING.test(key);
    let c = V[j].v[key];
    if (isA) c = near(c, b);
    let a = soft(i) ? V[(i + n - 1) % n].v[key] : b, d = soft(j) ? V[(j + 1) % n].v[key] : c;
    if (isA) { a = near(a, b); d = near(d, c); }
    return spline(a, b, c, d, t);
  };
  const [ci, ct] = seg(0), base = fr[ct > 0.5 ? (ci + 1) % n : ci], A = V[ci].j.limbs, B = V[ct ? (ci + 1) % n : ci].j.limbs;
  const m = { ...base, hip: [get('hx'), get('hy')] };
  for (const k of NUM) m[k] = get(k, k === 'head' ? 0.07 : 0);
  if (life != null) {
    // Breathing and tiny balance shifts keep her from looking frozen.
    const br = Math.sin(life / 640);
    m.shrug += 0.7 * br; m.belly += 0.12 * br; m.head += 0.7 * Math.sin(life / 1100);
    if (!ex.floor && !ex.linear) m.hip = [m.hip[0] + 0.5 * Math.sin(life / 900), m.hip[1]];
  }
  for (const k of Object.keys(A)) {
    m[k + 'h'] = [get(k + 'hx'), get(k + 'hy'), get(k + 'A')];
    m[k + 'f'] = [get(k + 'fx'), get(k + 'fy'), get(k + 'F'), base[k + 'f'][3]];
    if (m.view !== 'front' && !ex.linear && ct) {
      // A foot that steps to a new place travels through the air, toes clear of the floor.
      const F = m[k + 'f'], far = Math.abs(V[ci].v[k + 'fx'] - V[(ci + 1) % n].v[k + 'fx']);
      if (far > 45) F[1] -= Math.min(16, far * 0.12) * Math.sin(Math.PI * ct);
      const low = F[1] + Math.max(...[-7, 21].map((x) => x * Math.sin(rad(F[2])) + 10 * Math.cos(rad(F[2]))));
      if (far > 45 && low > FLOOR) F[1] -= low - FLOOR;
    }
    m[k + 'eb'] = get(k + 'e'); m[k + 'kb'] = get(k + 'k');
    if (A[k].kFix && B[k].kFix) m[k + 'k'] = [get(k + 'kx'), get(k + 'ky')]; else delete m[k + 'k'];
  }
  let J = joints(m);
  if (m.view !== 'front') J = settle(m, Object.keys(A).filter((k) => !A[k].free && !B[k].free));
  for (const k of Object.keys(A)) {
    const o = J.limbs[k];
    if (A[k].free || (B[k].free && ct)) {
      o.el = add(o.sh, dirOf(get(k + 'U', 0.02)), LEN.upper);
      o.ha = add(o.el, dirOf(get(k + 'W', 0.045)), LEN.fore);
      o.handA = get(k + 'A', 0.08);
    }
    if (A[k].legFree && B[k].legFree) { o.kn = add(o.hp, dirOf(get(k + 'T')), LEN.thigh); o.an = add(o.kn, dirOf(get(k + 'S')), LEN.shin); }
    o.free = !!base[k + 'h'].r;
    if (m.view === 'front') o.flip = thumb(o.handA, k === 'r' ? 1 : -1);
  }
  return J;
}
const keyPose = (ex, i) => build(ex, { i, a: i, still: true, span: 0 }, null);
function frameAt(ex, ms) {
  let t = ms % cycle(ex), i = 0;
  for (const f of ex.frames) { t -= holdOf(f) + moveOf(f) / 2; if (t < 0) return i; t -= moveOf(f) / 2; i++; if (t < 0) return i % ex.frames.length; }
  return 0;
}

// ---------- props and setting ----------
const WOOD = '#A9683A', WOOD_D = '#7E4926', WOOD_L = '#C98A55';
const props = {
  chair: ([x, flip]) => `<g transform="translate(${x} 0)${flip ? ' scale(-1 1)' : ''}">
    <path d="M14 280V350M66 280V350" stroke="${WOOD_D}" stroke-width="7" stroke-linecap="round" transform="translate(0 -3)"/>
    <path d="M2 184L6 276V347" fill="none" stroke="${WOOD}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M74 282V347" stroke="${WOOD}" stroke-width="8" stroke-linecap="round"/><path d="M8 316H72" stroke="${WOOD_D}" stroke-width="5"/>
    <rect x="-1" y="273" width="82" height="11" rx="5" fill="${WOOD_L}"/><rect x="-5" y="180" width="13" height="30" rx="6" fill="${WOOD_L}"/></g>`,
  chairFront: ([x]) => `<g transform="translate(${x} 0)"><path d="M-40 188V347M40 188V347" stroke="${WOOD_D}" stroke-width="8" stroke-linecap="round"/><rect x="-46" y="180" width="92" height="22" rx="9" fill="${WOOD}"/><rect x="-42" y="222" width="84" height="12" rx="5" fill="${WOOD}"/><rect x="-48" y="272" width="96" height="13" rx="6" fill="${WOOD_L}"/><path d="M-42 286V347M42 286V347" stroke="${WOOD}" stroke-width="9" stroke-linecap="round"/></g>`,
  wall: ([x], bg) => `<rect x="${x}" y="-600" width="900" height="950" fill="${mixColor(bg, '#FFFFFF', 0.55)}"/><rect x="${x}" y="-600" width="5" height="950" fill="${mixColor(bg, '#3A2A3A', 0.22)}"/><rect x="${x + 5}" y="334" width="895" height="16" fill="${mixColor(bg, '#3A2A3A', 0.14)}"/>`,
  pillow: ([x]) => `<rect x="${x - 30}" y="331" width="72" height="16" rx="8" fill="#F7EBDD"/><rect x="${x - 30}" y="340" width="72" height="7" rx="3.5" fill="#E3CFB8"/>`,
  // A path that runs along the floor, for walking in a straight line.
  track: () => `<rect x="-600" y="349" width="1600" height="5" fill="#F4C95D"/>`,
  tufts: () => `<g fill="#3A8154" opacity=".6">${[30, 170, 330, 440].map((x, i) => `<path d="M${x} ${366 + (i % 2) * 14}q-3 -10 -8 -13q8 3 9 9q0 -10 4 -15q1 9 -1 16q4 -6 9 -7q-6 4 -8 10Z"/>`).join('')}</g>`,
  skirting: (_, bg) => `<rect x="-600" y="332" width="1600" height="18" fill="${mixColor(bg, '#3A2A3A', 0.14)}"/><rect x="-600" y="332" width="1600" height="2.5" fill="${mixColor(bg, '#3A2A3A', 0.24)}"/>`,
  mat: ([x, w]) => `<rect x="${x}" y="347" width="${w}" height="9" rx="4.5" fill="#C2556B"/><rect x="${x + 8}" y="347" width="${w - 16}" height="3" rx="1.5" fill="#E08A97"/>`,
  plant: ([x]) => `<g transform="translate(${x} 350)">${[-48, -24, 2, 27, 50].map((a, i) => `<g transform="translate(0 -34) rotate(${a})"><path d="M0 0C-15 -28 -12 -66 0 -${88 - Math.abs(a) * 0.4}C12 -66 15 -28 0 0Z" fill="${i % 2 ? '#4E9A63' : '#3A8154'}"/><path d="M0 0V-72" stroke="#A9D6A5" stroke-width="1.8"/></g>`).join('')}<path d="M-22 -36H22L16 0H-16Z" fill="#C8694A"/><rect x="-25" y="-41" width="50" height="11" rx="4" fill="#DE8462"/></g>`,
  window: ([x]) => `<g transform="translate(${x} 60)"><rect width="104" height="126" rx="52" fill="#FFFFFF" opacity=".55"/><path d="M52 4V126M4 66H100" stroke="#FFFFFF" stroke-width="5" opacity=".8"/></g>`,
  sunrise: (_, bg) => `<circle cx="150" cy="300" r="176" fill="${mixColor(bg, '#FFF1B8', 0.35)}"/><circle cx="150" cy="300" r="128" fill="${mixColor(bg, '#FFF1B8', 0.65)}"/><circle cx="150" cy="300" r="82" fill="#FFF0B0"/><path d="M-600 350V306C-300 282 -60 322 170 316S700 284 1000 306V350Z" fill="#7FB08A" opacity=".75"/>`,
  palms: () => `<g opacity=".55"><circle cx="318" cy="92" r="34" fill="#FFF3C9"/>${[[62, 214, 1], [352, 232, 0.8]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 170Q-10 80 4 0" fill="none" stroke="#8A6A4A" stroke-width="8"/>${[-160, -125, -90, -55, -20, 15, 165].map((a) => `<path d="M4 0Q30 -20 66 2Q32 0 4 0Z" transform="rotate(${a} 4 0)" fill="#3A8154"/>`).join('')}</g>`).join('')}</g>`,
};

// ---------- cues ----------
const jointAt = (j, k) => {
  if (k === 'hip' || k === 'neck') return j[k];
  if (k === 'head') return j.hc;
  if (k === 'chest') return onBody(j, 56, 18);
  const l = j.limbs[k[0]];
  return { h: l.ha, f: l.an, k: l.kn, e: l.el, s: l.sh }[k[1]];
};
const CUE = '#D9480F';
// An arrow along the real path of a hand, foot or hip, so it always matches the movement.
function arrowPath(ex, a) {
  if (a.d) return a.d;
  const out = [];
  let i = a.from, segs = 1;
  while ((i + 1) % ex.frames.length !== a.to && segs < 9) { i = (i + 1) % ex.frames.length; segs++; }
  const span = Array.from({ length: segs }, (_, q) => moveOf(ex.frames[(a.from + q) % ex.frames.length])).reduce((x, y) => x + y, 0);
  for (let q = 0; q <= 10; q++) {
    const at = segs === 1 && q === 0 ? { still: true, i: a.from } : { i: a.from, a: a.from, segs, span, t: (span * q) / 10, to: a.to };
    out.push(add(jointAt(build(ex, at, null), a.j), a.o || [0, 0]));
  }
  const [t0, t1] = a.cut || [0.08, 1];
  return out.slice(Math.round(t0 * 10), Math.round(t1 * 10) + 1);
}
function drawArrow(pts, alpha = 1, size = 1) {
  const n = pts.length, tip = pts[n - 1], from = pts[Math.max(0, n - 3)], u = unit(from, tip), nr = [-u[1], u[0]], w = 9.5 * size;
  const headP = [add(tip, u, 10 * size), add(add(tip, u, -5 * size), nr, w), add(add(tip, u, -5 * size), nr, -w)], tri = 'M' + headP.map((p) => p.map(n1).join(' ')).join('L') + 'Z', d = curveThrough(pts, false);
  return `<g opacity="${n1(alpha * 10) / 10}">${line(d, '#fff', 10.5 * size)}<path d="${tri}" fill="#fff" stroke="#fff" stroke-width="${5 * size}" stroke-linejoin="round"/>${line(d, CUE, 5.4 * size)}<path d="${tri}" fill="${CUE}" stroke="${CUE}" stroke-width="1.5" stroke-linejoin="round"/></g>`;
}
// Soft highlight over the part that works. [region, limb]
const REGION = {
  thigh: (l) => [l.hp, l.kn, 0.55, 6, 31, 12], ham: (l) => [l.hp, l.kn, 0.55, -7, 31, 11], calf: (l) => [l.kn, l.an, 0.34, -6, 23, 10], shin: (l) => [l.kn, l.an, 0.45, 5, 23, 8],
  arm: (l) => [l.sh, l.el, 0.62, 3, 19, 10], shoulder: (l) => [l.sh, l.el, 0.08, 0, 15, 14], hipside: (l) => [l.hp, l.kn, 0.05, 9, 23, 13],
};
const TRUNK = { belly: [24, 9, 21, 14], pelvis: [-1, 3, 13, 13], lowback: [21, -9, 21, 10], upback: [60, -10, 20, 10], chest: [57, 11, 16, 12], glute: [1, -13, 17, 14] };
function feelGlow(j, list, id, k) {
  return (list || []).map(([r, limb]) => {
    let p, a, rx, ry;
    if (TRUNK[r]) { const q = TRUNK[r]; p = onBody(j, q[0], q[1]); a = j.torso - 90; rx = q[2]; ry = q[3]; }
    else if (r === 'neck') { p = add(mixP(j.neck, j.hc, 0.35), j.face, (j.headDir > j.torso ? -1 : 1) * 9); a = j.torso - 90; rx = 17; ry = 9; }
    else { const [A, B, t, off, x, y] = REGION[r](j.limbs[limb]), u = unit(A, B), s = limb === 'l' ? -1 : 1; p = add(mixP(A, B, t), [u[1] * s, -u[0] * s], off); a = deg(Math.atan2(u[1], u[0])); rx = x; ry = y; }
    return `<ellipse cx="${n1(p[0])}" cy="${n1(p[1])}" rx="${rx}" ry="${ry}" transform="rotate(${n1(a)} ${n1(p[0])} ${n1(p[1])})" fill="url(#${id}g)" opacity="${n1((0.25 + 0.75 * Math.max(0, Math.min(1, k))) * 10) / 10}"/>`;
  }).join('');
}
// A dashed line along the back, to show "keep this straight".
function straight(j, off = -33) {
  const l = j.limbs.n, a = onBody(j, 0, off), b = add(j.hc, j.face, off + 1);
  const pts = Math.abs(j.torso) < 30 && l.an[0] < j.hip[0] - 20 ? [add(l.an, j.face, off + 12), b] : [a, b];
  const d = `M${pts.map((p) => p.map(n1).join(' ')).join('L')}`;
  return line(d, '#fff', 6.5) + line(d, '#14614F', 3, 'stroke-dasharray="7 7"');
}

// ---------- pictures ----------
const PERIOD = 480;
function setting(ex, bg) {
  const floor = mixColor(bg, '#3A2A3A', 0.12), list = ex.set || [], draw = (a) => a.map(([k, ...v]) => props[k](v, bg)).join('');
  const far = list.filter((s) => !['plant', 'tufts', 'track'].includes(s[0])), front = list.filter((s) => ['plant', 'tufts', 'track'].includes(s[0]));
  const many = (h) => (ex.scroll ? `<g class="roll">${[-1, 0, 1, 2].map((k) => `<g transform="translate(${k * PERIOD} 0)">${h}</g>`).join('')}</g>` : h);
  // The setting runs past the board so wide or tall frames have no empty edges.
  return `<rect x="-600" y="-600" width="1600" height="1600" fill="${bg}"/>` + many(draw(far)) + `<rect x="-600" y="350" width="1600" height="700" fill="${floor}"/>` + many(draw(front)) + draw(ex.props || []);
}
function shadow(ex, j) {
  const spots = [];
  if (ex.floor) { const xs = [j.neck[0], j.hip[0], ...Object.values(j.limbs).map((l) => l.an[0])], a = Math.min(...xs) - 20, b = Math.max(...xs) + 20; spots.push([(a + b) / 2, (b - a) / 2, 5, 0.12]); }
  for (const l of Object.values(j.limbs)) { const up = Math.max(0, 340 - l.an[1]); spots.push([l.an[0] + (j.view === 'front' ? 0 : 9), 25 - Math.min(9, up / 6), 5, 0.17 * Math.max(0.3, 1 - up / 90)]); }
  return spots.map(([x, rx, ry, o]) => `<ellipse cx="${n1(x)}" cy="353" rx="${n1(rx)}" ry="${ry}" fill="#2A1A2A" opacity="${Math.round(o * 100) / 100}"/>`).join('');
}
function person(ex, j, id, { blink = 0, feel = 0, arrows = '', guide = false, ghost } = {}) {
  const grad = `<radialGradient id="${id}g"><stop offset="0" stop-color="#FFD166" stop-opacity=".98"/><stop offset=".5" stop-color="#FF9F1C" stop-opacity=".72"/><stop offset="1" stop-color="#FF7A1A" stop-opacity="0"/></radialGradient>`;
  return `<defs>${grad}</defs>${shadow(ex, j)}${ghost ? `<g opacity=".2">${drawFigure(ghost, ex.look, id + 'o', ex.opt)}</g>` : ''}${drawFigure(j, ex.look, id, ex.opt, blink)}${feel ? feelGlow(j, ex.feel, id, feel) : ''}${guide ? straight(j) : ''}${arrows}`;
}

// The part of the board that holds the whole movement, so she fills the picture.
const cams = new WeakMap();
const BOX = { chair: ([x, f]) => (f ? [x - 82, x + 8, 180] : [x - 6, x + 82, 180]), chairFront: ([x]) => [x - 50, x + 50, 178], mat: ([x, w]) => [x, x + w, 330], wall: ([x]) => [x, x + 14, 300] };
function camera(ex) {
  if (cams.has(ex)) return cams.get(ex);
  let x0 = 999, x1 = -999, y0 = 999;
  const put = (p, r) => { x0 = Math.min(x0, p[0] - r); x1 = Math.max(x1, p[0] + r); y0 = Math.min(y0, p[1] - r); };
  for (const { j } of prep(ex)) {
    put(j.hc, 27); put(j.hip, 24); put(j.neck, 16);
    for (const l of Object.values(j.limbs)) { put(l.ha, 20); put(l.el, 9); put(l.kn, 12); put(l.an, 20); }
  }
  for (const [k, ...v] of [...(ex.props || []), ...(ex.set || [])]) if (BOX[k]) { const [a, b, y] = BOX[k](v); x0 = Math.min(x0, a); x1 = Math.max(x1, b); y0 = Math.min(y0, y); }
  for (const a of ex.arrows || []) for (const p of arrowPath(ex, a)) put(p, 15);
  const cam = [x0 - 10, y0 - 12, x1 - x0 + 20, 372 - y0 + 12];
  cams.set(ex, cam);
  return cam;
}
// Grow the box to the wanted shape, keeping the floor near the bottom.
function view(ex, ratio, z) {
  if (z) return `${n1(z[0] - z[2] / 2)} ${n1(z[1] - z[2] / ratio / 2)} ${n1(z[2])} ${n1(z[2] / ratio)}`;
  let [x, y, w, h] = camera(ex);
  if (w < 170) { x -= (170 - w) / 2; w = 170; }
  if (w / h > ratio) { const H = w / ratio; y -= (H - h) * 0.72; h = H; } else { const W = h * ratio; x -= (W - w) / 2; w = W; }
  return [x, y, w, h].map(n1).join(' ');
}

let uid = 0;
const svgTag = (box, label, body) => `<svg viewBox="${box}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${body}</svg>`;
function still(ex, bg, frame = ex.key ?? 1, { label = '', ratio = 1 } = {}) {
  const id = 'k' + ++uid;
  return svgTag(view(ex, ratio), label, setting(ex, bg) + person(ex, keyPose(ex, frame), id));
}
// The picture beside a written step: the pose, where it came from and which way to move.
function stepArt(ex, bg, n, ratio = 1) {
  const s = ex.pics?.[n];
  if (!s) return still(ex, bg, Math.min(n, ex.frames.length - 1), { ratio });
  const id = 'k' + ++uid, own = s.pose ? { ...ex, set: s.set ?? ex.set, props: s.props ?? ex.props, opt: s.opt ?? ex.opt } : ex, j = s.pose ? joints(s.pose) : keyPose(ex, s.f);
  const arrows = (s.a || []).map((a) => (typeof a === 'number' ? ex.arrows[a] : a)).map((a) => drawArrow(arrowPath(ex, a), 1, (a.size || 1) * (s.z ? Math.min(1, s.z[2] / 210) : 1))).join('');
  return svgTag(view(own, ratio, s.z), '', setting(own, bg) + person(own, j, id, { arrows, feel: s.feel ? 1 : 0, guide: s.guide, ghost: s.g != null ? keyPose(ex, s.g) : null }));
}

// clock: optional function giving the position in ms, so the picture can follow the
// session timer. onPhase(word, seconds) reports what she is doing now.
// wait() keeps her in the pose until the voice has finished; calm shows key poses only.
function animate(svg, ex, bg, { clock, speed = 1, onPhase, ratio = 1, wait, calm } = {}) {
  const id = 'k' + ++uid, arrows = (ex.arrows || []).map((a) => ({ ...a, pts: arrowPath(ex, a) }));
  let raf = 0, at = 0, last = 0, life = 0, said = '', fg, roll;
  const mount = () => { svg.setAttribute('viewBox', view(ex, ratio)); svg.innerHTML = setting(ex, bg) + '<g></g>'; fg = svg.lastElementChild; roll = svg.querySelectorAll('.roll'); };
  // The word for this moment, and the seconds left when a pose is held for a while.
  const words = (w) => {
    const f = ex.frames[w.i], held = w.still && holdOf(f) >= 1200;
    // During a short rest, name the movement that comes next.
    const next = () => { let n = (w.i + 1) % ex.frames.length; while (!ex.linear && holdOf(ex.frames[n]) === 0 && n !== w.i) n = (n + 1) % ex.frames.length; return ex.frames[n].go; };
    return [w.still ? f.at || (held ? 'hold' : next()) : ex.frames[w.to].go, w.still && holdOf(f) >= 2000 ? Math.ceil(w.left / 1000) : 0];
  };
  const phase = (w) => { const p = words(w), k = p.join('|'); if (onPhase && k !== said) { said = k; onPhase(...p); } };
  const paint = (alive) => {
    const w = locate(ex, at), j = build(ex, w, alive ? life : null), k = w.still ? 0 : w.t / w.span;
    // The arrow for the next movement appears before it starts and fades as it ends.
    const show = arrows.map((a) => {
      if (a.always) return drawArrow(a.pts, 1, a.size);
      const next = w.still && a.from === w.i ? Math.min(1, 1 - (w.left - 450) / 350) : !w.still && a.from === w.a && a.to === w.to ? Math.min(1, (1 - k) * 2.2) : 0;
      return next > 0.05 ? drawArrow(a.pts, next, a.size) : '';
    }).join('');
    const b = life % 3900;
    fg.innerHTML = person(ex, j, id, { blink: alive && b > 3700 ? 1 : 0, feel: ex.feel ? j.glow : 0, arrows: show, guide: ex.guide != null && (w.still ? w.i === ex.guide : false) });
    if (ex.scroll) roll.forEach((g) => g.setAttribute('transform', `translate(${n1(-((at * ex.scroll) % PERIOD))} 0)`));
    phase(w);
  };
  const tick = (now) => {
    if (!svg.isConnected) return;
    const gap = now - last;
    if (gap >= 30) {
      const step = Math.min(gap, 300) * speed, to = clock ? clock() : at + step;
      if (clock || !wait?.() || words(locate(ex, to)).join('|') === said) at = to;
      life += step; last = now;
      if (!calm) paint(true);
      else { const w = locate(ex, at), was = said; phase(w); if (said !== was) snap(w.still ? w.i : w.to); }
    }
    raf = requestAnimationFrame(tick);
  };
  const snap = (i) => { fg.innerHTML = person(ex, keyPose(ex, i), id); };
  mount(); paint(false);
  return {
    play() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } },
    pause() { cancelAnimationFrame(raf); raf = 0; },
    get playing() { return !!raf; },
    get at() { return at; },
    set at(v) { at = v; paint(false); },
    restart() { at = 0; said = ''; paint(!calm); },
    snap,
  };
}

// Opening picture: three women moving together.
function heroArt(M) {
  const one = (m, f, look, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${drawFigure(joints(M[m].frames[f]), look, 'h' + ++uid, M[m].opt)}</g>`;
  const sh = (x, y, r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="7" fill="#5A3A10" opacity=".18"/>`;
  return `<svg viewBox="0 0 400 340" aria-hidden="true"><rect width="400" height="340" fill="#FADB95"/><circle cx="200" cy="150" r="128" fill="#FDEBBE"/>
  <g opacity=".85">${props.palms().replace('<circle cx="318" cy="92" r="34" fill="#FFF3C9"/>', '')}</g><rect y="292" width="400" height="48" fill="#E9BE68"/>
  ${sh(60, 298, 38)}${sh(338, 298, 34)}${sh(196, 322, 56)}
  ${one('palm-stretch', 2, 'hijab', -84, 44, 0.72)}${one('tree', 1, 'short', 196, 44, 0.72)}${one('thiruvathira', 1, 'bun', 4, 6, 0.9)}</svg>`;
}

const WORDS = {
  'thiruvathira': { en: ['Thiruvathira step and clap', 'A cheerful dance step for your heart, rhythm and coordination.', ['Stand with your feet together and clap in front of you.', 'Step to the right and open your arms wide.', 'Bring your feet together and clap again.', 'Step to the left and repeat. Put on a song you love.'], 'Take small steps, or do only the claps.', 'Take wider steps and bend your knees a little.', 'Twisting the knees. Lift your foot before you change direction.'], ml: ['തിരുവാതിര ചുവട്', 'ഹൃദയത്തിനും താളത്തിനും ഏകോപനത്തിനും സന്തോഷം നിറഞ്ഞ ഒരു ചുവട്.', ['പാദങ്ങൾ ചേർത്തു നിന്ന് മുന്നിൽ കൈകൊട്ടുക.', 'വലത്തോട്ട് ചുവടു വച്ച് കൈകൾ വിടർത്തുക.', 'പാദങ്ങൾ ചേർത്ത് വീണ്ടും കൈകൊട്ടുക.', 'ഇടത്തോട്ടും ആവർത്തിക്കുക. ഇഷ്ടമുള്ള പാട്ട് വയ്ക്കാം.'], 'ചെറിയ ചുവടുകൾ വയ്ക്കുക. അല്ലെങ്കിൽ കൈകൊട്ടൽ മാത്രം ചെയ്യുക.', 'ചുവട് കുറച്ചുകൂടി വീതിയിൽ വച്ച് മുട്ട് അല്പം മടക്കുക.', 'മുട്ട് തിരിക്കരുത്. ദിശ മാറുന്നതിനു മുമ്പ് പാദം ഉയർത്തുക.'] },
  'tree': { en: ['Supported tree pose', 'Vrikshasana with support, for balance and a calm mind.', ['Stand beside a chair or wall and hold on.', 'Turn one knee out and rest that foot against your lower leg.', 'Bring your free hand to your chest and breathe slowly.', 'Lower the foot and rest.'], 'Keep your toes on the floor and rest only the heel on your ankle.', 'Lift your hand off the chair for a few seconds.', 'Pressing the foot against the knee. Keep it below the knee.'], ml: ['വൃക്ഷാസനം (താങ്ങോടെ)', 'ബാലൻസിനും മനസ്സിന്റെ ശാന്തതയ്ക്കും.', ['കസേരയുടെയോ ഭിത്തിയുടെയോ അരികിൽ പിടിച്ചു നിൽക്കുക.', 'ഒരു മുട്ട് പുറത്തേക്ക് തിരിച്ച് ആ പാദം മറ്റേ കാലിന്റെ താഴത്തെ ഭാഗത്ത് ചേർത്തു വയ്ക്കുക.', 'ഒഴിഞ്ഞ കൈ നെഞ്ചോട് ചേർത്ത് പതുക്കെ ശ്വസിക്കുക.', 'പാദം താഴ്ത്തി വിശ്രമിക്കുക.'], 'കാൽവിരൽ തറയിൽ വച്ച് ഉപ്പൂറ്റി മാത്രം കണങ്കാലിൽ ചേർക്കുക.', 'ഏതാനും സെക്കൻഡ് കസേരയിൽ നിന്ന് കൈ എടുക്കുക.', 'പാദം മുട്ടിൽ അമർത്തരുത്. മുട്ടിനു താഴെ മാത്രം വയ്ക്കുക.'] },
  'bottle-curl': { en: ['Water bottle curl', 'Stronger arms for shopping bags, buckets and grandchildren.', ['Hold a filled half-litre water bottle in each hand.', 'Keep your elbows close to your sides.', 'Bend your elbows and bring the bottles up.', 'Lower them slowly.'], 'Use half-filled bottles, or do it sitting down.', 'Use one-litre bottles.', 'Swinging the body. Only your forearms should move.'], ml: ['വെള്ളക്കുപ്പി ഉയർത്തൽ', 'സഞ്ചിയും ബക്കറ്റും പേരക്കുട്ടികളെയും എടുക്കാൻ കൈകൾക്ക് ബലം നൽകുന്നു.', ['വെള്ളം നിറച്ച അര ലിറ്റർ കുപ്പി ഓരോ കൈയിലും പിടിക്കുക.', 'കൈമുട്ടുകൾ ശരീരത്തോട് ചേർത്തു വയ്ക്കുക.', 'കൈമുട്ട് മടക്കി കുപ്പികൾ മുകളിലേക്ക് കൊണ്ടുവരുക.', 'പതുക്കെ താഴ്ത്തുക.'], 'പകുതി വെള്ളമുള്ള കുപ്പി ഉപയോഗിക്കുക. അല്ലെങ്കിൽ ഇരുന്ന് ചെയ്യുക.', 'ഒരു ലിറ്റർ കുപ്പികൾ ഉപയോഗിക്കുക.', 'ശരീരം ആട്ടരുത്. കൈമുട്ടിനു താഴെയുള്ള ഭാഗം മാത്രം ചലിക്കണം.'] },
  'wall-push-up': { en: ['Wall push-up', 'Stronger arms, chest and shoulders for lifting and carrying.', ['Stand at arm’s length from a wall with your palms flat on it.', 'Keep your body in one straight line from head to heels.', 'Bend your elbows and bring your chest towards the wall.', 'Breathe out and push back to the start.'], 'Stand closer to the wall.', 'Step your feet a little further back.', 'Letting the hips sag forward. Keep your tummy gently firm.'], ml: ['ഭിത്തിയിൽ പുഷ്-അപ്പ്', 'സാധനങ്ങൾ പൊക്കാനും ചുമക്കാനും കൈകൾക്കും തോളിനും ബലം നൽകുന്നു.', ['ഭിത്തിയിൽ നിന്ന് ഒരു കൈനീളം അകലെ നിന്ന് കൈപ്പത്തികൾ ഭിത്തിയിൽ പതിച്ചു വയ്ക്കുക.', 'തല മുതൽ ഉപ്പൂറ്റി വരെ ശരീരം ഒരു നേർരേഖയിൽ വയ്ക്കുക.', 'കൈമുട്ട് മടക്കി നെഞ്ച് ഭിത്തിയുടെ അടുത്തേക്ക് കൊണ്ടുവരുക.', 'ശ്വാസം പുറത്തേക്ക് വിട്ട് തിരികെ തള്ളുക.'], 'ഭിത്തിയോട് കുറച്ചുകൂടി അടുത്ത് നിൽക്കുക.', 'പാദങ്ങൾ അല്പംകൂടി പിന്നിലേക്ക് വയ്ക്കുക.', 'ഇടുപ്പ് മുന്നോട്ട് തൂങ്ങാൻ അനുവദിക്കരുത്. വയർ ചെറുതായി മുറുക്കി പിടിക്കുക.'] },
  'walk': { en: ['Brisk walk', 'The simplest exercise for your heart, sugar level and mood.', ['Wear comfortable shoes and stand tall.', 'Land on your heel and roll through to your toes.', 'Bend your elbows and let your arms swing.', 'Walk so that you can talk but not sing.'], 'Walk slowly indoors, near a wall.', 'Add one minute of faster walking now and then.', 'Walking in the midday heat. Choose early morning or evening.'], ml: ['വേഗത്തിലുള്ള നടത്തം', 'ഹൃദയത്തിനും ഷുഗർ നിയന്ത്രണത്തിനും മനസ്സിനും ഏറ്റവും ലളിതമായ വ്യായാമം.', ['സുഖകരമായ ഷൂസ് ധരിച്ച് നിവർന്നു നിൽക്കുക.', 'ആദ്യം ഉപ്പൂറ്റി, പിന്നെ വിരലുകൾ എന്ന ക്രമത്തിൽ പാദം വയ്ക്കുക.', 'കൈമുട്ട് മടക്കി കൈകൾ വീശുക.', 'സംസാരിക്കാൻ കഴിയുന്ന, എന്നാൽ പാടാൻ കഴിയാത്ത വേഗത്തിൽ നടക്കുക.'], 'വീടിനുള്ളിൽ ഭിത്തിയുടെ അരികിലൂടെ പതുക്കെ നടക്കുക.', 'ഇടയ്ക്ക് ഒരു മിനിറ്റ് വേഗം കൂട്ടുക.', 'നട്ടുച്ചയിലെ ചൂടിൽ നടക്കരുത്. അതിരാവിലെയോ വൈകുന്നേരമോ നടക്കുക.'] }};
return { animate, MOVES, WORDS };
})();
