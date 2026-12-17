'use strict';
const fxColors=['#b2a3ff','#ffac69','#8fc6ff','#b9db84','#ff825e','#f5c983','#73d8c4','#ff88a9'];
const fxNotes=['Eight-line stereo room','Amplitude modulation','Six-stage all-pass sweep','Resonant state-variable filter','Soft saturation','Stereo ping-pong delay','Stereo pitch modulation','Capture and repeat'];
const fxHelp=['Mix sets the room level. Tone changes the high frequency decay.','Shape moves the pulse from a sine wave to a soft square.','Feedback sharpens the notches in the moving spectrum.','Peak sets resonance. High-pass blends between low and high-pass.','Gain drives the saturator. Tone darkens the processed signal.','Time changes echo spacing. Regeneration is limited to 88%.','Depth sets the swing of two opposing delay lines.','Raise Mix to capture the last slice. Return to zero to release. The next capture uses Length.'];
let selectedFX=3;
function switchPage(id){
    $('timeline').hidden=id!=='auto';$('rack').hidden=id==='auto';
    $('sound').hidden=id!=='sounds';
    document.querySelector('.scope').hidden=id==='sounds';
    for(const k of ['perform','sounds','auto']){
        $(k).classList.toggle('sel',k===id);
        $(k).setAttribute('aria-pressed',String(k===id));
    }
    if(id==='sounds')showModule(selectedFX);
    if(id==='auto')plot();
    if(id==='perform')paintKey='';
    paintRack();
}
$('perform').onclick=()=>switchPage('perform');
$('sounds').onclick=()=>switchPage('sounds');
function manual(i,v){
    const lane=rows.find(r=>r.enabled&&r.d===i);
    if(lane){endMomentary();lane.enabled=lane.solo=false;values=[];renderRows();notice('Manual · '+targets[i])}
    knobs[i]=current[i]=clip(v);
    manualUntil[i]=clock()+250;paintRack();save();
}
function knobMarkup(i,large=false){
    return '<canvas class="rotary" data-index="'+i+'" id="'+(large?'fine':'knob')+i+'" tabindex="0" role="slider" aria-label="'+targets[i]+'" aria-valuemin="0" aria-valuemax="100" title="Drag up or down · Shift for fine control · Right-click to assign · Double-click to reset"></canvas>';
}
function bindKnobs(root){
    for(const c of root.querySelectorAll('.rotary')){
        const i=+c.dataset.index;
        let y;
        c.onpointerdown=e=>{if(e.button!==0)return;c.setPointerCapture(e.pointerId);y=e.clientY;drag=i};
        c.onpointermove=e=>{
            if(!c.hasPointerCapture(e.pointerId)||e.clientY===y)return;
            manual(i,current[i]+(y-e.clientY)/(e.shiftKey?750:155));y=e.clientY;
        };
        c.onlostpointercapture=()=>drag=-1;
        c.oncontextmenu=e=>{e.preventDefault();assignKnob(i)};
        c.ondblclick=()=>manual(i,defaults[i]);
        c.onkeydown=e=>{
            if(e.key==='Enter')assignKnob(i);
            if(e.key.startsWith('Arrow')){e.preventDefault();manual(i,current[i]+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1)*(e.shiftKey?.001:.01))}
        };
    }
}
function dial(c,value,on,i){
    if(!c?.clientWidth)return;
    const key=[value.toFixed(3),on,c.clientWidth,devicePixelRatio].join('/');
    if(c.key===key)return;
    c.key=key;
    c.setAttribute('aria-valuenow',Math.round(value*100));
    c.setAttribute('aria-valuetext',display(i,value));
    const {g,w}=Paint.surface(c);
    g.save();g.translate(w/2,w/2);g.scale(w/100,w/100);
    const start=Math.PI*.734,end=Math.PI*2.266,theta=Motion.lerp(start,end,value);
    const ring=fxColors[Motion.moduleFor(i)];
    for(let k=0;k<=40;k++){
        const a=start+(end-start)*k/40,r=k%5?45:42;
        Paint.line(g,Math.cos(a)*r,Math.sin(a)*r,Math.cos(a)*48,Math.sin(a)*48,k%5?'#73736f':'#d0cdc4',k%5?.84:1.45);
    }
    Paint.circle(g,0,0,39,'#0a0b0d',3,start,end);
    Paint.circle(g,0,0,39,on?ring:'#777877',3,start,theta);
    g.shadowColor='#000d';g.shadowOffsetY=3;g.shadowBlur=5;
    Paint.spot(g,0,0,35,'#020204');g.shadowColor='transparent';
    let ringGrad=g.createLinearGradient(-10,-36,6,33);
    [[0,'#818282'],[.12,'#3a3d40'],[.7,'#111216'],[1,'#36383a']].forEach(([n,x])=>ringGrad.addColorStop(n,x));
    Paint.spot(g,0,0,34,ringGrad);
    for(let k=0;k<80;k++){
        const a=Math.PI*k/40;
        Paint.line(g,Math.cos(a)*29,Math.sin(a)*29,Math.cos(a)*33,Math.sin(a)*33,'#090b0fbb',1.35)
    }
    Paint.spot(g,0,0,29,'#0b0d10');
    let face=g.createLinearGradient(-4,-30,4,25);
    face.addColorStop(0,'#484a4d');face.addColorStop(.7,'#272a2d');face.addColorStop(1,'#1a1b1e');
    Paint.spot(g,0,0,27,face);Paint.circle(g,0,0,27,'#a3a4a749',.8);
    g.rotate(theta);Paint.line(g,12,0,32,0,'#040507',5.7);
    Paint.line(g,12,0,32,0,on?'#fffced':'#88898a',3.3);
    g.restore();
}
function assignKnob(i){
    const owner=rows.findIndex(r=>r.d===i);
    const vacant=rows.findIndex(r=>!r.enabled);
    configure(owner>=0?owner:vacant>=0?vacant:0,i)
}
function showModule(k){
    selectedFX=k;
    const s=$('sound');s.style.setProperty('--fx',fxColors[k]);
    s.innerHTML='<div class="deviceHead"><button id="backModule">‹</button><strong>'+Motion.modules[k]+'</strong><button id="nextModule">›</button><span class="spacer"></span><small>'+fxNotes[k]+'</small><button id="effectPower"></button></div><canvas id="responseGraph" aria-label="Parameter response illustration"></canvas><div class="consoleKnobs">'+Motion.indices[k].map(i=>'<div><h3>'+Motion.labels[i]+'</h3>'+knobMarkup(i,true)+'<output id="val'+i+'"></output><button id="assign'+i+'">Assign</button></div>').join('')+'</div><div class="fxHint">'+fxHelp[k]+'</div>';
    bindKnobs(s);
    for(const i of Motion.indices[k])$('assign'+i).onclick=()=>assignKnob(i);
    $('effectPower').onclick=()=>toggleModule(k);
    $('backModule').ariaLabel='Previous effect';
    $('nextModule').ariaLabel='Next effect';
    const step=j=>showModule(Motion.order[(Motion.order.indexOf(k)+j+8)%8]);
    $('backModule').onclick=()=>step(-1);$('nextModule').onclick=()=>step(1);
    paintRack();
}
function toggleModule(k){
    fxOn[k]=!fxOn[k];manualUntil[24+k]=clock()+300;save();paintRack()
}
$('rack').innerHTML=Motion.order.map((k,slot)=>{
    const i=Motion.indices[k][0];
    return '<section class="unit" id="module'+k+'" style="--fx:'+fxColors[k]+'"><div><button id="fx'+k+'" class="power" aria-label="Bypass '+Motion.modules[k]+'"></button><button class="fxName" id="focus'+k+'" title="Edit '+Motion.modules[k]+'">'+Motion.modules[k]+'</button></div>'+knobMarkup(i)+'<button id="main'+i+'" class="reading"></button></section>'
}).join('');
for(const k of Motion.order){
    const i=Motion.indices[k][0];
    $('fx'+k).onclick=()=>toggleModule(k);
    $('main'+i).onclick=$('focus'+k).onclick=()=>{selectedFX=k;switchPage('sounds')};
}
bindKnobs($('rack'));
function paintRack(){
    for(const k of Motion.order){
        const i=Motion.indices[k][0],on=fxOn[k];
        $('fx'+k).setAttribute('aria-pressed',String(on));
        $('module'+k).classList.toggle('focused',!$('sound').hidden&&selectedFX===k);
        $('main'+i).textContent=display(i,current[i]);
        dial($('knob'+i),current[i],on,i);
    }
    if(!$('sound').hidden&&$('effectPower')){
        paintResponse();
        $('effectPower').textContent=fxOn[selectedFX]?'On':'Bypassed';
        for(const i of Motion.indices[selectedFX]){
            dial($('fine'+i),current[i],fxOn[selectedFX],i);
            $('val'+i).textContent=display(i,current[i]);
            const lane=rows.findIndex(r=>r.d===i&&r.enabled);
            $('assign'+i).textContent=lane<0?'+ Assign':num(lane+1)+' · '+sources[rows[lane].s];
        }
    }
}
