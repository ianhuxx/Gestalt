'use strict';
const Motion = (() => {
    const clip = (v, l = 0, h = 1) => Math.max(l, Math.min(h, v)), lerp = (a, b, t) => a + (b - a) * t;
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
    const angle = (a, b, c) => {
        const m = dist(a, b), n = dist(c, b);
        return Math.acos(clip((m * m + n * n - dist(a, c) ** 2) / (2 * m * n + 1e-12), -1, 1)) / Math.PI;
    };
    const sources = ['Span', 'Left open', 'Right open', 'Left fist', 'Right fist', 'Left twist', 'Right twist', 'Left turn', 'Right turn', 'Left pinch', 'Right pinch', 'Left lift', 'Right lift', 'Left X', 'Right X', 'Left reach', 'Right reach', 'Off', 'MIDI input'];
    const modules=['Reverb','Tremolo','Phaser','Filter','Drive','Delay','Chorus','Stutter'];
    const order=[4,3,2,6,1,7,5,0];
    const indices=[[0,4,8],[1,5,9],[2,6,10],[3,7,11],[12,13,14],[15,16,17],[18,19,20],[21,22,23]];
    const labels=['Mix','Depth','Mix','Cutoff','Decay','Rate','Rate','Peak / Q','Tone','Shape','Feedback','High-pass','Mix','Gain','Tone','Mix','Time','Feedback','Mix','Depth','Rate','Mix','Length','Gate'];
    const initial=[.22,.26,.28,1,.48,.30,.12,.21,.62,.18,.16,0,0,.36,.75,0,.52,.41,0,.46,.2,0,.56,.85];
    const moduleFor=d=>indices.findIndex(bank=>bank.includes(d));
    const targets=labels.map((l,i)=>modules[moduleFor(i)]+' · '+l).concat('External · MIDI CC');
    const external=labels.length;
    function format(i,v){
        if(!Number.isFinite(v))return '—';
        if(i===3){const hz=80*250**v;return hz>=1000?(hz/1000).toFixed(2)+' kHz':Math.round(hz)+' Hz'}
        if(i===4)return (.5+4.5*v).toFixed(2)+' s';
        if(i===5)return (.5+11.5*v).toFixed(2)+' Hz';
        if(i===6)return (.05+3.95*v).toFixed(2)+' Hz';
        if(i===7)return (0.55*14**v).toFixed(2)+' Q';
        if(i===13)return '+'+(v*24).toFixed(1)+' dB';
        if(i===16)return Math.round(35*28**v)+' ms';
        if(i===19)return (1+v*10).toFixed(1)+' ms';
        if(i===20)return (.08+2.92*v).toFixed(2)+' Hz';
        if(i===22)return Math.round(30*20**v)+' ms';
        if(i===external)return 'CC '+Math.round(127*v);
        return Math.round(v*(i===10?76:i===17?88:i===23?90:100)+(i===23?10:0))+'%';
    }
    function normalOpen(open,range){
        const low=range?.[0]??.055,high=range?.[1]??.82;
        // Leave a small plateau at both endpoints to avoid tremor at 0 and 100.
        return clip(((open-low)/Math.max(.1,high-low)-.025)/.95)
    }
    function sampleEndpoint(values){
        const a=values.filter(Number.isFinite).sort((a,b)=>a-b);
        if(a.length<5||a[Math.floor(.85*a.length)]-a[Math.floor(.15*a.length)]>.115)return null;
        return a[Math.floor(a.length/2)]
    }
    // xy are mirrored screen fractions. Fold is measured on articulated bones in 3D.
    function measure(h) {
        const p = h.xyz || h.p, w = h.p, wrist = w[0], kn = w[9];
        const palm = Math.max(1e-5, dist(p[0], p[9]));
        let open = 0;
        for (const i of [5, 9, 13, 17]) {
            const bend = 0.65 * angle(p[i], p[i + 1], p[i + 2]) + 0.35 * angle(p[i + 1], p[i + 2], p[i + 3]);
            const extension = dist(p[i + 3], p[0]) / palm;
            open += clip(0.62 * (bend - .47) / .43 + .38 * (extension - .95) / .85) / 4;
        }
        const a = w[5], b = w[17];
        const roll = Math.atan2((kn.x - wrist.x) * h.aspect, wrist.y - kn.y) * 180 / Math.PI;
        // Estimate palm yaw from index-to-little-knuckle depth. Relative, not a gyroscope.
        const turn = Math.asin(clip(((p[5].z || 0) - (p[17].z || 0)) / Math.max(1e-5, dist(p[5], p[17])), -1, 1)) * 180 / Math.PI;
        const pinch = 1 - clip((dist(p[4], p[8]) / palm - .12) / .7);
        const x = (a.x + b.x + kn.x + wrist.x) / 4, y = (a.y + b.y + kn.y + wrist.y) / 4;
        const reach = clip((Math.hypot((kn.x - wrist.x) * h.aspect, kn.y - wrist.y) - .075) / .29);
        return { open, roll, turn, pinch, x, y, reach };
    }
    function features(hands, cal = {}) {
        const [l, r] = hands.map(h => h ? measure(h) : null);
        const f = Array(sources.length).fill(null);
        if (l && r)
            f[0] = clip((Math.hypot(l.x - r.x, (l.y - r.y) / (hands[0].aspect || 1)) - (cal.near ?? .09)) / Math.max(.02, (cal.far ?? .78) - (cal.near ?? .09)));
        for (const [i, h] of [l, r].entries())
            if (h) {
                f[1 + i] = normalOpen(h.open,cal.palms?.[i]);
                f[3 + i] = 1 - f[1+i];
                let deg = h.roll - (cal.roll?.[i] || 0);
                deg = ((deg + 540) % 360) - 180;
                f[5 + i] = clip(.5 + deg / 180);
                f[7 + i] = clip(.5 + (h.turn - (cal.turn?.[i] || 0)) / 130);
                f[9 + i] = h.pinch;
                f[11 + i] = clip(1.15 - h.y * 1.3);
                f[13 + i] = clip(h.x);
                f[15 + i] = h.reach;
            }
        return { f, l, r };
    }
    // Choose the minimum-cost two-slot assignment to reduce identity swaps during crossings.
    function assign(candidates, old, now) {
        const slots = [null, null];
        if (!candidates.length)
            return slots;
        const cost = (h, i) => {
            const prev = old[i], p = h.p[9];
            const recent = prev && now - prev.time < 370;
            const d = recent ? Math.hypot(p.x - prev.p[9].x, p.y - prev.p[9].y) : 0;
            return (h.side === i ? 0 : Math.max(.08, (h.score || .6) - .5) * (recent ? .45 : 1.8)) + (recent ? d : (i ? 1 - p.x : p.x) * .22 + .12);
        };
        const [a, b] = candidates;
        const j = cost(a, 0) + (b ? cost(b, 1) : 0) <= cost(a, 1) + (b ? cost(b, 0) : 0) ? 0 : 1;
        slots[j] = a;
        if (b)
            slots[1 - j] = b;
        slots.forEach((h, i) => { if (h) {
            h.time = now;
            old[i] = h;
        } });
        return slots;
    }
    function smooth(bank, raw, now, ms) {
        return raw.map((x, i) => {
            const prev = bank[i];
            if (x == null || !Number.isFinite(x))
                return null;
            const t = prev ? now - prev.t : 1e5;
            const v = t > 350 ? x : lerp(prev.v, x, 1 - Math.exp(-Math.max(0, t) / Math.max(1, ms)));
            bank[i] = { t: now, v };
            return v;
        });
    }
    const presets = [
        ['Orbital Bloom', [[0, 0, 0, .85], [3, 1, 0, .85], [6, 2, 0, .9], [2, 3, .08, 1], [9, 8, 0, 1], [10, 8, 0, 1]]],
        ['Neon Pulse', [[10, 0, 0, .62], [4, 1, 0, 1], [7, 2, 0, .8], [11, 3, .12, 1], [0, 5, .1, .82], [5, 8, 0, 1]]],
        ['Glass Tide', [[1, 0, 0, .76], [9, 1, 0, .7], [0, 2, 0, .94], [8, 3, .1, 1], [12, 4, .12, 1], [6, 6, 0, 1]]],
        ['One Hand · R', [[2, 0, 0, .8], [10, 1, 0, .9], [6, 2, 0, 1], [12, 3, .12, 1], [8, 8, 0, 1], [14, 8, 0, 1]]],
        ['One Hand · L', [[1, 0, 0, .78], [9, 1, 0, .83], [5, 2, 0, .94], [11, 3, .15, 1], [7, 8, 0, 1], [13, 8, 0, 1]]],
        ['Open Space', [[0, 0, 0, .92]]],
        ['Pinch Gate', [[9, 1, 0, .91, 1, 'switch'], [10, 3, 1, .16], [12, 5, .06, .76]]],
        ['Twin Filters', [[5, 3, .1, 1], [6, 7, .12, .87], [0, 0, .04, .55]]],
        ['Slow Orbit', [[7, 2, .12, .98], [8, 6, .02, .4], [0, 4, .04, .94], [11, 0, .1, .63]]],
        ['Fist Pulse', [[3, 1, .02, .95, 2], [4, 5, .04, .85]]],
        ['MIDI Surface', [[18, 0, 0, 1], [18, 1, 0, 1], [18, 2, 0, 1], [18, 3, 0, 1], [18, 4, 0, 1], [18, 5, 0, 1]]],
        ['MIDI Studio', [[0, 8, 0, 1], [3, 8, 0, 1], [6, 8, 0, 1], [2, 8, 0, 1], [9, 8, 0, 1], [10, 8, 0, 1]]]
    ];
    // Migrate legacy external target 8 before adding the expanded bank.
    for(const [,lanes] of presets)for(const spec of lanes)if(spec[1]===8)spec[1]=external;
    presets.push(
        ['Starter',[[2,3,.21,1],[0,0,0,.68],[5,7,.04,.55]]],
        ['Stutter · Tape Fragments',[[10,21,0,1,1,'switch'],[6,22,.2,.81],[11,23,.16,1],[1,15,0,.38]]],
        ['Resonant Hands',[[1,3,.1,.96],[2,7,.07,.82],[5,11,0,1],[0,0,0,.5]]],
        ['Afterglow',[[0,15,.06,.52],[6,17,.16,.87],[1,8,.12,.9],[2,0,.08,.68],[7,18,.06,.52]]],
        ['Velvet Fold',[[3,12,0,.84],[6,13,0,.7],[12,14,.32,.92],[0,18,.08,.45],[1,20,.02,.6]]],
        ['Studio One · Global',[[2,external,.05,.84],[6,external,.12,.8],[0,external,0,.75],[9,external,0,1,1,'switch'],[10,external,0,1,1,'toggle'],[11,external,0,1]]],
        ['Tremolo · Pulse',[[2,1,0,.96],[6,5,.065,.68],[1,9,0,1]]],
        ['Tremolo · Chop',[[2,1,.16,1],[12,5,.13,.93],[6,9,.55,1]]]
    );
    function scene(index) {
        return Array.from({ length: 6 }, (_, lane) => {
            const spec = presets[index][1][lane];
            const [s, d, lo, hi, curve = 1, mode = 'continuous'] = spec || [17, external, 0, 1];
            return { s, d, lo, hi, cc: 20 + lane, channel:-1, enabled: !!spec, curve, mode, minimum: 0, maximum: 1,
                caption: !spec || !presets[index][1].slice(0, lane).some(([src]) => s === 0 ? src === 0 : src > 0 && src % 2 === s % 2), midi: s !== 18, input: 20 + lane, solo: false, label: index===17?['Track 1 · Volume','Track 2 · Cutoff','FX · Send','Delay · Bypass','Track · Mute','Track 3 · Pan'][lane]:'' };
        });
    }
    function active(rows, i) {
        const r = rows[i];
        return !!r.enabled && r.s !== 17 && (r.solo || !rows.some(x => x.enabled && x.solo && x.s !== 17));
    }
    function map(rows, f, input = [], states=[]) {
        const params = Array(external).fill(null);
        const values = rows.map((r, i) => {
            const source = r.s === 18 ? input[r.input] : f[r.s];
            if (!active(rows, i) || !Number.isFinite(source))
                return null;
            const start = r.minimum ?? 0;
            const normal = clip((source - start) / Math.max(.01, (r.maximum ?? 1) - start));
            const state=states[i]??(states[i]={down:false,latch:false});
            const prior=state.down;
            if(normal>.56)state.down=true;
            else if(normal<.44)state.down=false;
            if(!prior&&state.down)state.latch=!state.latch;
            const shaped=r.mode==='switch'?Number(state.down):r.mode==='toggle'?Number(state.latch):normal**r.curve;
            const value = clip(lerp(r.lo, r.hi, shaped));
            if (r.d < external)
                params[r.d] = value;
            return value;
        });
        return { values, params };
    }
    const rCh=(row,channel)=>row.channel>=0?row.channel:channel;
    function send(rows, values, last, chan, sendFn) {
        values.forEach((v, i) => {
            if (v == null || rows[i].midi === false || !active(rows, i)) {
                last[i] = null;
                return;
            }
            const b = Math.round(127 * clip(v));
            if (last[i] !== b) {
                sendFn([0xb0 | (rCh(rows[i],chan)), rows[i].cc, b]);
                last[i] = b;
            }
        });
    }
    function releaseEvents(rows,values,channel){
        const events=[];
        rows.forEach((r,i)=>{
            if(r.mode==='switch'&&r.midi&&values[i]!=null&&Math.abs(values[i]-r.lo)>.0001)
                events.push([176|Motion.rCh(r,channel),r.cc,Math.round(r.lo*127)]);
        });
        return events;
    }
    function midi(events, duration, tempo = 120) {
        const ppqn = 480, us = Math.round(60000000 / tempo), t = ms => Math.round(ms * 1000 * ppqn / us);
        function vlq(x) { let a = [x & 127]; while ((x >>>= 7) > 0)
            a.unshift(128 | (x & 127)); return a; }
        const bytes = [0, 255, 81, 3, us >> 16, (us >> 8) & 255, us & 255];
        let tick = 0;
        for (const [ms, ...data] of events) {
            const now = Math.max(tick, t(ms));
            bytes.push(...vlq(now - tick), ...data);
            tick = now;
        }
        bytes.push(...vlq(Math.max(0, t(duration) - tick)), 255, 47, 0);
        const len = bytes.length;
        const result = new Uint8Array(22 + len);
        result.set([77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, ppqn >> 8, ppqn & 255, 77, 84, 114, 107, len >>> 24, len >>> 16, len >>> 8, len]);
        result.set(bytes, 22);
        return result;
    }
    return { modules,order,indices,labels,initial,moduleFor,format,external,sampleEndpoint,normalOpen,rCh,clip, lerp, sources, targets, active, dist, measure, features, assign, smooth, scene, presets, map, send, releaseEvents, midi };
})();
if (typeof module !== 'undefined')
    module.exports = Motion;
