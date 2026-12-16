'use strict';
// The tracker measures in mirrored coordinates. Picture and marks share a single
// fitted rectangle, including portrait input, fullscreen and offline frames.
const Overlay = (() => {
    const tau = 2 * Math.PI;
    const { line, circle, spot } = Paint;
    // Render an engraved interference pattern once per viewport change.
    function idle(g,w,h){
        const wash=g.createLinearGradient(0,0,w,h);
        wash.addColorStop(0,'#0b0e11');wash.addColorStop(.6,'#171b1e');wash.addColorStop(1,'#0a0c0e');
        g.fillStyle=wash;g.fillRect(0,0,w,h);
        const c=h*.423;
        g.save();
        g.strokeStyle='#929bae27';g.lineWidth=.5;
        g.beginPath();
        for(let i=-8;i<=8;i++){
            let x=w*.5+w*i/16;g.moveTo(x,0);g.lineTo(x,h);
            let y=c+w*i/16;g.moveTo(0,y);g.lineTo(w,y);
        }
        g.stroke();
        for(let i=1;i<80;i++){
            const a=w*i/80;
            line(g,a,0,a,i%5?3:8,'#b1b6b659',.75);
            line(g,a,h,a,h-(i%5?3:8),'#b1b6b659',.75);
        }
        for(const x of [22,w-22])for(const y of [21,h-21]){
            line(g,x-4,y,x+4,y,'#ccc9be88');line(g,x,y-4,x,y+4,'#ccc9be88')
        }
        const gradient=g.createLinearGradient(-192,0,192,0);
        for(const [k,color] of [[0,'#586370'],[.16,'#bbbfc1'],[.32,'#fffcdd'],[.49,'#ab9f92'],[.61,'#f1bb7e'],[.8,'#e47e4f'],[1,'#6d483f']])gradient.addColorStop(k,color);
        const s=Math.min(w/680,h/309);
        g.translate(w*.5,c);g.scale(s,s);
        // Oblique projection of a twisted closed ribbon with crossing contours.
        for(let j=0;j<92;j++){
            const k=j/91-.5;
            g.beginPath();
            for(let i=0;i<=400;i++){
                const a=i/400*tau;
                const sin=Math.sin(a),cos=Math.cos(a);
                const r=1+.17*Math.sin(3*a+.3)+.33*k;
                const x=172*cos*r+53*k*Math.sin(2*a);
                const y=61*sin*r-25*cos+24*Math.cos(2*a)+k*89*Math.cos(3*a-.5);
                g.lineTo(x,y+5);
            }
            g.closePath();g.globalAlpha=.19+Math.abs(k)*.7;g.strokeStyle=gradient;g.lineWidth=j%8?.72:1.06;g.stroke()
        }
        g.restore();
        g.fillStyle='#858889';g.font='10px Consolas,monospace';
        g.fillText('L',19,c+3);g.fillText('R',w-25,c+3);
    }
    // Integrate control rates to keep modulation continuous through rate changes.
    const phases = new WeakMap();
    function phaseAt(canvas, t, v) {
        let state = phases.get(canvas);
        if (!state || t < state.t)
            state = { t, pulse: 0, sweep: 0, echo: 0 };
        const dt = (t - state.t) * .001;
        state.t = t;
        state.pulse = (state.pulse + dt * (.5 + 11.5 * v[5])) % 1;
        state.sweep = (state.sweep + dt * (.05 + 3.95 * v[6])) % 1;
        state.echo = (state.echo + dt / (.5 + 4.5 * v[4])) % 1;
        phases.set(canvas, state);
        return state;
    }
    function draw(canvas, source, pose, values, routes, params, enabled, t, style, mirror) {
        const surface = Paint.surface(canvas);
        if (!surface)
            return;
        const { w, h, g } = surface;
        g.save();
        try {
            if (!source || source.readyState < 2 || !(source.videoWidth || source.width)) {
                idle(g, w, h);
                return;
            }
            g.fillStyle = '#08090b';
            g.fillRect(0, 0, w, h);
            const aspect = (source.videoWidth || source.width) / (source.videoHeight || source.height);
            const width = Math.min(w, h * aspect), height = width / aspect;
            g.translate((w - width) / 2, (h - height) / 2);
            g.save();
            if (mirror) {
                g.translate(width, 0);
                g.scale(-1, 1);
            }
            g.drawImage(source, 0, 0, width, height);
            g.restore();
            if (style === 'clean' || !pose?.hands.some(Boolean))
                return;
            g.beginPath();
            g.rect(0, 0, width, height);
            g.clip();
            const u = Math.max(.55, Math.min(width, height) / 420);
            const W = width / u, H = height / u;
            g.scale(u, u);
            const map = p => [(mirror ? p.x : 1 - p.x) * W, p.y * H];
            const palms = pose.hands.map((hand, i) => hand ? map(i ? pose.data.r : pose.data.l) : null);
            const meters = [[], [], []], v = params.slice();
            routes.forEach((r, i) => {
                const n = values[i];
                if (!Motion.active(routes, i) || !Number.isFinite(n))
                    return;
                if (r.d < Motion.external)
                    v[r.d] = n;
                if (r.s > 16)
                    return;
                const label = (r.d === Motion.external ? (r.label || 'CC ' + r.cc) : (Motion.labels[r.d]==='Mix'?Motion.modules[Motion.moduleFor(r.d)]:Motion.labels[r.d])).toUpperCase();
                meters[r.s ? (r.s - 1) % 2 : 2].push({ label, n, d: r.d, show: r.caption !== false, off: r.d < Motion.external && !enabled[Motion.moduleFor(r.d)] });
            });
            const halo=style==='halo',dark=style==='ink',ink=dark?'#101115':'#f9f7fa',
                accent=({wire:'#93efff',sonar:'#c2fc68',prism:'#ffb385',score:'#ffda88',chrome:'#c7d9ef',halo:'#dabaff'})[style]||'#ff602c';
            const phase = phaseAt(canvas, t, v);
            const pulse = (1 + Math.sin(tau * phase.pulse)) / 2;
            const sweep = tau * phase.sweep;
            g.lineCap = 'round';
            const boxes = [];
            const tips = pose.hands.flatMap(hand => hand ? [4, 8, 12, 16, 20].map(i => map(hand.p[i])) : []);
            function labelStack(all, x, y, margin, mid = false) {
                const list = all.filter(m => m.show);
                if (!list.length)
                    return;
                const dx = 108, dy = list.length * 16 + 4;
                const candidates = [[0, margin], [0, -margin - dy], [margin + 6, -dy * .5], [-margin - 6 - dx, -dy * .5]];
                let best = null;
                for (const [i, [dx0, dy0]] of candidates.entries()) {
                    const a = Motion.clip(x + dx0 - (i < 2 ? dx / 2 : 0), 4, W - dx - 4);
                    const b = Motion.clip(y + dy0, 4, H - dy - 4);
                    const overlaps = boxes.filter(r => Math.abs(r.a - a) < dx + 4 && b + dy + 4 > r.b && b < r.b + r.dy + 4).length;
                    const hit = ([xx, yy], d) => xx > a - d && xx < a + dx + d && yy > b - d && yy < b + dy + d;
                    const score = overlaps * 10 + palms.filter(p => p && hit(p, 25)).length * 6 +
                        tips.filter(p => hit(p, 8)).length + (mid && i === 1 ? 0 : i + .2);
                    if (!best || score < best.score)
                        best = { a, b, dy, score };
                }
                boxes.push(best);
                const { a, b } = best;
                g.save();
                g.fillStyle = !dark ? '#090714a6' : '#ffffffcc';
                g.fillRect(a, b, dx, dy);
                list.forEach(({ n, label, d, off }, i) => {
                    const yy = b + 12 + i * 16;
                    g.font = '600 10px Consolas,monospace';
                    g.textAlign = 'left';
                    g.fillStyle = ink;
                    g.fillText(label, a + 5, yy, 58);
                    g.textAlign = 'right';
                    g.fillText(off ? 'OFF' : d < Motion.external ? display(d, n) : String(Math.round(n * 127)), a + dx - 5, yy, 36);
                    if (!off)
                        line(g, a + 6, yy + 3, a + 6 + (dx - 12) * n, yy + 3, accent, 1);
                });
                g.restore();
            }
            if (palms[0] && palms[1] && meters[2].length) {
                const [[x, y], [a, b]] = palms;
                const span = pose.data.f[0] || 0;
                g.save();
                if (halo) {
                    g.shadowBlur = 13 * u;
                    g.shadowColor = '#a045ff';
                    line(g, x, y, a, b, '#9c53ff66', 3 + 6 * span);
                }
                if(style==='score'){
                    g.translate(x,y);g.rotate(Math.atan2(b-y,a-x));const w=Math.hypot(a-x,b-y);
                    for(let k=-2;k<=2;k++)line(g,0,k*5,w,k*5,accent,.7);
                    for(let k=0;k<7;k++)spot(g,w*(k+.5)/7,5*Math.round(2*Math.sin(k*span*4+t*.002)),2.6,ink);
                }else line(g, x, y, a, b, ink, .8 + span);
                g.restore();
                const mx = (x + a) / 2, my = (y + b) / 2;
                labelStack([{ label: 'SPAN', n: span, d: 0, show: meters[2].some(m => m.show) }, ...meters[2]], mx, my, 9, true);
            }
            palms.forEach((center, i) => {
                if (!center)
                    return;
                const [x, y] = center, p = pose.hands[i].p;
                const [ax, ay] = map(p[0]), [bx, by] = map(p[9]);
                const radius = Motion.clip(Math.hypot(ax - bx, ay - by) * .42, 16, 54);
                const angle = Math.atan2(by - ay, bx - ax);
                const active = d => [...meters[i], ...meters[2]].some(m => !m.off && m.d < Motion.external && Motion.moduleFor(m.d) === d);
                const level=Math.max(.03,...meters[i].concat(meters[2]).filter(m=>!m.off).map(m=>m.n));
                const open=pose.data.f[1+i]||0;
                const dye=active(4)?v[12]:0,echo=active(5)?v[15]:0;
                if(active(7)&&v[21]>.02){
                    const beat=(t/(30*20**v[22]))%1;
                    for(let j=0;j<8;j++)circle(g,x,y,radius+16,j/8<beat?accent:'#fbf8eb66',2,j*tau/8,j*tau/8+.6)
                }
                if(active(6)){
                    for(const side of [-1,1])circle(g,x+side*(5+8*v[18])*Math.sin(t*.006),y,radius*.94,'#8affecaa',.9);
                }
                if(echo>.01)for(let j=0;j<3;j++)circle(g,x,y,radius*(1.2+((t/(35*28**v[16])+j)%3)*.43),'rgba(255,217,132,'+echo*(1-j*.21)+')',1);
                if(dye>.02)spot(g,x,y,radius,'rgba(255,89,34,'+(.52*dye)+')');
                const reverb = active(0) ? v[0] : 0, depth = active(1) ? v[1] : 0;
                if (halo) {
                    const size = radius * (1.4 + 2.1 * reverb + depth * pulse);
                    const glow = g.createRadialGradient(x, y, 0, x, y, size);
                    glow.addColorStop(0, 'rgba(254,237,255,' + (.48 + .38 * pulse * depth) + ')');
                    glow.addColorStop(.32, 'rgba(176,77,255,' + (.32 + .25 * reverb) + ')');
                    glow.addColorStop(1, 'rgba(133,48,255,0)');
                    spot(g, x, y, size, glow);
                    if (reverb > .02)
                        for (let k = 0; k < 3; k++) {
                            const wave = (k / 3 + phase.echo) % 1;
                            circle(g, x, y, radius * (1 + wave * 1.6), 'rgba(234,212,255,' + (reverb * (1 - wave)) + ')', 1);
                        }
                }
                else if(style==='prism'){
                    g.save();g.translate(x,y);g.rotate(angle);
                    const slices=56;
                    for(let j=0;j<slices;j++){
                        const a=j*tau/slices;
                        const r=radius*(1.13+.16*Math.cos(3*a+t*.0015)*open);
                        const len=(j%7?3:9)+6*level;
                        const color=j/slices>level?'#ffffff59':'hsl('+((j*2.7+175+100*level)%360)+',98%,76%)';
                        line(g,Math.cos(a)*r,Math.sin(a)*r,Math.cos(a)*(r+len),Math.sin(a)*(r+len),color,j%7?1.2:2.2)
                    }
                    g.restore()
                }
                else if(style==='sonar'){
                    const a=angle+t*.002;
                    for(let j=1;j<=3;j++)circle(g,x,y,radius*(.54*j),accent,.72);
                    for(let j=0;j<18;j++)circle(g,x,y,radius*.79,'rgba(180,255,68,'+(.025*j)+')',radius*1.5,a+j*.04,a+(j+1)*.04);
                    line(g,x,y,x+Math.cos(a+.72)*radius*1.6,y+Math.sin(a+.72)*radius*1.6,accent,1.3)
                }
                else if(style==='wire'){
                    const tips=[4,8,12,16,20].map(k=>map(p[k]));
                    for(const f of [.55,.76,1]){
                        g.beginPath();g.moveTo(ax,ay);
                        for(const [xx,yy] of tips)g.lineTo(x+(xx-x)*f,y+(yy-y)*f);
                        g.closePath();g.strokeStyle=f===1?ink:accent;g.lineWidth=f;g.stroke();
                    }
                }
                else if(style==='chrome'){
                    for(let j=-4;j<=4;j++){
                        g.beginPath();g.ellipse(x,y,radius*(1.2+level*.62),radius*(.14+.06*Math.abs(j)),angle+.2*j+t*.001,0,tau);
                        g.strokeStyle=j%2?'#b2bdd9ac':ink;g.lineWidth=1.1;g.stroke();
                    }
                }
                else if(dark){
                    const size = radius * (1 + reverb * .48);
                    g.strokeStyle = ink;
                    g.lineWidth = 1.3;
                    g.strokeRect(x - size, y - size, 2 * size, 2 * size);
                    line(g, x - size, y + size, x - size + 2 * size * reverb, y + size, accent, 3);
                }
                const arm = 8 + depth * pulse * 14;
                line(g, x - arm, y, x + arm, y, ink, 1.4);
                line(g, x, y - arm, x, y + arm, ink, 1.4);
                if (active(2))
                    for (let k = 0; k < 2; k++) {
                        const start = angle + sweep + k * Math.PI;
                        circle(g, x, y, radius + 6, ink, 1.45, start, start + .22 + 2.6 * v[2]);
                    }
                if (active(3)) {
                    const side = x < W / 2 ? 1 : -1;
                    for (let k = 0; k < 2; k++) {
                        const xx = x + side * (radius + 10 + k * 6), size = 6 + v[3] * 24;
                        line(g, xx, y, xx + side * 10, y - size, ink, 1.2);
                        line(g, xx, y, xx + side * 10, y + size, ink, 1.2);
                    }
                }
                for (const tip of [4, 8, 12, 16, 20]) {
                    const [tx, ty] = map(p[tip]);
                    spot(g,tx,ty,dark?4.2:2.65,ink);
                    circle(g, tx, ty, dark?4.6:3.1,dark?'#ffffff92':accent, .9);
                }
                if (meters[i].length)
                    labelStack(meters[i], x, y, radius + 12);
            });
        }
        finally {
            g.restore();
        }
    }
    return { draw };
})();
