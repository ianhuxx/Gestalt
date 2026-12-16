'use strict';
// Only normalized landmarks and controller readouts are stored. There are no image pixels.
const Poses = (() => {
    const LIMIT = 5 * 60 * 1000;
    const round = v => Math.round(v * 10000) / 10000;
    function pack(time, hands, data) {
        return {
            t: Math.max(0, Math.round(time)),
            h: hands.map(hand => hand ? [round(hand.aspect), ...hand.p.flatMap(p => [round(p.x), round(p.y)])] : null),
            f: data.f.map(v => v == null ? null : round(v))
        };
    }
    function valid(items) {
        return Array.isArray(items) && items.length <= 11000 && items.every((item, i) => item && Number.isInteger(item.t) && item.t >= 0 && item.t <= LIMIT && (!i || item.t >= items[i - 1].t) &&
            Array.isArray(item.h) && item.h.length === 2 && item.h.every(h => h === null ||
            (Array.isArray(h) && h.length === 43 && Number.isFinite(h[0]) && h[0] > .05 && h[0] < 20 && h.slice(1).every(x => Number.isFinite(x) && Math.abs(x) < 5))) &&
            Array.isArray(item.f) && item.f.length === Motion.sources.length && item.f.every(v => v === null || (Number.isFinite(v) && v >= 0 && v <= 1)));
    }
    function sample(items, time) {
        if (!items.length)
            return null;
        let left = 0, right = items.length - 1;
        while (left < right) {
            const mid = (left + right + 1) >> 1;
            if (items[mid].t <= time)
                left = mid;
            else
                right = mid - 1;
        }
        const a = items[left], b = items[Math.min(left + 1, items.length - 1)];
        const dt = b.t - a.t;
        const u = dt <= 0 || dt > 400 ? 0 : Motion.clip((time - a.t) / dt);
        const tween = (x, y) => x == null || y == null ? x : Motion.lerp(x, y, u);
        const hands = a.h.map((start, i) => {
            if (!start)
                return null;
            const end = b.h[i] || start;
            const p = [];
            for (let k = 1; k < 43; k += 2) {
                p.push({ x: tween(start[k], end[k]), y: tween(start[k + 1], end[k + 1]), z: 0 });
            }
            return { p, aspect: start[0] };
        });
        const data = Motion.features(hands);
        data.f = a.f.map((v, i) => tween(v, b.f[i]));
        return { hands, data };
    }
    return { LIMIT, pack, sample, valid };
})();
if (typeof module !== 'undefined')
    module.exports = Poses;
