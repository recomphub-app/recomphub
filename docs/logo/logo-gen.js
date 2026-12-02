// Writes the Shelfport mark: the chosen game box in the middle, bigger and facing you, with the
// band of its console cut across the top, and its neighbours turned away on each side, as the
// boxes stand in TV mode; a shelf under them. One flat gold.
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

const marks = [
  `<path d="${neighbour(148, 64)}"/>`,
  `<path d="${middle}"/>`,
  `<path d="${neighbour(364, 448)}"/>`,
  `<rect x="44" y="420" width="424" height="26" rx="6"/>`,
].join('\n    ');

const svg = (viewBox, note) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="Shelfport">
  <!-- Shelfport: the chosen game box in the middle, its neighbours turned away on each side, on a
       shelf, as in the program's TV mode. ${note} Made by docs/logo/logo-gen.js. -->
  <g fill="${GOLD}">
    ${marks}
  </g>
</svg>
`;

fs.writeFileSync(path.join(out, 'shelfport-icon.svg'), svg('0 0 512 512', 'Framed for the app icon.'));
fs.writeFileSync(path.join(out, 'shelfport-logo.svg'), svg('36 92 440 362', 'Cropped for use next to the name.'));
console.log('ok');
