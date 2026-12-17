'use strict';
// The host stores the active routing, never a live link or device permission.
// Profiles are kept separate from each browser origin's personal preset library.
const Instance = (() => {
    let ready=!native, saving=false, queued='', saved='', undo=null;
    const link=$('link'), rack=$('rackPush');
    const request=async(path,options={})=>{
        const reply=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(1800),...options});
        if(!reply.ok)throw Error('Controller unavailable');
        return reply.text();
    };
    async function flush(){
        if(saving||!queued)return;
        saving=true;
        const body=queued;
        queued='';
        try{
            await request('profile',{method:'POST',body,keepalive:true});
            saved=body;
        }catch{
            notice('Routing sync failed · Export JSON before closing',6000);
        }finally{
            saving=false;
            if(queued)void flush();
        }
    }
    function persist(active){
        if(!native||!ready)return;
        const value=encodeURIComponent(JSON.stringify({version:1,active,cal,mirrorLabels}));
        if(value.length>32768){notice('Profile too large · Export JSON');return}
        if(value!==saved||saving){queued=value;void flush()}
    }
    function setArmed(active){
        endMomentary();
        armed=active;
        link.classList.toggle('active',armed);
        link.textContent=armed?'Unlink FX':'Link FX';
        rack.hidden=!armed;
        if(!armed)undo=null;
        notice(armed?'Linked · Move a mapped lane to take control':'Released DAW controls');
    }
    function openRack(){
        if(held||transport!=='idle'){notice('Resume and finish playback before applying a rack.');return}
        dialog('Send rack to this instance',`<div id="rackAction">
          <p>Apply all 24 knobs and eight switches once. End any pinch and stop host automation writing first. The host keeps its tempo divisions.</p>
          <p>Undo restores the previous rack and disconnects gesture control.</p>
          <div class="line"><button id="cancelRack">Cancel</button><button id="undoRack" ${undo?'':'disabled'}>Undo rack</button><button class="hot" id="sendRack">Apply entire rack</button></div></div>`);
        $('cancelRack').onclick=()=>$('modal').close();
        async function push(restore){
            const send=$('sendRack'),back=$('undoRack');
            send.disabled=back.disabled=true;
            try{
                const previous=LiveControl.readRack(await request('rack'));
                if(!armed||held||!$('modal').open||send!==$('sendRack'))return;
                const next=restore?undo:{knobs:LiveControl.idleRack(rows,knobs),fxOn:fxOn.slice()};
                if(!next)return;
                undo=restore?null:previous;
                // Keep the full snapshot on the wire for multiple host timer ticks.
                fullRack={...next,restore,until:0};
                $('modal').close();
            }catch{
                notice('Unable to read rack · Reopen from DAW');
                $('modal').close();
            }
        }
        $('sendRack').onclick=()=>push(false);
        $('undoRack').onclick=()=>push(true);
    }
    async function start(){
        if(!native)return;
        link.hidden=false;
        link.disabled=true;
        link.onclick=()=>setArmed(!armed);
        rack.onclick=openRack;
        const main=document.querySelector('main');
        main.inert=true;
        try{
            const raw=await request('profile');
            if(raw){
                const state=JSON.parse(decodeURIComponent(raw));
                if(state.version!==1)throw Error('Unknown profile');
                const p=Settings.read(state.active);
                let index=presets.findIndex(([name])=>name===p.name);
                if(index<0){personal=[p];index=factoryCount}
                sceneNo=index;
                applyPreset(p);
                cal=Settings.validCalibration(state.cal);
                mirrorLabels=state.mirrorLabels===true;
                sceneMenu();renderRows();showLanes();paintRack();
                saved=raw;
                notice('Session restored · Link FX when ready',4500);
            }else notice('Play your track · Start camera, then Link FX',6000);
            ready=true;
            link.disabled=false;
        }catch{
            notice('Cannot load session · Reopen controller from the plug-in',8500);
        }finally{main.inert=false}
    }
    return {start,persist,setArmed};
})();
let fullRack=null;
