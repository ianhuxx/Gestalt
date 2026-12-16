'use strict';
const assert = require('node:assert/strict'), Motion = global.Motion = require('../Web/core.js'), Take = require('../Web/take.js');
function fixture(x, fold = false, rot = 0) {
    const aspect = 1.6, xyz = [{ x: 0, y: 0, z: 0 }];
    for (let f = 0; f < 5; f++) {
        for (let n = 0; n < 4; n++) {
            const a = .28 * (f - 2), y = fold ? [-1, -1.2, -1, -.62][n] : -1 - n * .32;
            xyz.push({ x: a, y, z: fold ? [0, .12, .42, .37][n] : 0 });
        }
    }
    const p = xyz.map(v => ({ x: x + .11 * (v.x * Math.cos(rot) - v.y * Math.sin(rot)) / aspect, y: .62 + .11 * (v.x * Math.sin(rot) + v.y * Math.cos(rot)), z: 0 }));
    return { p, xyz, aspect, score: .98, side: x < .5 ? 0 : 1 };
}
const left = fixture(.25), right = fixture(.75, true, Math.PI / 4);
let { f } = Motion.features([left, right]);
assert.equal(f.length, 19);
assert.ok(f[1] > .95 && f[2] < .1);
assert.ok(f[3] < .05 && f[4] > .9);
assert.ok(f[0] > .54 && f[0] < .76);
assert.ok(Math.abs(f[5] - .5) < .001);
assert.ok(Math.abs(f[6] - .75) < .001);
const pinch = fixture(.1);
pinch.xyz[4] = pinch.xyz[8];
assert.equal(Motion.measure(pinch).pinch, 1);
const yaw = fixture(.2);
yaw.xyz[5].z = .3;
yaw.xyz[17].z = -.3;
assert.ok(Motion.features([yaw, null]).f[7] > .7);
const cal = Motion.features([left, right], { roll: [0, 45], near: .08, far: .48 });
assert.ok(Math.abs(cal.f[6] - .5) < .001);
assert.equal(cal.f[0], 1);
assert.equal(Motion.features([left, null]).f[0], null);
assert.equal(Motion.features([null, null]).f.filter(x => x != null).length, 0);
const mem = [];
assert.deepEqual(Motion.assign([right, left], mem, 1), [left, right]);
assert.deepEqual(Motion.assign([left], mem, 11), [left, null]);
const bank = [];
assert.equal(Motion.smooth(bank, [0], 0, 100)[0], 0);
assert.ok(Math.abs(Motion.smooth(bank, [1], 100, 100)[0] - .63212) < .001);
assert.equal(Motion.smooth(bank, [null], 130, 100)[0], null);
assert.equal(Motion.smooth(bank, [1], 500, 100)[0], 1);
const rows = Motion.scene(0);
const { values, params } = Motion.map(rows, f);
assert.equal(params[0], f[0] * .85);
const reversed = Motion.scene(0);
reversed[0].lo = 1;
reversed[0].hi = 0;
assert.equal(Motion.map(reversed, f).params[0], 1 - f[0]);
const frames = [[0, ...values], [500, ...values], [1000, ...values]];
assert.ok(Take.valid(frames));
assert.ok(!Take.valid([[0, 2], [1, 2]]));
let events = Take.events(frames, rows, 15);
assert.equal(events.length, 6);
assert.deepEqual(events[0].slice(0, 3), [0, 191, 20]);
Take.draw(frames, 0, 1000, 1, 0, 0);
assert.equal(Take.read(frames, 250)[0], .25);
assert.equal(Take.read(frames, 825)[0], .825);
events = Take.events(frames, rows, 0);
assert.equal(events.length, 8);
const midi = Buffer.from(Motion.midi(events, 1000));
assert.equal(midi.readUInt32BE(18), midi.length - 22);
assert.equal(midi.readUInt16BE(12), 480);
assert.equal(midi.slice(-3).toString('hex'), 'ff2f00');
let t = 0, n = 0;
for (let i = 22; i < midi.length;) {
    let d = 0, b;
    do {
        b = midi[i++];
        d = d * 128 + (b & 127);
    } while (b & 128);
    t += d;
    if (midi[i] === 255) {
        i += 3 + midi[i + 2];
        continue;
    }
    assert.equal(midi[i], 176);
    assert.ok(midi[i + 2] < 128);
    i += 3;
    n++;
}
assert.equal(t, 960);
assert.equal(n, 8);
for (let k = 0; k < Motion.presets.length; k++) {
    const routes = Motion.scene(k);
    for (let i = 0; i < 500; i++) {
        const res = Motion.map(routes, Array.from({ length: 17 }, () => Math.random()));
        assert.ok(res.values.every(v => v === null || Number.isFinite(v) && v >= 0 && v <= 1));
    }
}
console.log('PASS: geometry, fist, roll, turn, pinch, calibration, hand loss, smoothing, MIDI deduplication, curve editing, playback and SMF decoding.');
