'use strict';
const assert = require('node:assert/strict');
const Motion = global.Motion = require('../Web/core.js');
const Settings = require('../Web/settings.js');
const Poses = require('../Web/poses.js');
const Take = require('../Web/take.js');
for (const i of Motion.presets.keys()) {
    const original = Settings.factory(i);
    const saved = JSON.parse(JSON.stringify(original));
    assert.deepEqual(Settings.read(saved), original);
}
const rows = Motion.scene(0);
rows[3].solo = rows[4].solo = true;
assert.deepEqual(rows.map((_, i) => Motion.active(rows, i)), [false, false, false, true, true, false]);
for (const bad of [{ cc: 200 }, { d: 25 }, { cc: 21 }, { mode: 'pulse' }, { caption: 1 }, { label: 'a'.repeat(33) }, { minimum: .8, maximum: .6 }]) {
    assert.throws(() => Settings.cleanRows([{ ...rows[0], ...bad }, ...rows.slice(1)]));
}
const piano = Motion.scene(10);
const midi = Array(120).fill(null);
midi[20] = .41;
assert.equal(Motion.map(piano, [], midi).params[0], .41);
assert.deepEqual(Take.events([[0, .4, null, null, null, null, null]], piano, 0), []);
const frame = (x, t) => {
    const hands = [{ p: Array.from({ length: 21 }, (_, i) => ({ x: x + i / 90, y: .45, z: 0 })), aspect: 1.5 }, null];
    return Poses.pack(t, hands, Motion.features(hands));
};
const track = [frame(.1, 0), frame(.3, 100)];
assert.ok(Poses.valid(track));
assert.equal(Poses.sample(track, 50).hands[0].p[0].x, .2);
assert.equal(Poses.sample(track, 50).hands[1], null);
assert.equal(Poses.valid([...track, track[0]]), false);
track[1].h[0][4] = Infinity;
assert.equal(Poses.valid(track), false);
const events = Array.from({ length: 180000 }, (_, i) => [i * 10, 176, 20, i % 128]);
const bytes = Motion.midi(events, 1800000);
assert.equal(new DataView(bytes.buffer).getUint32(18), bytes.length - 22);
console.log('PASS: presets, solo, validation, MIDI filtering, pose interpolation and long MIDI export.');
