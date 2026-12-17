'use strict';
const Take = (() => {
    // A frame is [milliseconds, lane 1 ... lane 6]. Null releases a missing control.
    const blank = () => [null, null, null, null, null, null];
    function read(frames, ms, routes = []) {
        if (!frames.length)
            return blank();
        let lo = 0, hi = frames.length - 1;
        while (lo < hi) {
            const m = (lo + hi + 1) >> 1;
            if (frames[m][0] <= ms)
                lo = m;
            else
                hi = m - 1;
        }
        const a = frames[lo], b = frames[Math.min(lo + 1, frames.length - 1)];
        const t = Motion.clip((ms - a[0]) / Math.max(.001, b[0] - a[0]));
        return a.slice(1).map((v, i) => v == null || b[i + 1] == null || ['switch','toggle'].includes(routes[i]?.mode) ? v : Motion.lerp(v, b[i + 1], t));
    }
    function draw(frames, lane, t1, v1, t2, v2) {
        if (t2 < t1) {
            [t1, t2] = [t2, t1];
            [v1, v2] = [v2, v1];
        }
        const first = frames.findIndex(a => a[0] >= t1);
        if (first < 0)
            return;
        const end = Math.max(first, frames.findLastIndex(a => a[0] <= t2));
        for (let i = first; i <= end; i++) {
            const t = Motion.clip((frames[i][0] - t1) / Math.max(1, t2 - t1));
            frames[i][lane + 1] = Motion.clip(t1 === t2 ? v2 : Motion.lerp(v1, v2, t));
        }
    }
    function valid(frames) {
        return Array.isArray(frames) && frames.length > 1 && frames.length <= 72000 && frames.every((a, i) => Array.isArray(a) && a.length === 7 && Number.isFinite(a[0]) && a[0] >= 0 && a[0] <= 1801000 && (!i || a[0] >= frames[i - 1][0]) && a.slice(1).every(v => v === null || Number.isFinite(v) && v >= 0 && v <= 1));
    }
    function events(frames, rows, channel) {
        const out = [], seen = [];
        for (const [t, ...vals] of frames)
            Motion.send(rows, vals.map((v, i) => Motion.active(rows, i) ? v : null), seen, channel, b => out.push([t, ...b]));
        if(frames.length){
            const [t,...last]=frames[frames.length-1];
            for(const event of Motion.releaseEvents(rows,last,channel))out.push([t,...event]);
        }
        return out;
    }
    return { read, draw, valid, events };
})();
if (typeof module !== 'undefined')
    module.exports = Take;
