// Writes the Shelfport mark: the chosen game box in the middle, bigger and facing you, with the
// band of its console cut across the top, and its neighbours turned away on each side, as the
// boxes stand in TV mode; a shelf under them. On the middle box's cover, cut out of it, the
// Shelfport critter: a game cartridge with eyes and little legs, drawn in pixels (our own, not any
// game's character). One flat gold; the cut-outs are see-through.
// Usage: node logo-gen.js <folder> (writes shelfport-icon.svg and shelfport-logo.svg).
const fs = require('fs');
const path = require('path');
const out = process.argv[2] || __dirname;
const GOLD = '#d9b45a';

const poly = (pts) => 'M' + pts.map(([x, y]) => `${x} ${y}`).join(' L') + ' Z';

// The box in the middle: band and body, with the cut between them.
const MID = { x: 168, w: 176, top: 100, bottom: 400, band: 44, cut: 14 };
const middle = poly([[MID.x, MID.top], [MID.x + MID.w, MID.top], [MID.x + MID.w, MID.top + MID.band], [MID.x, MID.top + MID.band]])
  + ' ' + poly([[MID.x, MID.top + MID.band + MID.cut], [MID.x + MID.w, MID.top + MID.band + MID.cut], [MID.x + MID.w, MID.bottom], [MID.x, MID.bottom]]);

// A neighbour turned away: its near edge taller than the far one.
const neighbour = (near, far) => poly([[far, 168], [near, 140], [near, 378], [far, 362]]);

// The critter, one character per pixel.
const CRITTER = [
  '.#######.',
  '#########',
  '##.###.##',
  '##.###.##',
  '#########',
  '##.....##',
  '#########',
  '.##...##.',
  '##.....##',
];
const PX = 16;

// The outline of the filled pixels as closed loops (outer edges and the holes inside), so the
// cut-out is one clean shape with no seams between pixels.
function outline(rows, ox, oy, s) {
  const on = (x, y) => y >= 0 && y < rows.length && x >= 0 && x < rows[0].length && rows[y][x] === '#';
  const edges = new Map(); // start "x,y" -> list of end [x,y], walked clockwise around filled cells
  const add = (a, b) => { const k = a.join(','); if (!edges.has(k)) edges.set(k, []); edges.get(k).push(b); };
  rows.forEach((row, y) => [...row].forEach((_, x) => {
    if (!on(x, y)) return;
    if (!on(x, y - 1)) add([x, y], [x + 1, y]);
    if (!on(x + 1, y)) add([x + 1, y], [x + 1, y + 1]);
    if (!on(x, y + 1)) add([x + 1, y + 1], [x, y + 1]);
    if (!on(x - 1, y)) add([x, y + 1], [x, y]);
  }));
  const loops = [];
  while (edges.size) {
    const [startKey, ends] = edges.entries().next().value;
    let cur = startKey.split(',').map(Number);
    const loop = [cur];
    let next = ends.shift();
    if (!ends.length) edges.delete(startKey);
    while (next.join(',') !== startKey) {
      loop.push(next);
      const k = next.join(',');
      const list = edges.get(k);
      const n = list.shift();
      if (!list.length) edges.delete(k);
      cur = next;
      next = n;
    }
    // drop the points in the middle of straight runs
    const pts = loop.filter((p, i) => {
      const a = loop[(i - 1 + loop.length) % loop.length], b = loop[(i + 1) % loop.length];
      return !((a[0] === p[0] && p[0] === b[0]) || (a[1] === p[1] && p[1] === b[1]));
    });
    loops.push(poly(pts.map(([x, y]) => [ox + x * s, oy + y * s])));
  }
  return loops.join(' ');
}

const cx = MID.x + MID.w / 2;
const cy = (MID.top + MID.band + MID.cut + MID.bottom) / 2;
const critter = outline(CRITTER, cx - (CRITTER[0].length * PX) / 2, cy - (CRITTER.length * PX) / 2, PX);

const marks = [
  `<path d="${neighbour(148, 64)}"/>`,
  `<path fill-rule="evenodd" d="${middle} ${critter}"/>`,
  `<path d="${neighbour(364, 448)}"/>`,
  `<rect x="44" y="420" width="424" height="26" rx="6"/>`,
].join('\n    ');

const svg = (viewBox, note) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="Shelfport">
  <!-- Shelfport: the chosen game box in the middle, its neighbours turned away on each side, on a
       shelf, as in the program's TV mode; on the cover, the Shelfport critter (a cartridge with
       eyes and legs) cut out in pixels. ${note} Made by docs/logo/logo-gen.js. -->
  <g fill="${GOLD}">
    ${marks}
  </g>
</svg>
`;

fs.writeFileSync(path.join(out, 'shelfport-icon.svg'), svg('0 0 512 512', 'Framed for the app icon.'));
fs.writeFileSync(path.join(out, 'shelfport-logo.svg'), svg('36 92 440 362', 'Cropped for use next to the name.'));
console.log('ok');
