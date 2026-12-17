'use strict';
const midiInputValues = Array(120).fill(null);
let midiInput = null, oscEnabled = false, oscBusy = false;
let oscLast = [], oscAt = -Infinity, oscPath = '';
const oscAvailable = location.protocol === 'http:' && location.hostname === '127.0.0.1' &&
    location.port === '47963' && !native;
function updateConnectionLamp() {
    $('midi').classList.toggle('on', !!(port || midiInput || oscEnabled));
}
function connect(output) {
    const name = output?.name;
    if (output && midiInput && name === midiInput.name) {
        notice('Use separate MIDI buses for input and output.');
        return false;
    }
    if(port!==output&&port)endMomentary();
    port = output;
    sent = [];
    updateConnectionLamp();
    notice(port ? 'Output · ' + name : 'MIDI output off');
    return true;
}
function handleCC({ data }) {
    if (!data || data.length !== 3 || data[0] !== 176 + channel || data[1] >= 120)
        return;
    midiInputValues[data[1]] = data[2] / 127;
}
function setInput(input) {
    if (input && port && port.name === input.name)
        return false;
    if (midiInput)
        midiInput.onmidimessage = null;
    midiInput = input;
    midiInputValues.fill(null);
    if (input)
        input.onmidimessage = handleCC;
    updateConnectionLamp();
    return true;
}
function learn(i) {
    if (!port) {
        openMidi();
        return;
    }
    setHold(true);
    try {
        port.send([176 | Motion.rCh(rows[i],channel), rows[i].cc, 64]);
        notice('Sent CC ' + rows[i].cc + ' · Close Learn, then resume', 5500);
    }
    catch {
        connect(null);
    }
}
function midiOut(now) {
    if (held || (!port && !recording))
        return;
    Motion.send(rows, values, sent, channel, bytes => {
        if (port) {
            try {
                port.send(bytes);
            }
            catch {
                connect(null);
            }
        }
        if (recording)
            recording.events.push([now - recording.start, ...bytes]);
    });
}
function deviceMenu(id, list, device) {
    const element = $(id);
    element.replaceChildren(new Option('Disconnected', ''));
    for (const p of list.values())
        element.add(new Option(p.name || p.id, p.id));
    element.value = device?.id || '';
}
function refreshDevices() {
    if (port && (!access.outputs.has(port.id) || port.state !== 'connected'))
        connect(null);
    if (midiInput && (!access.inputs.has(midiInput.id) || midiInput.state !== 'connected'))
        setInput(null);
    if (!$('modal').open || !$('port'))
        return;
    deviceMenu('port', access.outputs, port);
    deviceMenu('midisrc', access.inputs, midiInput);
    $('enableMidi').hidden = true;
    $('midiinfo').textContent = access.outputs.size ? 'Click Hold before teaching a knob. Movement sends control changes too.' :
        'Create a virtual MIDI output first. On Mac use IAC. On Windows use a virtual loopback port.';
}
async function enableMidi() {
    try {
        if (!navigator.requestMIDIAccess)
            throw Error('MIDI unsupported');
        access = await navigator.requestMIDIAccess({ sysex: false });
        access.onstatechange = refreshDevices;
        refreshDevices();
    }
    catch {
        if ($('midiinfo'))
            $('midiinfo').textContent = 'MIDI is unavailable. Allow MIDI in desktop Chrome or Edge, or use Export MIDI.';
    }
}
function openMidi() {
    dialog('Connections', `
        <div class="line"><button id="studioGuide" class="hot">Studio One · Control Link</button></div>
        <div class="sectionLabel">Offline tracker</div>
        <p id="trackerStatus" role="status"></p>
        <div class="line"><button id="preparePack">Prepare offline file</button><button id="loadPack">Load file</button><button id="clearPack" hidden>Use online</button></div>
        <input type="file" id="trackerFile" accept=".gestalt-tracker" hidden>
        <div class="sectionLabel">MIDI routing</div>
        <p id="midiinfo">Choose a virtual output to reach a DAW. To use hardware knobs as sources, select a MIDI input and assign MIDI input on the desired lanes.</p>
        <div class="line"><button id="enableMidi">Enable MIDI devices</button></div>
        <div class="setting"><label for="port">Output</label><select id="port"><option>Disconnected</option></select></div>
        <div class="setting"><label for="midisrc">Input</label><select id="midisrc"><option>Disconnected</option></select></div>
        <div class="setting"><label for="chan">Channel</label><select id="chan">${opts(Array.from({ length: 16 }, (_, i) => i + 1), channel)}</select></div>
        <p>Use separate ports. In your DAW, activate MIDI Learn and select the target. Click the lane’s CC number here, exit Learn, then resume.</p>
        <div class="sectionLabel">Local OSC output</div>
        <p id="oscMsg">Use Start.py for OSC. Each active lane sends a float from 0 to 1 on /gestalt/1 through /gestalt/6.</p>
        <div class="setting" id="oscGroup" hidden><label for="oscEnabled">Send OSC</label><input type="checkbox" id="oscEnabled"></div>
        <div class="line"><button id="mhold">Hold motion</button><button id="done" class="hot">Done</button></div>`);
    setupTrackerPack();
    $('studioGuide').onclick=studioGuide;
    $('done').onclick = () => $('modal').close();
    $('mhold').onclick = () => { setHold(true); $('modal').close(); };
    $('enableMidi').onclick = enableMidi;
    if (access)
        refreshDevices();
    const conflict = () => {
        refreshDevices();
        $('midiinfo').textContent = 'Choose a different port to prevent MIDI feedback.';
    };
    $('port').onchange = e => { if (access && !connect(access.outputs.get(e.target.value) || null))
        conflict(); };
    $('midisrc').onchange = e => { if (access && !setInput(access.inputs.get(e.target.value) || null))
        conflict(); };
    $('chan').onchange = e => { endMomentary(); channel = +e.target.value; midiInputValues.fill(null); sent = []; save(); };
    if (oscAvailable)
        fetch('/session', { cache: 'no-store' }).then(r => r.json()).then(config => {
            if (!$('oscMsg') || !/^\/osc\/[a-f0-9]{32}$/.test(config.path))
                return;
            oscPath = config.path;
            $('oscGroup').hidden = false;
            $('oscMsg').textContent = '127.0.0.1 · UDP ' + config.port + ' · /gestalt/1 to /gestalt/6 · float 0–1';
            $('oscEnabled').checked = oscEnabled;
            $('oscEnabled').onchange = e => { oscEnabled = e.target.checked; oscLast = []; updateConnectionLamp(); };
        }).catch(() => { });
}
$('midi').onclick = openMidi;
async function oscOutput(now) {
    if (!oscEnabled || !oscPath || held || oscBusy || now - oscAt < 30)
        return;
    const packet = values.map((v, i) => v == null || !Motion.active(rows, i) ? null : Math.round(10000 * v) / 10000);
    if (packet.every((v, i) => v === oscLast[i]) && now - oscAt < 500)
        return;
    oscLast = packet;
    oscAt = now;
    oscBusy = true;
    try {
        const response = await fetch(oscPath, { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(packet), signal: AbortSignal.timeout(800) });
        if (!response.ok)
            throw Error();
    }
    catch {
        oscEnabled = false;
        updateConnectionLamp();
        notice('OSC stopped · Check the local launcher');
        if ($('oscEnabled'))
            $('oscEnabled').checked = false;
    }
    finally {
        oscBusy = false;
    }
}

