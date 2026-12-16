const assert = require('node:assert/strict');
global.Motion = require('../Web/core.js');
const shape = require('../Web/response.js');
const take = require('../Web/take.js');
for (let fx=0; fx<8; ++fx)
    for (const a of [0,.5,1]) for (const b of [0,.5,1]) for (const c of [0,.5,1])
        for(let i=0; i<=224; ++i) {
            const y=shape(fx,i/224,a,b,c);
            assert.ok(Number.isFinite(y)&&y>=0&&y<=1);
        }
const frame=[[0,0,0,0,null,null,null],[50,1,1,1,null,null,null]];
const rows=['continuous','switch','toggle'].map(mode=>({mode}));
assert.deepEqual(take.read(frame,25,rows),[.5,0,0,null,null,null]);
assert.deepEqual(take.read(frame,50,rows),[1,1,1,null,null,null]);
console.log('PASS: eight response graphs, interpolated knobs and discrete switches.');
