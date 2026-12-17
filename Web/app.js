'use strict';
const $ = id => document.getElementById(id), video = document.querySelector('video'), audio = new Sound();
const { clip, scene, features, presets, sources, targets } = Motion, clock = () => performance.now();
const defaults=Motion.initial.slice();
const switchStates=[];
let knobs=defaults.slice(),fxOn=Array(8).fill(true),rows=scene(12),sceneNo=12,ms=55,channel=0,cal={},mirrorLabels=false,mirrorVideo=true;
const native = /^\/[a-f0-9]{32}\/index\.html$/.test(location.pathname) && location.hostname === '127.0.0.1';
const storageKey = 'gestalt-v1' + (native ? '-bridge' : '');
let held = false, mode = 'idle', bank = [], historyHands = [], frameTime = -1, hands = [null, null], raw = {}, data = {}, values = [], current = knobs.slice(), drag = -1;
let tracker = null, stream = null, access = null, port = null, sent = [], recording = null, armed = false, pending = false, packetTime = 0;
let fps = 0, frames = 0, frameEpoch = clock(), lastInfo = 0, lastMotion = -1, noticeUntil = 0, holdAt = 0;
const num = x => String(x).padStart(2, '0'), percent = x => Math.round(x * 100) + '%';
const opts = (array, sel) => array.map((a, i) => '<option value="' + i + '" ' + (sel === i ? 'selected' : '') + '>' + a + '</option>').join('');
function notice(txt, ms = 3200) { $('status').textContent = txt; noticeUntil = clock() + ms; }
function dialog(title, html) { $('heading').textContent = title; $('body').innerHTML = html; if (!$('modal').open)
    $('modal').showModal(); }
$('close').onclick = () => $('modal').close();
$('modal').addEventListener('click', e => { if (e.target === $('modal')) {
    const b = e.target.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
        e.target.close();
} });
const pickup=new LiveControl.Pickup();
function endMomentary(){
    // Flush the previous routing before a preset, mute or port change.
    fullRack=null;
    const timestamp=clock();
    for(const event of LiveControl.released(lastRows,values,lastChannel)){
        if(port)try{port.send(event)}catch{ /* Device removed. */ }
        if(recording)recording.events.push([timestamp-recording.start,...event]);
    }
    for(let i=0;i<lastRows.length;i++){
        const r=lastRows[i];
        if(r.mode!=='switch')continue;
        if(r.d<Motion.external&&values[i]!=null)knobs[r.d]=current[r.d]=r.lo;
        if(switchStates[i])switchStates[i].down=false;
        if(i<values.length)values[i]=null;
    }
    if(audio.playing)audio.set(current,fxOn);
    lastRows=[];
    pickup.reset();
    manualUntil.fill(0);
    sent=[];
}
let lastRows=[],lastChannel=0;
function setHold(next) {
    if (held === next)
        return;
    if (next && transport !== 'idle')
        finishTake();
    if(next)endMomentary();
    held = next;
    if (mode === 'video') {
        if (held)
            video.pause();
        else
            video.play().catch(() => { });
    }
    if (held)
        holdAt = clock();
    else {
        bank = [];
        sent = [];
        lastMotion = -1;
    }
    $('hold').classList.toggle('active', held);
    $('hold').textContent = held ? '▶  RESUME' : 'Ⅱ  HOLD';
    $('hold').setAttribute('aria-pressed', String(held));
}
$('hold').onclick = () => setHold(!held);
window.addEventListener('keydown', e => { if (e.code === 'Space' && !e.repeat && !$('modal').open && !['BUTTON', 'SELECT', 'INPUT'].includes(e.target.tagName)) {
    e.preventDefault();
    setHold(!held);
} });
$('full').onclick = async () => { try {
    if (document.fullscreenElement)
        await document.exitFullscreen();
    else
        await document.querySelector('.scope').requestFullscreen();
}
catch {
    notice('Full screen unavailable');
} };
$('help').onclick = () => dialog('Play Gestalt', '<p><b>Start with sound.</b> Press Play synth or loop a local audio file. Choose Start camera or Open video. Choose your look above the picture. Use Calibrate to teach Gestalt your comfortable fist and open hand. Clean hides the overlay.</p><p><b>Perform.</b> Start camera loads MediaPipe and the hand model online unless you load a verified file in Connect. Tracking runs here. Camera preview is mirrored. File playback keeps the original orientation. Keep your palms in view. Twist like a clock hand, turn the palm edge-on or pinch thumb and index. Reach uses apparent palm size.</p><p><b>Route.</b> Pick a gesture and destination. Click a lane number to mute it. Open a row to set the input range, target and MIDI channel. Right-click any knob to assign it. Hold pauses gestures. Choose Show on video in lane settings to add its caption. Drag a knob vertically to take manual control and mute its lane. Double-click a knob to reset it.</p><p><b>Limit controls.</b> Select S to solo one or more lanes. Active only hides every paused lane. Use the save icon next to the preset to store, load or share your mapping.</p><p><b>Connect.</b> Choose a virtual port in Connect. Select a knob in your DAW’s MIDI Learn mode, then click its CC number here. Record MIDI downloads a take even without a port. In the plug-in companion, use Link FX to send performance data into the current instance.</p>');
const tuning = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M1 5h4m3 0h7M1 11h7m3 0h4"/><circle cx="6.5" cy="5" r="1.6"/><circle cx="9.5" cy="11" r="1.6"/></svg>';
function range(id, unit) { const el = $(id); el.style.setProperty('--p', percent((+el.value - el.min) / (el.max - el.min))); if ($(id + 'val'))
    $(id + 'val').textContent = el.value + unit; }
$('smooth').value = ms;
range('smooth', ' ms');
$('smooth').oninput = e => { ms = +e.target.value; range('smooth', ' ms'); save(); };
$('reads').innerHTML = ['L · OPEN', 'L · TWIST', 'SPAN', 'R · TWIST', 'R · OPEN'].map((name, i) => '<div class="read"><label>' + name + '</label><b id="v' + i + '">—</b><div class="meter"><div id="bar' + i + '"></div></div></div>').join('');
const display=Motion.format;
const manualUntil=Array(32).fill(0);
let loaded = null;
function playButton() { $('play').innerHTML = audio.playing ? '<span>■</span> Stop audio' : loaded ? '<span>▶</span> Play file' : '<span>▶</span> Play synth'; $('load').textContent = loaded ? '× Unload' : '＋ Audio file'; }
$('play').onclick = async () => { try {
    if (audio.playing)
        audio.stop();
    else
        await audio.play(loaded);
    playButton();
}
catch (e) {
    notice('Audio failed · ' + e.message);
} };
$('load').onclick = () => { if (loaded) {
    audio.stop();
    loaded = null;
    playButton();
}
else
    $('audiofile').click(); };
$('audiofile').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file)
        return;
    e.target.value = '';
    if (file.size > 64000000) {
        notice('Choose a shorter audio clip under 64 MB.');
        return;
    }
    try {
        await audio.prepare();
        loaded = await audio.ctx.decodeAudioData(await file.arrayBuffer());
        await audio.play(loaded);
        playButton();
        notice(file.name.slice(0, 40));
    }
    catch {
        notice('Cannot decode file. Try a WAV or MP3.');
    }
};
