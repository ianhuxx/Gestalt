'use strict';
const assert = require('node:assert/strict');
const ProofPlayer = require('../Web/proof.js');

// A deterministic clock makes queue limits and playback after a long frame testable.
let now = 0, tick, live = 0, maxLive = 0;
const displayed = [];
Object.defineProperty(global, 'performance', {value: {now: () => now}});
global.requestAnimationFrame = callback => { tick = callback; return 1; };
global.cancelAnimationFrame = () => { tick = null; };
global.EncodedVideoChunk = class { constructor(data) { this.timestamp = data.timestamp; } };
global.VideoDecoder = class {
    constructor({output}) { this.output = output; }
    configure() { this.state = 'configured'; }
    decode({timestamp}) {
        maxLive = Math.max(maxLive, ++live);
        this.output({timestamp, close() { assert.ok(!this.closed); this.closed = true; --live; }});
    }
    close() { this.state = 'closed'; }
    flush() { return Promise.resolve(); }
};
const canvas = {getContext: () => ({drawImage(frame) { displayed.push(frame.timestamp); }})};
const step = () => { now += 1000/60; tick(now); };

async function exercise(fps, count) {
    displayed.length = maxLive = 0;
    const frames = Array.from({length: count}, (_, i) => ({
        key: !i, timestamp: Math.round(i * 1e6 / fps), bytes: new Uint8Array(1)
    }));
    let elapsed;
    const player = new ProofPlayer({width:1920,height:1080,fps,frames}, canvas,
        (n,done,ms) => { if (done) elapsed = ms; }, e => { throw e; });
    for (let pass = 0; pass < 2; ++pass) {
        displayed.length = 0;
        player.reset();
        await Promise.resolve();
        step();
        if (count > 10) {
            player.pause();
            assert.equal(tick, null);
            now += 8000;
            player.resume();
            step();
            now += 110;
        }
        for (let i = 0; player.running && i < count * 3; ++i) {
            step();
            await Promise.resolve();
        }
        assert.deepEqual(displayed, frames.map(p => p.timestamp));
        assert.equal(live, 0);
        assert.ok(maxLive <= (fps === 60 ? 12 : 8));
        assert.ok(elapsed < count * 1000 / fps + 200);
    }
    player.reset();
    player.close();
    assert.equal(live, 0);
    assert.equal(tick, null);
}
(async () => {
    for (const fps of [30,60]) for (const n of [1,4,199]) await exercise(fps,n);
    console.log('PASS preview order, bounded queues, pause, late refresh, replay and teardown');
})().catch(error => {console.error(error); process.exitCode = 1;});
