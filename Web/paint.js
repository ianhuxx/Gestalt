'use strict';
const Paint = (() => {
    const TAU = Math.PI * 2, orange = '#ff713e', ivory = '#f1f2eb';
    function surface(c) {
        const w = c.logicalWidth || c.clientWidth, h = c.logicalHeight || c.clientHeight;
        const s = c.logicalWidth ? c.width / w : Math.min(window.devicePixelRatio || 1, 2);
        if (!w || !h)
            return null;
        if (c.width !== Math.round(w * s) || c.height !== Math.round(h * s)) {
            c.width = Math.round(w * s);
            c.height = Math.round(h * s);
        }
        const g = c.getContext('2d');
        g.setTransform(s, 0, 0, s, 0, 0);
        g.clearRect(0, 0, w, h);
        return { g, w, h };
    }
    function line(g, a, b, c, d, col, width = 1) { g.strokeStyle = col; g.lineWidth = width; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
    function circle(g, x, y, r, col, w = 1, a = 0, b = TAU) { if (r <= 0)
        return; g.beginPath(); g.arc(x, y, r, a, b); g.strokeStyle = col; g.lineWidth = w; g.stroke(); }
    function spot(g, x, y, r, col) { if (r <= 0)
        return; g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    function rack(c, j, amt, rate, on) {
        const surf = surface(c);
        if (!surf)
            return;
        const { g, w, h } = surf;
        g.globalAlpha = on ? 1 : .26;
        for (let a = 0; a <= 10; a++)
            line(g, a * w / 10, 0, a * w / 10, h, '#a5a9b112');
        for (let a = 1; a <= 3; a++)
            line(g, 0, a * h / 4, w, a * h / 4, '#a5a9b112');
        if (j === 0) {
            for (let i = 0; i < 94; i++) {
                const t = i / 94, x = w * t;
                const envelope = (1 - Math.exp(-t * 40)) * Math.exp(-t * (5 - 3.8 * rate));
                const n = (.27 + .73 * Math.abs(Math.sin(i * 53.72) * Math.cos(i * 3.29)));
                const v = h * (.28 + .31 * amt) * envelope;
                line(g, x, h * .5 - v * n, x, h * .5 + v * (.4 + .6 * Math.abs(Math.sin(i * 35.7))), i % 4 === 0 ? '#ff8451' : '#ef6834ba', 1.4);
            }
        }
        else {
            for (let k = 0; k < (j === 2 ? 12 : j === 1 ? 5 : 2); k++) {
                g.beginPath();
                for (let i = 0; i <= w; i++) {
                    const t = i / w;
                    let y = .5;
                    if (j === 1)
                        y = .5 + (.12 + .3 * amt) * Math.sin(t * TAU * (1.45 + 5 * rate) + k * .19);
                    if (j === 2)
                        y = .5 + Math.sin(t * (6 + rate * 9) + 1.1 * k / 4 + amt * 3) * Math.sin(t * 5 + k * .095) * .415;
                    if (j === 3)
                        y = .23 + .69 / (1 + Math.exp(-(t - .02 - .94 * amt) * 26)) - rate * .23 * Math.exp(-((t - .94 * amt + .06) ** 2) * 170) + k * .05;
                    if (!i)
                        g.moveTo(i, y * h);
                    else
                        g.lineTo(i, y * h);
                }
                g.strokeStyle = k ? 'rgba(255,112,59,' + (j === 2 ? .18 + .04 * k : .55 / k) + ')' : orange;
                g.lineWidth = k ? .95 : 1.55;
                g.stroke();
            }
            if (j === 3) {
                line(g, w * amt, 1, w * amt, h - 1, '#ff8b5585');
                spot(g, w * amt, h * .4, 3, orange);
            }
        }
    }
    function knob(c, val, on) {
        const surf = surface(c);
        if (!surf)
            return;
        const { g, w } = surf;
        g.translate(w / 2, w / 2);
        g.scale(w / 64, w / 64);
        g.globalAlpha = on ? 1 : .45;
        const a = .75 * Math.PI, b = 2.25 * Math.PI, theta = Motion.lerp(a, b, val);
        g.lineCap = 'round';
        circle(g, 0, 0, 29, '#44474b', 2, a, b);
        circle(g, 0, 0, 29, orange, 2.5, a, theta);
        let grad = g.createLinearGradient(0, -23, 0, 23);
        grad.addColorStop(0, '#46484d');
        grad.addColorStop(.95, '#202125');
        spot(g, 0, 2, 24, '#0a0a0c');
        spot(g, 0, 0, 23, grad);
        circle(g, 0, 0, 23, '#616469', .7);
        circle(g, 0, 0, 21, '#131417', .65);
        line(g, Math.cos(theta) * 11, Math.sin(theta) * 11, Math.cos(theta) * 20, Math.sin(theta) * 20, ivory, 2.4);
    }
    return { surface, line, circle, spot, rack, knob };
})();
