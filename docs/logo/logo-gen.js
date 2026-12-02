// Writes the Shelfport mark: a game case seen a little from the side (front and spine) next to
// another case, both standing on a shelf, as in the program's library. One flat gold. Each case
// has the band of its console cut across the top.
// Usage: node logo-gen.js <folder> (writes shelfport-icon.svg and shelfport-logo.svg).
const fs = require('fs');
const path = require('path');
const out = process.argv[2] || __dirname;
const GOLD = '#d9b45a';

const FLOOR = 396;   // where the boxes stand
const BAND = 40;     // from the top of a box to the cut
const CUT = 14;      // the cut itself

const poly = (pts) => 'M' + pts.map(([x, y]) => `${x} ${y}`).join(' L') + ' Z';

// The box in front: band and body.
function front(x, w, top) {
  return poly([[x, top], [x + w, top], [x + w, top + BAND], [x, top + BAND]]) + ' '
    + poly([[x, top + BAND + CUT], [x + w, top + BAND + CUT], [x + w, FLOOR], [x, FLOOR]]);
}

// The box's spine, seen beside its front: same band, drawn back by (dx, dy).
function spine(x, top, dx, dy) {
  const at = (d) => [[x, top + d], [x + dx, top + d + dy]];
  const [a1, b1] = at(0), [a2, b2] = at(BAND), [a3, b3] = at(BAND + CUT);
  return poly([a1, b1, b2, a2]) + ' ' + poly([a3, b3, [x + dx, FLOOR + dy], [x, FLOOR]]);
}

const marks = [
  `<path d="${front(94, 104, 176)}"/>`,
  `<path d="${front(210, 172, 112)}"/>`,
  `<path d="${spine(394, 112, 22, -14)}"/>`,
  `<rect x="44" y="${FLOOR + 16}" width="424" height="30" rx="7"/>`,
].join('\n    ');

const svg = (viewBox, note) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="Shelfport">
  <!-- Shelfport: two game cases on a shelf, the front one turned a little to show its spine, as in
       the program's library. ${note} Made by docs/logo/logo-gen.js. -->
  <g fill="${GOLD}">
    ${marks}
  </g>
</svg>
`;

fs.writeFileSync(path.join(out, 'shelfport-icon.svg'), svg('0 0 512 512', 'Framed for the app icon.'));
fs.writeFileSync(path.join(out, 'shelfport-logo.svg'), svg('36 112 440 344', 'Cropped for use next to the name.'));
console.log('ok');
