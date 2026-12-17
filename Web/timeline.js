'use strict';
let framesCC = [], transport = 'idle', pos = 0, epoch = 0, undoData = null, prevPoint = null;
const duration = () => framesCC.at(-1)?.[0] || 0;
let poseFrames = [], undoPoses = null, trackedTime = -1;
const visualQueue = [];
let sourceFile = null, lastCaptured = -1, autoWriteFile = false;
let footage = { blob: null, offset: 0, mirror: false }, undoFootage = null;
function loadReview() {
    setReview(footage.blob);
}
function chooseVideo(writeFile) {
    if (transport !== 'idle' || mode === 'loading') {
        notice('Stop the take or wait for loading first.');
        return;
    }
    autoWriteFile = writeFile;
    $('vidfile').click();
}
const curve = $('curve');
const review = document.createElement('video');
review.muted = true;
review.playsInline = true;
review.preload = 'auto';
let reviewURL = '', reviewTake = null;
function setReview(clip) {
    review.pause();
    if (reviewURL)
        URL.revokeObjectURL(reviewURL);
    reviewURL = '';
    reviewTake = null;
    review.removeAttribute('src');
    if (clip) {
        reviewURL = URL.createObjectURL(clip);
        review.src = reviewURL;
        reviewTake = framesCC;
    }
}
function playReview() {
    if (!reviewURL || reviewTake !== framesCC)
        return;
    review.currentTime = footage.blob ? footage.offset : 0;
    review.play().catch(() => { });
}
function drawReview(canvas) {
    if (!reviewURL || reviewTake !== framesCC || review.readyState < 2)
        return false;
    if (footage.blob) {
        // Interpolate the pose and captions from the video clock, independent of MIDI.
        const ms=clip((review.currentTime-footage.offset)*1000,0,duration());
        Overlay.draw(canvas, review, Poses.sample(poseFrames, ms), Take.read(framesCC, ms, rows), rows, current, fxOn, ms, $('look').value, footage.mirror);
        return true;
    }
    Overlay.draw(canvas, review, null);
    return true;
}
function download(data, type, ext) {
    const url = URL.createObjectURL(new Blob([data], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Gestalt-' + new Date().toISOString().slice(0, 19).replace(/:/g, '-') + '.' + ext;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function showLanes() {
    const sel = +$('lane').value || 0;
    $('lane').innerHTML = opts(rows.map((r, i) => num(i + 1) + ' · ' + sources[r.s] + ' / CC ' + r.cc), sel);
}
function controls() {
    const writing = transport === 'write', reading = transport === 'read', has = framesCC.length > 1;
    $('write').classList.toggle('on', writing);
    $('write').innerHTML = writing ? '■ Stop' : '<i></i> Write';
    $('read').classList.toggle('on', reading);
    $('read').textContent = reading ? '■ Release' : '▶ Read';
    $('exportFilm').disabled = !has || writing || reading || !poseFrames.some(p => p.h.some(Boolean)) || duration() > Poses.LIMIT;
    $('read').disabled = !has || writing || !!recorder;
    $('write').disabled = reading;
    $('saveTake').disabled = $('saveMid').disabled = !has || writing;
    $('importTake').disabled = reading || writing;
    $('undo').disabled = !undoData || transport !== 'idle';
    $('takeinfo').textContent = writing ? 'Recording six lanes · Press Stop to keep this take.' : reading ? 'Playing recorded lanes · Live input suspended.' : has ? 'Drag to redraw the selected lane. Write replaces this take.' : 'Write a take, then drag on the curve to edit it.';
    $('auto').textContent = writing ? '■ Writing' : reading ? '▶ Reading' : 'Automation';
}
function finishTake() {
    const wasReading = transport === 'read';
    if(wasReading)endMomentary();
    review.pause();
    if (transport === 'write' && recorder && recorder.withTake)
        endMovie();
    transport = 'idle';
    pos = 0;
    sent = [];
    bank = [];
    controls();
    plot();
    if (wasReading) {
        setHold(true);
        notice('Read complete · Resume for live input');
    }
}
$('auto').onclick = () => {
    switchPage($('timeline').hidden?'auto':'perform');
    showLanes();controls();plot();
};
$('write').onclick = () => {
    if (transport === 'write') {
        finishTake();
        return;
    }
    if (transport !== 'idle')
        return;
    if (!['live', 'video'].includes(mode) && !rows.some((r, i) => r.s === 18 && Motion.active(rows, i))) {
        notice('Start camera or use Video → Open + write first.');
        return;
    }
    undoFootage = footage;
    footage = { blob: sourceFile, offset: sourceFile ? video.currentTime : 0, mirror: mirrorVideo };
    setReview(null);
    undoPoses = poseFrames;
    poseFrames = [];
    trackedTime = -1;
    undoData = framesCC.length ? framesCC : null;
    framesCC = [];
    setHold(false);
    epoch = clock();
    transport = 'write';
    pos = 0;
    loadReview();
    controls();
};
$('read').onclick = () => {
    if (transport === 'read') {
        finishTake();
        return;
    }
    if (transport !== 'idle' || framesCC.length < 2 || recorder)
        return;
    setHold(false);
    if (mode === 'video')
        video.pause();
    transport = 'read';
    playReview();
    epoch = clock();
    pos = 0;
    sent = [];
    controls();
};
$('undo').onclick = () => { if (undoData) {
    [framesCC, undoData] = [undoData, framesCC];
    [poseFrames, undoPoses] = [undoPoses, poseFrames];
    [footage, undoFootage] = [undoFootage, footage];
    loadReview();
    pos = 0;
    controls();
    plot();
} };
function timelineTick(now, liveValues) {
    if (transport === 'idle')
        return liveValues;
    pos = Math.max(0, now - epoch);
    if (transport === 'write') {
        if (framesCC.length >= 71000 || pos >= 1800000) {
            finishTake();
            return liveValues;
        }
        if (pos <= Poses.LIMIT && poseFrames.length < 11000 && (lastMotion !== trackedTime || !poseFrames.length || (!hands.some(Boolean) && poseFrames.at(-1).h.some(Boolean)))) {
            // Timestamp the sampled picture, independently of inference and smoothing latency.
            const when = lastCaptured >= 0 && lastMotion !== trackedTime ? lastCaptured - epoch : pos;
            poseFrames.push(Poses.pack(poseFrames.length ? Math.max(poseFrames.at(-1).t, when) : 0, hands, data));
            trackedTime = lastMotion;
        }
        if (!framesCC.length || pos - framesCC.at(-1)[0] >= 25)
            framesCC.push([framesCC.length ? Math.round(pos) : 0, ...liveValues]);
        return liveValues;
    }
    if (pos >= duration()) {
        if ($('repeat').checked) {
            epoch = now;
            pos = 0;
            sent = [];
            playReview();
        }
        else {
            const last = Take.read(framesCC, duration(), rows);
            finishTake();
            return last;
        }
    }
    return Take.read(framesCC, pos, rows);
}
$('saveTake').onclick = () => download(JSON.stringify({ version: 3, rows, channel, frames: framesCC, poses: poseFrames, offset: footage.offset, mirror: footage.mirror, knobs, fxOn }), 'application/json', 'gestalt.json');
$('saveMid').onclick = () => download(Motion.midi(Take.events(framesCC, rows, channel), duration()), 'audio/midi', 'mid');
$('importTake').onclick = () => $('takeFile').click();
$('takeFile').onchange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file)
        return;
    try {
        if (file.size > 32000000)
            throw Error();
        const json = JSON.parse(await file.text());
        if([1,2].includes(json.version))json.rows=Settings.fromLegacy(json.rows);
        if (![1, 2, 3].includes(json.version) || !Poses.valid(json.poses || []) || !validRows(json.rows) || !Take.valid(json.frames) || !Number.isInteger(json.channel) || json.channel < 0 || json.channel > 15)
            throw Error();
        if (transport !== 'idle')
            return;
        setReview(null);
        setHold(true);
        endMomentary();
        rows = Settings.cleanRows(json.rows);
        channel = json.channel;
        framesCC = json.frames;
        poseFrames = json.poses || [];
        undoData = null;
        undoPoses = null;
        undoFootage = null;
        footage = { blob: null, offset: Number.isFinite(json.offset) ? clip(json.offset, 0, 86400) : 0, mirror: !!json.mirror };
        if (Array.isArray(json.knobs) && [8,Motion.external].includes(json.knobs.length) && json.knobs.every(Number.isFinite))
            knobs = json.knobs.map(x => clip(x)).concat(Motion.initial.slice(json.knobs.length));
        if (Array.isArray(json.fxOn) && [4,8].includes(json.fxOn.length) && json.fxOn.every(x => typeof x === 'boolean'))
            fxOn = json.fxOn.concat(Array(8-json.fxOn.length).fill(true));current=knobs.slice();
        changed();
        showLanes();
        controls();
        plot();
        notice('Take loaded · Press Read');
    }
    catch {
        notice('Invalid Gestalt take. Choose an exported .gestalt.json file.');
    }
};
function plot() {
    if ($('timeline').hidden)
        return;
    const w = curve.clientWidth, h = curve.clientHeight;
    if (!w || !h)
        return;
    if (curve.width !== w || curve.height !== h) {
        curve.width = w;
        curve.height = h;
    }
    const g = curve.getContext('2d'), lane = +$('lane').value;
    g.clearRect(0, 0, w, h);
    g.lineWidth = 1;
    g.strokeStyle = '#313338';
    g.beginPath();
    for (let i = 1; i < 16; i++) {
        g.moveTo(i * w / 16, 0);
        g.lineTo(i * w / 16, h);
    }
    for (let i = 1; i < 4; i++) {
        g.moveTo(0, h * i / 4);
        g.lineTo(w, h * i / 4);
    }
    g.stroke();
    const span = Math.max(1, duration());
    for (const j of [...[0, 1, 2, 3, 4, 5].filter(i => i !== lane), lane]) {
        g.beginPath();
        let pen = false;
        const step = Math.max(1, Math.floor(framesCC.length / (w * 2)));
        for (let k = 0; k < framesCC.length; k += step) {
            const a = framesCC[k], v = a[j + 1];
            if (v == null) {
                pen = false;
                continue;
            }
            const x = a[0] / span * w, y = 4 + (1 - v) * (h - 8);
            if (pen)
                g.lineTo(x, y);
            else
                g.moveTo(x, y);
            pen = true;
        }
        g.strokeStyle = j === lane ? '#ff713e' : '#999ea449';
        g.lineWidth = j === lane ? 2 : 1;
        g.stroke();
    }
    g.fillStyle = '#f3f2ec';
    g.fillRect(w * pos / span, 0, 1, h);
    $('time').textContent = (pos / 1000).toFixed(2) + ' / ' + (duration() / 1000).toFixed(2) + ' s';
}
$('lane').onchange = plot;
function drawPoint(e) {
    const box = curve.getBoundingClientRect(), t = clip((e.clientX - box.left) / box.width) * duration(), v = 1 - clip((e.clientY - box.top - 4) / (box.height - 8));
    if (!prevPoint)
        prevPoint = [t, v];
    Take.draw(framesCC, +$('lane').value, ...prevPoint, t, v);
    prevPoint = [t, v];
    plot();
}
curve.onpointerdown = e => {
    if (transport !== 'idle' || framesCC.length < 2)
        return;
    undoFootage = footage;
    undoPoses = poseFrames;
    undoData = framesCC.map(a => a.slice());
    controls();
    prevPoint = null;
    curve.setPointerCapture(e.pointerId);
    drawPoint(e);
};
curve.onpointermove = e => { if (curve.hasPointerCapture(e.pointerId))
    drawPoint(e); };