function studioGuide(){
    if(recorder||transport==='write'){notice('Stop recording to start pairing.');return}
    setHold(true);
    dialog('Studio One / Studio Pro',`
       <p id="studioPort"></p>
       <div class="sectionLabel">01 / Device</div>
       <p>Add a New Keyboard and set Receive From to Gestalt’s virtual MIDI bus. Leave Send To empty. In the mixer, open External, double-click the device and enable MIDI Learn.</p>
       <div class="sectionLabel">02 / Identify each control</div>
       <p>Live output is on hold. Click each lane once, then exit MIDI Learn. Use Knob for continuous values, Press/Release for a gate, and On/Off for a toggle.</p>
       <div id="pairSlots"></div>
       <div class="sectionLabel">03 / Link tracks</div>
       <p>For fixed targets, turn off Focus for this device. Move the destination on any track, send its CC below, then press Alt/Option + M in Studio One. Repeat for each target. Check the assignments before enabling automation.</p>
       <p id="testResult" role="status">Test sends can change existing assignments. Keep automation writing off.</p>
       <div class="line"><button id="changePort">Ports</button><button id="saveMap">Export map</button><button id="returnMain" class="hot">Done · stay held</button></div>`);
    $('studioPort').textContent=port?'Output  /  '+port.name:'Choose an output in Ports before pairing. You can still export a routing sheet.';
    rows.forEach((r,i)=>{
        const item=document.createElement('button');
        const kind=r.mode==='continuous'?'Knob':r.mode==='toggle'?'On/off':'Press/release';
        item.textContent=num(i+1)+'   '+sources[r.s]+'   →   '+caption(r)+'   ·   Ch '+(1+Motion.rCh(r,channel))+'   CC '+r.cc+'   /   '+kind;
        item.disabled=!port||!r.midi||!Motion.active(rows,i);
        let high=false;
        item.onclick=()=>{
            if(!port)return;
            const status=176|Motion.rCh(r,channel);
            try{
                if(r.mode==='continuous')port.send([status,r.cc,64]);
                else if(r.mode==='toggle'){high=!high;port.send([status,r.cc,high?127:0])}
                else{port.send([status,r.cc,127]);port.send([status,r.cc,0],performance.now()+120)}
                $('testResult').textContent='Sent CC '+r.cc+'. Confirm the assignment in the DAW.';
                item.classList.add('active')
            }catch{connect(null);$('testResult').textContent='Output unavailable. Reconnect in Ports.'}
        };
        $('pairSlots').append(item);
    });
    $('changePort').onclick=openMidi;
    $('returnMain').onclick=()=>$('modal').close();
    $('saveMap').onclick=()=>{
        const lines=rows.map((r,i)=>[num(i+1),Motion.active(rows,i)&&r.midi?'ON':'OFF',sources[r.s],caption(r),1+Motion.rCh(r,channel),r.cc,r.mode,Math.round(r.lo*127),Math.round(r.hi*127)].join('   |   '));
        download(['Gestalt / Studio One     '+libraryEntry(sceneNo).name,'Lane   |   Send   |   Gesture   |   Target   |   Ch   |   CC   |   Mode   |   Start   |   End',...lines].join('\n'),'text/plain','control-link.txt')
    };
}

