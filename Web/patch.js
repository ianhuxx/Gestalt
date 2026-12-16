'use strict';
let editing=-1;
function caption(r){return r.d===Motion.external?(r.label||'External CC '+r.cc):targets[r.d]}
function renderRows(){
    if(editing>=0)closeInspector();
    const count=rows.filter((_,i)=>Motion.active(rows,i)).length;
    $('activeCount').textContent=count+' / 6';
    $('onlyActive').textContent=filterActive?'Show all':'Active only';
    $('rows').replaceChildren();
    rows.forEach((r,i)=>{
        const active=Motion.active(rows,i),slot=num(i+1),el=document.createElement('div');
        el.id='r'+i;el.className='route'+(active?'':' muted');
        el.style.setProperty('--lane',fxColors[Motion.moduleFor(r.d)]||'#acdae6');el.hidden=filterActive&&!active;
        el.innerHTML='<button class="num" title="Mute / enable" aria-label="Enable lane '+slot+'" aria-pressed="'+r.enabled+'">'+slot+'</button><button class="solo" title="Solo" aria-label="Solo lane '+slot+'" aria-pressed="'+r.solo+'">S</button><button class="path"><span></span><b></b></button><button class="cc" title="Isolate and send this CC">'+(r.midi?num(r.cc):'–')+'</button><button class="more" aria-label="Configure lane '+slot+'">›</button>';
        const path=el.querySelector('.path');
        path.firstChild.textContent=r.s===18?'CC in '+r.input:sources[r.s];
        path.lastChild.textContent=caption(r);
        path.title=caption(r)+' · '+display(r.d,r.lo)+' → '+display(r.d,r.hi);
        path.onclick=el.querySelector('.more').onclick=()=>configure(i);
        el.querySelector('.cc').onclick=()=>r.midi?learn(i):configure(i);
        el.querySelector('.num').onclick=()=>{
            if(r.s===17)return configure(i);
            r.enabled=!r.enabled;if(!r.enabled)r.solo=false;changed()
        };
        el.querySelector('.solo').onclick=()=>{
            if(r.s===17)return configure(i);
            r.enabled=true;r.solo=!r.solo;changed()
        };
        $('rows').append(el);
    });
    if(!count&&filterActive)$('rows').append('Choose Show all to enable a lane.');
}
function closeInspector(){
    editing=-1;$('inspect').hidden=true;$('inspect').replaceChildren();$('patchMain').hidden=false;
}
function inspect(title,body){
    $('patchMain').hidden=true;$('inspect').hidden=false;
    $('inspect').innerHTML='<div class="cap"><button id="backEdit">‹ Back</button><h2>'+title+'</h2><div class="spacer"></div></div>'+body;
    $('backEdit').onclick=closeInspector;
}
function configure(index,forced){
    if(editing===-2)closeInspector();
    editing=index;
    const r=rows[index],destination=forced??r.d;
    const choice=(id,arr,n)=>'<select id="'+id+'">'+opts(arr,n)+'</select>';
    const level=(id,label,v)=>'<label class="level">'+label+'<input type="range" id="'+id+'" min="0" max="1000" value="'+Math.round(v*1000)+'"><output id="'+id+'val"></output></label>';
    const modes=['continuous','switch','toggle'];
    inspect('Assign',`
      <div class="editform">
        <div class="pair"><label>Lane<select id="laneId">${opts(rows.map((_,i)=>num(i+1)),index)}</select></label><label>Gesture${choice('source',sources,forced!=null&&r.s===17?2:r.s)}</label></div>
        <div class="pair"><label>Destination${choice('groupFX',[...Motion.modules,'External MIDI'],destination===24?8:Motion.moduleFor(destination))}</label><label id="paraBlock">Parameter<select id="targetFX"></select></label><label id="nameBlock">Track / control<input id="extName" type="text" maxlength="32" placeholder="Vocal · Send A"></label></div>
        <div class="pair"><label>Behavior${choice('response',['Continuous','Press / release','Toggle'],modes.indexOf(r.mode))}</label><label>Curve${choice('curveShape',['Soft','Linear','Exponential'],[.5,1,2].indexOf(r.curve))}</label></div>
        <div id="rangeGroup">
        ${level('lo','Start',r.lo)}${level('hi','End',r.hi)}
        </div>
        <details id="advanced"><summary>Gesture limits &amp; MIDI</summary>
         ${level('minimum','Min',r.minimum)}${level('maximum','Max',r.maximum)}
         <div class="pair"><label>Out CC<input id="ccnum" type="number" min="0" max="119" value="${r.cc}"></label><label>Channel${choice('sendChannel',['Default',...Array.from({length:16},(_,i)=>i+1)],r.channel+1)}</label><label id="inputBlock">In CC<input id="inCC" type="number" min="0" max="119" value="${r.input}"></label></div>
        </details>
        <div class="checks"><label><input type="checkbox" id="caption" ${r.caption?'checked':''}> Caption</label><label><input type="checkbox" id="sendMidi" ${r.midi?'checked':''}> MIDI</label><button id="flip">⇄ Reverse</button></div>
        <div class="editend"><span id="ccmsg" role="status"></span><button class="hot" id="apply">Apply</button></div>
      </div>`);
    $('extName').value=r.label;
    const dest=()=>+$('targetFX').value;
    const read=id=>+$(id).value/1000;
    function update(){
        const d=dest(),other=rows.findIndex((x,k)=>x.d===d&&k!==index&&d!==24);
        for(const id of ['minimum','maximum','lo','hi']){
            $(id+'val').textContent=['lo','hi'].includes(id)?display(d,read(id)):percent(read(id));
        }
        $('ccmsg').textContent=other>=0?'Swaps targets with '+num(other+1):d===24?'CC '+$('ccnum').value+' · '+$('sendChannel').selectedOptions[0].text:targets[d];
    }
    function refreshDestination(){
        const g=+$('groupFX').value,ext=g===8;
        $('targetFX').replaceChildren(...(ext?[24]:Motion.indices[g]).map(d=>new Option(Motion.labels[d]||'MIDI',d,false,d===destination)));
        $('nameBlock').hidden=!ext;$('paraBlock').hidden=ext;
        if(ext)$('sendMidi').checked=true;
        if(ext)$('advanced').open=true;
        update()
    }
    $('laneId').onchange=()=>configure(+$('laneId').value,forced);
    $('source').onchange=()=>{
        const input=+$('source').value===18;
        $('inputBlock').hidden=!input;
        if(input){$('advanced').open=true;$('sendMidi').checked=false}
    };
    $('inputBlock').hidden=r.s!==18;
    $('groupFX').onchange=refreshDestination;
    $('response').onchange=()=>{
        const button=+$('response').value>0;
        $('curveShape').disabled=button;
        if(button){$('lo').value=0;$('hi').value=1000;update()}
    };
    $('curveShape').disabled=r.mode!=='continuous';
    for(const id of ['lo','hi','minimum','maximum','ccnum','sendChannel','targetFX'])$(id).oninput=update;
    $('targetFX').onchange=update;
    $('flip').onclick=()=>{[$('lo').value,$('hi').value]=[$('hi').value,$('lo').value];update()};
    $('apply').onclick=()=>{
        const d=dest(),s=+$('source').value;
        const next={...r,s,d,enabled:s!==17,solo:s!==17&&r.solo,minimum:read('minimum'),maximum:read('maximum'),lo:read('lo'),hi:read('hi'),
           cc:$('ccnum').valueAsNumber,input:$('inCC').valueAsNumber,channel:+$('sendChannel').value-1,midi:$('sendMidi').checked,
           mode:modes[+$('response').value],curve:[.5,1,2][+$('curveShape').value],label:$('extName').value.trim(),caption:$('caption').checked};
        if(next.maximum-next.minimum<.01){$('ccmsg').textContent='Min must be below Max';return}
        try{
            rows=Settings.cleanRows(rows.map((o,i)=>i===index?next:(d!==24&&o.d===d?{...o,d:r.d}:o)));
            bank=[];changed();notice('Lane '+num(index+1)+' · '+caption(next));
        }catch(e){$('ccmsg').textContent=e.message}
    };
    refreshDestination();
}
function refreshConsole(now){
    if(editing===-2)refreshCalibration(now);
}
renderRows();
