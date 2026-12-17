'use strict';
$('rec').onclick = () => {
    if (recording) {
        for(const bytes of LiveControl.released(lastRows,values,lastChannel))
            recording.events.push([clock()-recording.start,...bytes]);
        const { events, start } = recording;
        recording = null;
        if (events.length) {
            const url = URL.createObjectURL(new Blob([Motion.midi(events, clock() - start)], { type: 'audio/midi' }));
            const a = document.createElement('a');
            a.href = url;
            a.download = 'Gestalt-' + new Date().toISOString().slice(0, 19).replace(/:/g, '-') + '.mid';
            document.body.append(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 5000);
            notice('Saved ' + events.length + ' CC messages');
        }
        else
            notice('No motion recorded');
        $('rec').innerHTML = '<i></i>Record MIDI';
        $('rec').classList.remove('on');
    }
    else {
        sent = [];
        recording = { events: [], start: clock() };
        $('rec').classList.add('on');
        notice('Recording gestures · Click again to save');
    }
};
let preference = 'Auto', generation = 0, meanLatency = 0, requestedAt = 0;
let lastActive = 0, retryTimer = 0;
// Keep the inference cadence independent of the DAW/control clock. A busy
// worker accepts no second frame. On completion, fill the next available slot.
function requestFrame(now) {
    if (held || transport === 'read' || !tracker || !['live', 'video'].includes(mode) ||
        video.readyState < 2 || video.currentTime === frameTime)
        return;
    const interval = Math.max(1000 / rates[speedMode], now - lastActive > 1800 ? 160 : 0, speedMode === 0 ? meanLatency * 1.55 : 0);
    if (now - requestedAt < interval - 1)
        return;
    const previous = requestedAt;
    requestedAt = now;
    try {
        if (tracker.request(video, now, generation, [384, 512, 768][speedMode]))
            frameTime = video.currentTime;
        else
            requestedAt = previous;
    }
    catch (e) {
        console.warn(e);
        stopCamera();
        notice('Tracker stopped. Restart the camera.', 6000);
    }
}
const cameraLabel = $('cam').innerHTML;
const rates = [15, 20, 30];
let speedMode = 1;
const namesMode = ['Eco 15', 'Live 20', 'Fine 30'];
$('quality').onclick = () => {
    speedMode = (speedMode + 1) % 3;
    $('quality').textContent = namesMode[speedMode];
    setClock();
    const track = stream?.getVideoTracks()[0];
    if (track)
        track.applyConstraints({ frameRate: { ideal: speedMode === 0 ? 15 : 30 }, width: { ideal: [640, 1280, 1920][speedMode] } }).catch(() => { });
    notice(['Eco · 15 fps, simplified display', 'Live · 20 fps, balanced tracking', 'Fine · 30 fps, higher load'][speedMode]);
};
function stopCamera(next = 'idle') {
    endMomentary();
    if (transport === 'write' && (mode === 'live' || mode === 'video'))
        finishTake();
    if (recorder)
        endMovie();
    clearTimeout(retryTimer);
    generation++;
    visualQueue.length = previews.length = 0;
    previewTime = -1;
    sourceFile = null;
    lastMotion = -1;
    lastCaptured = -1;
    meanLatency = 0;
    requestedAt = 0;
    lastActive = clock();
    if (stream) {
        for (const track of stream.getTracks())
            track.stop();
        stream = null;
    }
    video.onended = null;
    video.onerror = null;
    if (videoURL) {
        video.pause();
        video.removeAttribute('src');
        URL.revokeObjectURL(videoURL);
        videoURL = null;
        video.load();
    }
    video.srcObject = null;
    mode = next;
    hands = [null, null];
    data = raw = features(hands);
    values = [];
    frameTime = -1;
    fps = 0;
    frames = 0;
    historyHands = [];
    bank = [];
    sent = [];
    setHold(false);
    $('cam').innerHTML = cameraLabel;
    $('cam').disabled = false;
}
async function startCamera(file = null, writeFile = false) {
    if(preparingPack){notice('Finishing offline tracker preparation…');return}
    if (mode === 'loading' || rendering || transport === 'read')
        return;
    if ((stream || videoURL) && !file) {
        stopCamera();
        return;
    }
    if (!file && !navigator.mediaDevices?.getUserMedia) {
        notice('Camera needs HTTPS or localhost in Chrome or Edge.', 8500);
        return;
    }
    stopCamera('loading');
    $('cam').disabled = true;
    $('cam').textContent = 'Loading…';
    notice('Loading local hand tracker…', 30000);
    try {
        if (!tracker) {
            tracker = await createTracker(preference, capture, e => {
                console.warn(e);
                tracker?.close();
                tracker = null;
                preference = 'CPU';
                stopCamera();
                notice('Tracking stopped · Restart camera for CPU fallback.', 6500);
            });
        }
        if (file) {
            sourceFile = file;
            mirrorVideo = false;
            videoURL = URL.createObjectURL(file);
            video.src = videoURL;
            video.muted = true;
            await video.play();
            video.onended = () => { if (transport === 'write')
                finishTake(); stopCamera(); notice('Video finished'); };
            video.onerror = () => { stopCamera(); notice('Video decoding stopped'); };
            frameEpoch = clock();
            mode = 'video';
            if (writeFile && transport === 'idle')
                $('write').click();
            $('cam').disabled = false;
            $('cam').textContent = 'Stop video input';
            notice('Tracking video · ' + file.name.slice(0, 25));
            return;
        }
        mirrorVideo = true;
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: [640, 1280, 1920][speedMode] }, height: { ideal: [360, 720, 1080][speedMode] }, frameRate: { ideal: speedMode === 0 ? 15 : 30 }, facingMode: 'user' }, audio: false });
        video.srcObject = stream;
        await video.play();
        stream.getVideoTracks()[0].onended = () => stopCamera();
        frameEpoch = clock();
        mode = 'live';
        $('cam').disabled = false;
        $('cam').textContent = 'Stop camera';
        notice('Camera on · Show one or two hands');
    }
    catch (e) {
        const msg = tracker ? (file ? 'Cannot decode video. Try H.264 or WebM.' : 'Check camera permission and device availability.') : TrackerPack.urls?'Offline tracker could not start. Try CPU or Connect → Use online.':'Unable to load MediaPipe. Check internet access or load a tracker file in Connect.';
        stopCamera();
        notice(msg, 11000);
        console.warn(e);
    }
}
$('cam').onclick = () => startCamera();
function capture({ result, aspect, time, id }) {
    if (id !== generation || held || transport === 'read')
        return;
    const now = clock();
    lastMotion = now;
    lastCaptured = time;
    meanLatency = meanLatency ? .85 * meanLatency + .15 * (now - time) : now - time;
    const candidates = result.landmarks.map((landmarks, i) => {
        const handed = (result.handedness || result.handednesses)?.[i]?.[0];
        // MediaPipe assumes mirrored input. The source video itself is unmirrored.
        const side = handed?.categoryName === 'Right' ? 0 : 1;
        return { p: landmarks.map(v => ({ x: 1 - v.x, y: v.y, z: v.z })), xyz: result.worldLandmarks?.[i], aspect, side: mirrorLabels ? 1 - side : side, score: handed?.score || .5 };
    });
    hands = Motion.assign(candidates, historyHands, now);
    if (candidates.length)
        lastActive = now;
    frames++;
    clearTimeout(retryTimer);
    if (tracker?.worker) {
        const interval = Math.max(1000 / rates[speedMode], now - lastActive > 1800 ? 160 : 0, speedMode === 0 ? meanLatency * 1.55 : 0);
        retryTimer = setTimeout(() => requestFrame(clock()), Math.max(0, Math.ceil(interval - (now - time))));
    }
    if (now - frameEpoch >= 1000) {
        fps = Math.min(99, Math.round(frames * 1000 / (now - frameEpoch)));
        frames = 0;
        frameEpoch = now;
    }
}
const field = $('stage');
$('startLive').onclick = () => startCamera();
$('openLocal').onclick = () => chooseVideo(false);
$('hearPulse').onclick=async()=>{
    if(armed||transport!=='idle'){notice('Unlink FX and stop playback before the synth demo');return}
    choose(presets.findIndex(([name])=>name==='Tremolo · Pulse'));
    if(held)setHold(false);
    try{
        if(!audio.playing){await audio.play(loaded);playButton()}
        audio.set(current,fxOn);
        notice('Pulse · Open right hand for depth, twist for speed',6000);
        selectedFX=1;
        switchPage('sounds');
    }catch{notice('Press Play synth to hear Tremolo')}
};
let lastGood = 0;
async function bridge(now, mapped) {
    if (!native || pending || now - packetTime < (armed && !held ? 28 : 185))
        return;
    pending = true;
    packetTime = now;
    const sending = armed && !held;
    const rack=sending?fullRack:null;
    const active=current.map((v,i)=>{
        if(rack)return Math.round(10000*rack.knobs[i]);
        const owns=sending&&pickup.accepts(i,mapped[i],transport==='read'||i===21||
            (mapped[i]!=null&&rows.some(r=>r.d===i&&r.mode!=='continuous')));
        return sending&&(owns||now<manualUntil[i])?Math.round(10000*v):-1;
    });
    const flags=fxOn.map((x,i)=>rack?+rack.fxOn[i]:sending&&now<manualUntil[i+Motion.external]?+x:-1);
    const metrics = [0, 5, 6, 1, 2].map(i => data.f[i] == null ? -1 : Math.round(data.f[i] * 10000));
    try {
        const res = await fetch('motion?' + [...active, ...flags, ...metrics].join(','), { method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(800) });
        if (!res.ok)
            throw Error();
        lastGood = clock();
        if(rack&&rack===fullRack){
            if(!rack.until)rack.until=lastGood+175;
            if(lastGood>=rack.until){
                fullRack=null;pickup.reset();manualUntil.fill(0);
                if(rack.restore)Instance.setArmed(false);
                notice(rack.restore?'Previous rack restored · Unlinked':'Rack applied · Move a lane to take control');
            }
        }
    }
    catch {
        if (clock() - lastGood > 1400) {
            if(armed)Instance.setArmed(false);
            notice('Plug-in disconnected · Reopen from DAW', 3000);
        }
    }
    finally {
        pending = false;
    }
}
function updateInfo(now) {
    const n = hands.filter(Boolean).length;
    $('count').textContent = num(n) + (n === 1 ? ' HAND' : ' HANDS');
    $('mode').textContent = held ? 'HOLD' : transport === 'read' ? 'READ' : mode.toUpperCase();
    $('signal').classList.toggle('live', (mode === 'live' || mode === 'video') && n > 0);
    $('welcome').hidden = mode !== 'idle' || transport === 'read';
    $('instr').textContent = transport === 'read' && !footage.blob && !reviewURL ? 'CURVES ONLY' : mode === 'loading' ? 'LOADING TRACKER' : mode === 'live' && !n ? 'SHOW ONE OR BOTH HANDS' : '';
    if (recorder && now - videoStarted > (recorder.withTake ? Poses.LIMIT : 600000))
        endMovie();
    if (now >= noticeUntil)
        $('status').textContent = transport === 'read' ? 'Reading take' : mode === 'video' ? (tracker?.backend || 'Video') + ' · ' + fps + ' fps · ' + Math.round(meanLatency) + ' ms' : held ? 'Motion paused' : mode === 'live' ? (n === 0 ? 'No hands · Last values held' : (tracker?.backend || 'Local') + ' · ' + fps + ' fps · ' + Math.round(meanLatency) + ' ms') : mode === 'idle' ? 'Camera off' : 'Loading…';
    if (recording) {
        $('rec').innerHTML = '<i></i>Save MIDI · ' + Math.floor((now - recording.start) / 1000) + 's';
        if (now - recording.start > 1800000)
            $('rec').click();
    }
}
let scheduler = null, clockId = 0, lastVisual = -100, lastView = -100;
function setClock() {
    if (scheduler)
        scheduler.terminate();
    clearInterval(clockId);
    const dt = 1000 / rates[speedMode];
    try {
        // One outstanding tick at a time. Webcam inference can never queue a backlog.
        const url = URL.createObjectURL(new Blob(["let busy=false;onmessage=e=>{if(e.data===0){busy=false;return}setInterval(()=>{if(!busy){busy=true;postMessage(1)}},e.data)}"], { type: 'text/javascript' }));
        const worker = new Worker(url);
        scheduler = worker;
        URL.revokeObjectURL(url);
        worker.onmessage = () => { try {
            loop(clock());
        }
        finally {
            worker.postMessage(0);
        } };
        worker.onerror = () => { worker.terminate(); clearInterval(clockId); clockId = setInterval(() => loop(clock()), dt); };
        worker.postMessage(dt);
    }
    catch {
        clockId = setInterval(() => loop(clock()), dt);
    }
}
function loop(now) {
    if (!held) {
        if (transport === 'read') {
            hands = [null, null];
        }
        else
            requestFrame(now);
        if (!['live', 'video'].includes(mode) || now - lastMotion > 380)
            hands = [null, null];
        raw = features(hands, cal);
        data = { ...raw, f: Motion.smooth(bank, raw.f, now, ms) };
        if (transport === 'read') {
            const state = Poses.sample(poseFrames, pos);
            if (state) {
                hands = state.hands;
                data = state.data;
            }
        }
        if (transport !== 'read' && ['live', 'video'].includes(mode) &&
            (lastMotion !== visualQueue.at(-1)?.id || (!hands.some(Boolean) && visualQueue.at(-1)?.h.some(Boolean)))) {
            const p = Poses.pack(hands.some(Boolean) ? lastCaptured : now, hands, data);
            p.id = lastMotion;
            visualQueue.push(p);
            if (visualQueue.length > 12)
                visualQueue.shift();
        }
        const calibrating = typeof editing !== 'undefined' && editing === -2 && transport === 'idle';
        const out = calibrating ? {values:rows.map(()=>null)} : Motion.map(rows, data.f, midiInputValues, switchStates);
        // A lost hand releases momentary gates while continuous values stop sending.
        for(let i=0;i<rows.length;i++){
            if(out.values[i]==null&&Motion.active(rows,i)&&rows[i].mode==='switch'&&switchStates[i]?.down){
                out.values[i]=rows[i].lo;switchStates[i].down=false;
            }
        }
        values = timelineTick(now, out.values);
        lastRows=rows;lastChannel=channel;
        if (transport === 'read')
            values = values.map((v, i) => Motion.active(rows, i) ? v : null);
        values.forEach((v, i) => { const dest = rows[i].d; if (v != null && drag !== dest && dest < Motion.external)
            knobs[dest] = v; });
        current = knobs.slice();
        midiOut(now);
        oscOutput(now);
    }
    if (!data.f)
        return;
    if (mode === 'idle' && transport === 'idle' && !recording && !recorder && !audio.playing && !armed && now - lastView < 140)
        return;
    const active = Array(Motion.external).fill(null);
    values.forEach((v, i) => { if (rows[i].d < Motion.external)
        active[rows[i].d] = v; });
    bridge(now, active);
    if (audio.playing)
        audio.set(current, fxOn);
    if ($('modal').classList.contains('cinema'))return;
    if (document.hidden && !recorder && now - lastView < 450)
        return;
    if (document.hidden && recorder)
        paintDisplay(now);
    if (now - lastView < (recorder ? 110 : 65))
        return;
    lastView = now;
    plot();
    [1, 5, 0, 6, 2].forEach((i, k) => {
        const v = data.f[i], angle = k === 1 || k === 3, deg = Math.round((v - .5) * 180);
        $('v' + k).textContent = v == null ? '—' : angle ? (deg > 0 ? '+' : '') + deg + '°' : percent(v);
        const b = $('bar' + k);
        b.style.left = angle ? percent(Math.min(.5, v)) : '0';
        b.style.width = v == null ? '0' : percent(angle ? Math.abs(.5 - v) : v);
    });
    rows.forEach((r, i) => $('r' + i).style.setProperty('--fraction', String(Motion.active(rows, i) ? values[i] || 0 : 0)));
    refreshConsole(now); paintRack();
    if (now - lastInfo >= 140) {
        updateInfo(now);
        lastInfo = now;
    }
}
window.addEventListener('pagehide', () => { if(armed)Instance.setArmed(false); scheduler?.terminate(); clearInterval(clockId); endMovie(); stopCamera(); audio.stop(); tracker?.close(); tracker = null; save(); });
window.addEventListener('pageshow', e => { if (e.persisted)
    setClock(); });
void Instance.start();
setClock();
loop(clock());
requestAnimationFrame(displayTick);
