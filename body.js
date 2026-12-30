// The body map: front and back, drawn from points measured from the middle line and mirrored. Drawing only; tiers() in core.js does the maths.
// Muscles are painted in order, each over the last, and cut to the body's outline, so neighbours always share an edge.
const OUT = '0,60 12,61 13,69 20,76 34,81 48,84 59,92 65,106 66,120 64,133 66,147 68,162 69,176 74,190 76,206 75,226 72,244 75,256 77,270 76,284 72,296 67,298 64,290 63,276 60,279 57,275 57,264 60,253 62,243 58,224 54,205 53,188 52,174 49,158 45,140 42,125 42,134 40,150 36,166 33,179 33,189 37,204 42,220 45,240 46,262 43,286 38,308 33,325 33,338 37,353 38,369 35,389 29,409 26,422 28,432 35,441 33,447 20,449 11,446 12,434 14,424 13,412 10,396 7,376 8,356 11,341 11,328 9,308 6,284 3,258 1.500,236 0,234';
const HEAD = '0,9 9,11 15,18 17,29 19.500,31 19.500,37 17,42 15.500,48 11.500,55 6,60.500 0,62';
const FRONT = [
  ['forearms', '49,172 58,164 72,172 82,192 80,216 74,243 61,243 55,214 51,192'],
  ['triceps', '60,128 70,134 74,160 72,176 63,172 61,150'],
  ['biceps', '43,122 52,117 61,128 65,146 64,164 58,174 51,170 46,150'],
  ['side delts', '44,80 58,82 72,98 70,122 62,136 57,126 55,106 50,92'],
  ['lats', '40,120 50,124 46,150 38,170 36,152 37,136'],
  ['obliques', '14,130 28,130 41,122 41,136 39,152 36,166 34,186 46,208 34,213 23,213 17,206 15,170'],
  ['abs', '0,130 13,131 17,142 18,168 16,196 11,214 3,231 0,233'],
  ['front delts', '30,80 46,80 52,91 56,107 58,127 52,123 45,114 40,98'],
  ['traps', '10,62 14,71 30,78 42,82 32,86 16,85 7,82'],
  ['neck', '3,62 14,60 13,68 11,76 4,85 1,84 1,72'],
  ['chest', '0,89 12,86 28,86 39,91 46,104 46,115 39,126 27,132 13,132 4,128 0,122'],
  ['adductors', '0,236 6,226 15,236 20,254 18,280 10,302 4,300 0,270'],
  ['quads', '33,212 48,214 56,250 50,292 36,320 29,316 33,290 37,260 36,236', '20,215 33,212 36,236 37,260 33,290 29,316 24,308 20,286 18,256 16,232', '18,256 20,286 24,308 26,319 20,326 12,324 6,312 9,296 14,278'],
  ['calves', '25,342 36,342 46,366 38,394 28,416 25,394 23,366', '13,342 6,350 2,376 8,398 14,404 16,380 15,358']
];
const BACK = [
  ['forearms', '49,172 58,164 72,172 82,192 80,216 74,243 61,243 55,214 51,192'],
  ['triceps', '43,120 54,112 66,128 74,150 73,170 64,173 54,170 47,146'],
  ['side delts', '54,82 68,90 74,110 66,134 59,122 57,102'],
  ['lats', '36,116 50,118 48,142 40,164 34,182 24,188 14,184 6,162 4,142 18,126'],
  ['obliques', '24,184 33,176 42,190 46,208 34,208 22,204'],
  ['mid back', '10,106 24,90 36,92 46,105 47,118 40,126 28,125 12,134'],
  ['rear delts', '30,86 46,79 57,84 60,102 61,125 53,117 45,107 36,97'],
  ['lower back', '0,150 7,146 13,168 23,185 24,200 12,206 4,214 0,216'],
  ['traps', '0,56 14,58 16,73 32,79 44,82 33,90 22,103 14,122 7,146 0,156'],
  ['neck', '0,48 14,48 14,62 8,68 0,72'],
  ['hamstrings', '0,244 14,246 24,246 24,268 23,290 20,312 14,332 8,328 6,300 0,270', '24,246 36,246 50,240 52,270 44,304 36,328 30,336 26,318 23,290 24,268'],
  ['glutes', '0,214 11,205 25,201 40,206 50,224 47,244 34,254 16,255 4,249 0,240'],
  ['calves', '9,340 16,332 22,344 22,366 22,392 17,408 11,398 4,376 4,352', '22,344 28,334 38,340 46,366 38,392 28,412 22,392 22,366']
];
// Seams inside a muscle, and the knees, hands and collarbones between them.
const SEAMS = {
  Front: ['0,149 9,147 18,150', '0,166 9,164 18,166', '0,183 9,182 18,184', '41,131 32,135 25,143 17,143', '40,144 31,148 25,156 18,157', '37,158 30,162 25,170 18,171', '58,168 64,190 68,216 68,242', '16,335 22,330 29,335', '17,346 22,349 28,346', '66,276 68,294', '70,274 72,294'],
  Back: ['53,126 57,144 61,158 59,172', '58,168 64,190 68,216 68,242', '66,276 68,294', '70,274 72,294']
};
const pts = s => s.split(' ').map(p => p.split(',').map(Number));
// A rounded line through the points, closed unless open; m = -1 mirrors it. Points on the middle line stay sharp.
function curve(P, m = 1, open = false) {
  const n = P.length, f = (x, y) => `${(100 + m * x).toFixed(1)} ${y.toFixed(1)}`, at = i => open ? P[clamp(i, 0, n - 1)] : P[(i + n) % n], t = .17, k = p => p[0] === 0 && !open ? 0 : t; let d = 'M' + f(...P[0]);
  for (let i = 0; i < (open ? n - 1 : n); i++) { const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; d += `C${f(b[0] + (c[0] - a[0]) * k(b), b[1] + (c[1] - a[1]) * k(b))} ${f(c[0] - (e[0] - b[0]) * k(c), c[1] - (e[1] - b[1]) * k(c))} ${f(...c)}`; }
  return d + (open ? '' : 'Z');
}
const both = (s, open) => { const P = pts(s); return curve(P, 1, open) + curve(P, -1, open); };
const mirrored = s => { const P = pts(s); return curve([...P, ...P.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x || 1e-9, y])); };
const SKIN = mirrored(OUT), SKULL = mirrored(HEAD);
const SIDES = [['Front', FRONT], ['Back', BACK]].map(([n, L]) => [n, L.map(([m, ...s]) => [m, s.map(x => both(x)).join('')]), SEAMS[n].map(x => both(x, true)).join('')]);
// tier: muscle -> 0 to 5. from: earlier tiers, kept on the element so motion.js can light up what rose.
function bodyMap(tier, from) {
  const said = MUSCLES.filter(m => tier[m]).map(m => `${m} ${tier[m]}`).join(', '), slope = 'x1="0" y1="1" x2="1" y2="0"', st = (o, c, a) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`;
  return `<div class="bm" ${from ? '' : 'data-a="bodyTap"'} role="img" aria-label="Muscle tiers, front and back. ${said || 'None yet'}">${SIDES.map(([n, L, seams]) => `<svg viewBox="18 2 164 450" aria-hidden="true"><defs><linearGradient id="bs${n}" ${slope}>${st(.3, '#29292c', 1) + st(1, '#48484d', 1)}</linearGradient><linearGradient id="be${n}" ${slope}>${st(0, '#fff', .16) + st(.5, '#fff', .2) + st(1, '#fff', .6)}</linearGradient><linearGradient id="bl${n}" ${slope}>${st(.1, '#000', .2) + st(.45, '#fff', 0) + st(1, '#fff', .12)}</linearGradient><clipPath id="bc${n}"><path d="${SKIN}"/></clipPath></defs>
  <path d="${SKIN}" fill="url(#bs${n})"/><g clip-path="url(#bc${n})">${L.map(([m, d]) => `<path class="mz t${tier[m] || 0}" data-m="${m}"${from ? ` data-f="${from[m] || 0}"` : ''} d="${d}"/>`).join('')}<path class="seam" d="${seams}"/><path class="lit" fill="url(#bl${n})" d="${SKIN}"/></g><path d="${SKIN}" fill="none" stroke="url(#be${n})"/><path d="${SKULL}" fill="url(#bs${n})" stroke="url(#be${n})"/></svg>`).join('')}</div>`;
}
// The muscle under a tap, or the closest one: some are only a few pixels wide. The last one painted is the one on top.
function nearest(svg, x, y, reach = 22) {
  let hit = null, least = reach;
  svg.querySelectorAll('.mz').forEach(p => { const k = p.getScreenCTM(), q = new DOMPoint(x, y).matrixTransform(k.inverse()); if (p.isPointInFill(q)) { least = -1; hit = p.dataset.m; } if (least < 0) return; for (let i = 0, L = p.getTotalLength(); i < L; i += 5) { const a = p.getPointAtLength(i), d = Math.hypot(a.x - q.x, a.y - q.y) * k.a; if (d < least) { least = d; hit = p.dataset.m; } } });
  return hit;
}
