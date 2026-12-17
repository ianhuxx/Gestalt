'use strict';
// Session data never stores device handles, camera permission, host arming or OSC output.
const Settings = (() => {
    const unit = x => Number.isFinite(x) && x >= 0 && x <= 1;
    const index = (x, max) => Number.isInteger(x) && x >= 0 && x <= max;
    const isBool = x => typeof x === 'boolean';
    const defaultValues=Motion.initial;
    const fmt='gestalt.preset.v2';
    const fromLegacy=rows=>rows.map(r=>({...r,d:r.d===8?Motion.external:r.d}));
    function factory(index) {
        const [name] = Motion.presets[index];
        const rows = Motion.scene(index);
        const knobs = defaultValues.slice();
        const destinations = new Set(rows.filter(row => row.enabled).map(row => row.d));
        if (!destinations.has(0))
            knobs[0] = 0;
        if (!destinations.has(1))
            knobs[1] = 0;
        if (!destinations.has(2))
            knobs[2] = 0;
        if(name==='Afterglow')knobs[0]=.32;
        if(name.startsWith('Tremolo ·')){
            const chop=name.endsWith('Chop');
            knobs[1]=chop?.96:.72;
            knobs[5]=((chop?7:3.5)-.5)/11.5;
            knobs[9]=chop?.98:.1;
        }
        const ms = name === 'Slow Orbit' ? 165 : name === 'Pinch Gate' ? 20 : 55;
        return { format: fmt, name, rows, knobs, ms, channel: 0, fxOn: Array(8).fill(true) };
    }
    function cleanRows(input) {
        if (!Array.isArray(input) || input.length !== 6)
            throw Error('Expected six routing lanes.');
        const destinations = new Set(), outputs = new Set();
        return input.map((source, i) => {
            const r = { ...Motion.scene(0)[i], ...source };
            if (!source || !index(r.s, 18) || !index(r.d, Motion.external) || !(r.channel===-1||index(r.channel,15)) ||
                !index(r.cc, 119) || !index(r.input, 119) ||
                ![r.enabled, r.midi, r.solo].every(isBool) || (r.caption !== undefined && !isBool(r.caption)) ||
                ![r.lo, r.hi, r.minimum, r.maximum].every(unit) ||
                r.minimum >= r.maximum || ![.5, 1, 2].includes(r.curve) ||
                !['continuous','switch','toggle'].includes(r.mode) ||
                typeof r.label !== 'string' || r.label.length > 32) {
                throw Error('Invalid mapping on lane ' + (i + 1) + '.');
            }
            if (outputs.has(r.cc))
                throw Error('Each output CC must be unique.');
            if (r.d !== Motion.external && destinations.has(r.d))
                throw Error('Duplicate effect target.');
            destinations.add(r.d);
            outputs.add(r.cc);
            const { s, d, lo, hi, cc, curve, minimum, maximum, mode, midi, input, label } = r;
            const enabled = r.enabled && r.s !== 17;
            return { s, d, lo, hi, channel:r.channel, cc, curve, minimum, maximum, mode, midi, input, label, enabled, caption: r.caption ?? true, solo: r.solo && enabled };
        });
    }
    function read(p) {
        if(p?.format==='gestalt.preset.v1'&&p.knobs?.length===8&&p.fxOn?.length===4)
           p={...p,format:fmt,rows:fromLegacy(p.rows),knobs:[...p.knobs,...defaultValues.slice(8)],fxOn:[...p.fxOn,true,true,true,true]};

        if (!p || p.format !== fmt || typeof p.name !== 'string' || !p.name.trim() ||
            p.name.length > 40 || !index(p.channel, 15) || !index(p.ms, 350) ||
            !Array.isArray(p.knobs) || p.knobs.length !== Motion.external || !p.knobs.every(unit) ||
            !Array.isArray(p.fxOn) || p.fxOn.length !== 8 || !p.fxOn.every(isBool)) {
            throw Error('Invalid Gestalt preset.');
        }
        return { format: fmt, name: p.name.trim(), rows: cleanRows(p.rows), channel: p.channel, ms: p.ms,
            knobs: p.knobs.slice(), fxOn: p.fxOn.slice() };
    }
    function validCalibration(c) {
        if (!c || typeof c !== 'object')
            return {};
        const range = a => Array.isArray(a) && a.length === 2 && a.every(x => Number.isFinite(x) && Math.abs(x) <= 180);
        const result = {};
        if(Array.isArray(c.palms)&&c.palms.length===2)result.palms=c.palms.map(p=>Array.isArray(p)&&p.length===2&&p.every(unit)&&p[1]-p[0]>=.24?p:null);
        if (range(c.roll) && range(c.turn)) {
            result.roll = c.roll;
            result.turn = c.turn;
        }
        const near = c.near ?? .09, far = c.far ?? .78;
        if (Number.isFinite(near) && Number.isFinite(far) && near >= 0 && far <= 3 && far - near >= .06) {
            result.near = near;
            result.far = far;
        }
        return result;
    }
    return { fmt, fromLegacy, factory, cleanRows, read, validCalibration };
})();
if (typeof module !== 'undefined')
    module.exports = Settings;