let preparingPack=false,refreshTrackerStatus=null;
function setupTrackerPack(){
    const label=$('trackerStatus'),prepare=$('preparePack'),load=$('loadPack'),clear=$('clearPack'),picker=$('trackerFile');
    const canChange=()=>mode==='idle'&&!recorder&&!rendering&&transport==='idle';
    function update(message){
        prepare.disabled=load.disabled=clear.disabled=!canChange()||preparingPack;
        clear.hidden=!TrackerPack.urls;
        label.textContent=message||(!canChange()?'Stop camera and playback to change the tracker.':preparingPack?'Preparing offline tracker…':TrackerPack.urls?'Offline tracker verified · Ready for this tab.':'Prepare once online (18 MB). Load the file in each new tab before going offline.');
    }
    refreshTrackerStatus=update;
    async function activate(file){
        if(!canChange()||preparingPack)return;
        preparingPack=true;update('Verifying tracker…');
        let message='';
        try{
            const pack=file||await TrackerPack.prepare(update);
            if(!canChange())throw Error('Stop the camera before loading the tracker.');
            tracker?.close();tracker=null;
            await TrackerPack.install(pack);
            if(!file)download(pack,'application/octet-stream','gestalt-tracker');
            notice('Offline tracker verified · Start camera');
        }catch(e){message=e.message;notice('Offline tracker unavailable · Check Connect',6000)}
        finally{
            preparingPack=false;
            refreshTrackerStatus(message);
        }
    }
    update();
    prepare.onclick=()=>activate(null);
    load.onclick=()=>picker.click();
    picker.onchange=()=>{const f=picker.files[0];picker.value='';if(f)activate(f)};
    clear.onclick=()=>{if(!canChange()||preparingPack)return;tracker?.close();tracker=null;TrackerPack.clear();update()};
}