let recorder = null, videoURL = null, videoStarted = 0, recordCanvas = null;
function displayCapture() {
    // The file is independent of window dimensions and desktop display scaling.
    recordCanvas = document.createElement('canvas');
    const portrait = video.videoHeight > video.videoWidth;
    const [w, h] = speedMode === 0 ? [854, 480] : [1280, 720];
    recordCanvas.logicalWidth = recordCanvas.width = portrait ? h : w;
    recordCanvas.logicalHeight = recordCanvas.height = portrait ? w : h;
    paintDisplay(clock());
    return recordCanvas.captureStream(30);
}
function endMovie() { if (recorder && recorder.state !== 'inactive')
    recorder.stop(); }
$('vid').onclick = () => {
    if (recorder) {
        endMovie();
        return;
    }
    dialog('Performance video', `
    <p>Save what you see on the stage, including your camera picture. Record + write also saves the motion for editing. Start the synth or an audio loop first to include Gestalt’s preview sound. Microphone and DAW audio stay out of the recording.</p>
    <div class="line"><button id="film">Record display</button><button id="filmTake">Record + write</button></div>
    <p id="hint">For a frame-by-frame render, capture clean camera footage with the curves, or track a local clip from its first frame. Then use Automation → Render video. Select a look before rendering. You can add a DAW mix at export.</p>
    <div class="line"><button id="rawTake">Capture source + write</button></div>
    <p>Keep the tab visible. Stop video ends capture. The original clip stays local. Writing replaces the current take.</p>
    <div class="line"><button id="fromFile">Open video</button><button id="writeFile">Open + write</button></div>`);
    const live = mode === 'live' || mode === 'video';
    $('fromFile').onclick = () => { $('modal').close(); chooseVideo(false); };
    $('writeFile').onclick = () => { $('modal').close(); chooseVideo(true); };
    $('film').onclick = () => movie(false);
    $('filmTake').onclick = () => movie(true);
    $('rawTake').onclick = () => movie(true, true);
    $('film').disabled = !live || held || transport !== 'idle';
    $('rawTake').disabled = mode !== 'live' || transport !== 'idle' || held;
    $('filmTake').disabled = !live || transport !== 'idle' || held;
    $('fromFile').disabled = $('writeFile').disabled = transport !== 'idle' || mode === 'loading';
};
function movie(withTake, clean = false) {
    $('modal').close();
    let output, sound;
    function releaseCapture() {
        if (sound)
            audio.master.disconnect(sound);
        if (output && !clean)
            output.getTracks().forEach(t => t.stop());
        recordCanvas = null;
    }
    try {
        output = clean ? new MediaStream(stream.getVideoTracks()) : displayCapture();
        if (!clean && audio.playing) {
            sound = audio.ctx.createMediaStreamDestination();
            audio.master.connect(sound);
            output.addTrack(sound.stream.getAudioTracks()[0]);
        }
        const chunks = [];
        const typ = [sound ? 'video/webm;codecs=vp8,opus' : 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find(t => MediaRecorder.isTypeSupported(t));
        const rec = new MediaRecorder(output, { ...(typ ? { mimeType: typ } : {}), videoBitsPerSecond: clean ? 10000000 : 6000000 });
        rec.withTake = withTake;
        let bound;
        rec.ondataavailable = e => { if (e.data.size)
            chunks.push(e.data); };
        rec.onstop = () => {
            releaseCapture();
            if (chunks.length) {
                const mime = rec.mimeType || chunks[0].type, clip = new Blob(chunks, { type: mime });
                if (withTake && bound === footage) {
                    if (clean) {
                        footage.blob = clip;
                        loadReview();
                    }
                    else if (!footage.blob)
                        setReview(clip);
                }
                download(clip, mime, (clean ? 'source.' : '') + (mime.includes('mp4') ? 'mp4' : 'webm'));
            } else {
                notice('Empty recording · Keep the tab visible and try again.',6500);
            }
            if (withTake && bound === footage && transport === 'write')
                finishTake();
            recorder = null;
            $('vid').textContent = 'Video';
            $('vid').classList.remove('on');
            controls();
        };
        rec.start(1000);
        videoStarted = clock();
        recorder = rec;
        controls();
        if (withTake) {
            if ($('timeline').hidden)
                $('auto').click();
            $('write').click();
            bound = footage;
        }
        $('vid').textContent = '■ Stop video';
        $('vid').classList.add('on');
    }
    catch (e) {
        releaseCapture();
        notice('Video capture unavailable. Use desktop Chrome or Edge.');
    }
}
$('vidfile').onchange = e => { const file = e.target.files[0]; e.target.value = ''; if (file) {
    if (autoWriteFile && $('timeline').hidden)
        $('auto').click();
    startCamera(file, autoWriteFile);
} };
showLanes();
controls();
