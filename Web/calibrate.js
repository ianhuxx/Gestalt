'use strict';
let pendingPose=null;
function openCalibration(){
    if(transport!=='idle'||recorder){notice('Finish recording or playback before calibrating.');return}
    if(held)setHold(false);
    if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
    switchPage('perform');
    editing=-2;pendingPose=null;
    inspect('Hand calibration',`
      <div class="editform">
      <div class="pair"><label>Hand<select id="which"><option value="0">Left</option><option value="1" selected>Right</option><option value="2">Both</option></select></label>
      <label>Processor<select id="backend" ${mode==='idle'?'':'disabled'}>${opts(['Auto','GPU','CPU'],['Auto','GPU','CPU'].indexOf(preference))}</select></label></div>
      <div class="ends"><b>0 · CLOSED</b><b>100 · OPEN</b></div>
      <div id="palms">${['L','R'].map((letter,k)=>'<div class="measure"><b>'+letter+'</b><div><i id="op'+k+'"></i></div><output id="open'+k+'"></output></div>').join('')}</div>
      <div class="twobtn"><button id="fist0">Set closed</button><button id="open1">Set open</button></div>
      <div id="calmsg" role="status">Select a hand. Make a relaxed fist, then open it fully. Each capture starts after a short countdown.</div>
      <div class="sectionLabel">Both hands</div>
      <div class="twobtn"><button id="near">Near</button><button id="far">Far</button><button id="zero">Zero twist</button></div>
      <div class="checks"><label><input type="checkbox" id="show" ${mirrorVideo?'checked':''}> Mirror</label><label><input type="checkbox" id="swap" ${mirrorLabels?'checked':''}> Swap L/R</label><button id="clear">Reset</button></div>
      </div>`);
    $('backend').onchange=e=>{preference=['Auto','GPU','CPU'][+e.target.value];tracker?.close();tracker=null};
    $('show').onchange=e=>mirrorVideo=e.target.checked;
    $('swap').onchange=e=>{mirrorLabels=e.target.checked;historyHands=[];bank=[];cal={};pendingPose=null;save()};
    $('clear').onclick=()=>{cal={};pendingPose=null;bank=[];save();$('calmsg').textContent='Calibration reset for both hands.'};
    $('which').onchange=()=>{pendingPose=null;$('calmsg').textContent='Set closed, then set open.'};
    const begin=key=>{
        if(!['live','video'].includes(mode)||held||transport!=='idle'){
            $('calmsg').textContent='Start camera or open a video, then resume tracking.';return
        }
        const side=+$('which').value;
        pendingPose={key,selected:side===2||typeof key==='string'?[0,1]:[side],start:clock()+1500,seen:-1,values:[[],[]],turn:[[],[]]};
    };
    $('fist0').onclick=()=>begin(0);$('open1').onclick=()=>begin(1);
    for(const id of ['near','far','zero'])$(id).onclick=()=>begin(id);
}
$('setup').onclick=openCalibration;
function refreshCalibration(now){
    const msg=$('calmsg');
    for(let i=0;i<2;i++){
        const value=raw.f?.[i+1];
        $('op'+i).style.width=percent(value??0);
        $('open'+i).textContent=value==null?'—':percent(value);
    }
    $('backend').disabled=mode!=='idle';
    $('show').checked=mirrorVideo;
    const p=pendingPose;if(!p)return;
    const {key,selected,start}=p;
    if(held||!['live','video'].includes(mode)||transport!=='idle'){pendingPose=null;msg.textContent='Capture stopped.';return}
    const prompt=key===0?'Close your fingers':key===1?'Open your palm':key==='zero'?'Hold wrists upright':key==='near'?'Move hands together':'Spread hands apart';
    if(now<start){msg.textContent=prompt+' · '+((start-now)*.001).toFixed(1)+' s';return}
    const pair=[raw.l,raw.r];
    if(lastCaptured>=start&&lastCaptured!==p.seen&&selected.every(i=>pair[i])){
        p.seen=lastCaptured;
        for(const i of selected){
            const h=pair[i];
            p.values[i].push(key==='zero'?h.roll:typeof key==='number'?h.open:Math.hypot(raw.l.x-raw.r.x,(raw.l.y-raw.r.y)/hands[0].aspect));
            p.turn[i].push(h.turn)
        }
    }
    const count=p.values[selected[0]].length;
    msg.textContent=prompt+' · Hold still  '+Math.min(7,count)+' / 7';
    if(count<7&&now-start<2300)return;
    pendingPose=null;
    if(count<5){msg.textContent='Not enough frames. Keep the selected hand in view and try again.';return}
    const next=Settings.validCalibration(cal);
    if(key==='zero'){
        const med=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)];
        next.roll=p.values.map(med);next.turn=p.turn.map(med);
    }else if(typeof key==='string'){
        const v=Motion.sampleEndpoint(p.values[0]);
        if(v==null){msg.textContent='Hold both hands still and try again.';return}
        next[key]=v;
        if((next.far??.78)-(next.near??.09)<.06){msg.textContent='Set Far farther from Near.';return}
    }else{
        next.palms??=[null,null];
        for(const i of selected){
            const v=Motion.sampleEndpoint(p.values[i]);
            if(v==null){msg.textContent='Hand moved during sampling. Hold steady and try again.';return}
            const range=(next.palms[i]||[.055,.82]).slice();range[key]=v;
            if(range[1]-range[0]<.24){msg.textContent='The two poses are too similar. Try again with more contrast.';return}
            next.palms[i]=range;
        }
    }
    cal=next;bank=[];const persisted=save();
    msg.textContent=(key===0?'Closed = 0%. Now set open.':key===1?'Open = 100%. Fist output runs in reverse.':'Reference updated.')+(persisted?'':' Session only.');
}
