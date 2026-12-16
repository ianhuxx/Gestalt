// A synthetic eight-bar routing check. No camera data or recorded audio.
const M = global.Motion = require('../Web/core.js'), T = require('../Web/take.js');
const fs = require('node:fs'), path = require('node:path');
const folder = path.join(__dirname, '..', 'Examples');
fs.mkdirSync(folder, { recursive: true });
const frames = [], rows = M.scene(0), tau = 2 * Math.PI;
for (let i = 0; i <= 400; i++) {
    let t = i / 400;
    const f = Array(M.sources.length).fill(null);
    f[0] = .17 + .7 * (.5 - .5 * Math.cos(tau * t));
    f[3] = .5 - .5 * Math.cos(4 * tau * t);
    f[6] = .5 + .44 * Math.sin(2 * tau * t);
    f[2] = .15 + .85 * (.5 + .5 * Math.cos(2 * tau * t));
    f[9] = Math.max(0, Math.sin(8 * tau * t)) ** 3;
    f[10] = 1 - f[9];
    frames.push([i * 40, ...M.map(rows, f).values.map(x => Number(x.toFixed(4)))]);
}
fs.writeFileSync(path.join(folder, 'Orbit.gestalt.json'), JSON.stringify({ version: 3, rows, channel: 0, frames }));
fs.writeFileSync(path.join(folder, 'Orbit.mid'), M.midi(T.events(frames, rows, 0), 16000));
