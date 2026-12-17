'use strict';
// A short frame queue aligns the monitor with detector results. Control messages
// are sent immediately, independently of this delay.
const previews = [];
let previewTime = -1, paintKey = '';
function storePreview(now) {
    if (video.readyState < 2 || !video.videoWidth) return;
    const frameId=video.getVideoPlaybackQuality?.().totalVideoFrames || video.currentTime;
    if (previewTime === frameId)
        return;
    previewTime = frameId;
    const maxSide=recordCanvas || document.fullscreenElement ? 1280 : Math.min(1280,Math.max(640,field.clientWidth));
    const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));
    const canvas = previews.length >= 6 ? previews.shift().canvas : document.createElement('canvas');
    const w = Math.round(video.videoWidth * scale), h = Math.round(video.videoHeight * scale);
    if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
    }
    canvas.getContext('2d', { alpha: false }).drawImage(video, 0, 0, w, h);
    previews.push({ canvas, t: now });
}
function paintDisplay(now) {
    const playback = transport === 'read';
    if (playback && drawReview(field)) {
        paintKey = '';
        return;
    }
    const live = !playback && (mode === 'live' || mode === 'video');
    if (!live) {
        const key = field.clientWidth + '-' + field.clientHeight + '-' + devicePixelRatio;
        if (key !== paintKey)
            Overlay.draw(field, null);
        paintKey = key;
        return;
    }
    paintKey = '';
    const eco = speedMode === 0;
    if (held && eco)
        return;
    if (!held && !eco)
        storePreview(now);
    const delay = Math.min(155, meanLatency + 1000 / rates[speedMode]);
    const target = (held ? holdAt : now) - delay;
    const picture = !eco && previews.reduce((best, f) => !best || Math.abs(target - f.t) < Math.abs(target - best.t) ? f : best, null);
    const pose = picture ? Poses.sample(visualQueue, picture.t) : null;
    const targetCanvas = recordCanvas || field;
    Overlay.draw(targetCanvas, picture?.canvas || video, pose || { hands, data }, values, rows, current, fxOn, held ? holdAt : now, $('look').value, mirrorVideo);
    if (recordCanvas)
        Overlay.draw(field, recordCanvas, null);
}
function displayTick(now) {
    requestAnimationFrame(displayTick);
    if (document.hidden || rendering || $('modal').classList.contains('cinema') || ($("sound").hidden===false&&!recorder))
        return;
    const reviewing=transport==='read' && !!reviewURL;
    const period=held?160:speedMode===0?1000/15:reviewing||(!recorder&&speedMode===2)?1000/60:1000/30;
    if(now-lastVisual<period-1.5)return;
    // Keep fractional frame time on 59.94, 90, 120 and 144 Hz monitors.
    lastVisual=now-lastVisual>2*period?now:lastVisual+period;
    paintDisplay(now);
}
const Film = (() => {
    function waitFor(video, type, action) {
        return new Promise((resolve, reject) => {
            const timer = setTimeout(fail, 10000);
            function cleanup() {
                clearTimeout(timer);
                video.removeEventListener(type, ok);
                video.removeEventListener('error', fail);
            }
            function ok() { cleanup(); resolve(); }
            function fail() { cleanup(); reject(Error('Cannot decode this source. Try the original H.264 or WebM file.')); }
            video.addEventListener(type, ok);
            video.addEventListener('error', fail);
            try {
                action();
            }
            catch {
                fail();
            }
        });
    }
    async function openSource() {
        const source = document.createElement('video');
        source.muted = true;
        source.playsInline = true;
        source.preload = 'auto';
        const url = URL.createObjectURL(footage.blob);
        function close() { source.pause(); source.removeAttribute('src'); source.load(); URL.revokeObjectURL(url); }
        try {
            await waitFor(source, 'loadeddata', () => source.src = url);
            // Camera WebM may lack a duration header.
            if (!Number.isFinite(source.duration))
                await waitFor(source, 'seeked', () => source.currentTime = 1e6);
            if (Number.isFinite(source.duration) && source.duration + .2 < footage.offset + duration() / 1000)
                throw Error('This video ends before the take. Relink the original source.');
            return { source, close };
        }
        catch (e) {
            close();
            throw e;
        }
    }
    function framePainter(width, height, track, curves, routes, source) {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.logicalWidth = width;
        canvas.logicalHeight = height;
        const style = $('look').value, mirror = footage.mirror, offset = footage.offset;
        const enabled = fxOn.slice(), params = knobs.slice();
        return async (time) => {
            const t = Math.min(Number.isFinite(source.duration) ? source.duration - .001 : Infinity, offset + time / 1000);
            if (Math.abs(t - source.currentTime) > .0001)
                await waitFor(source, 'seeked', () => source.currentTime = Math.max(0, t));
            Overlay.draw(canvas, source, Poses.sample(track, time), Take.read(curves, time, routes), routes, params, enabled, time, style, mirror);
            return canvas;
        };
    }
    async function render({ width, height, fps, poses, curves, routes, mixFile = null, offsetMs = 0, progress = () => { }, cancelled = () => false }) {
        if (!window.VideoEncoder || !window.VideoFrame)
            throw Error('Use a desktop browser with WebCodecs on localhost.');
        if (!poses.length || !curves.length)
            throw Error('Write a gesture take before rendering.');
        const length = curves.at(-1)[0];
        if (length > Poses.LIMIT)
            throw Error('Render up to five minutes at once.');
        const total = Math.max(1, Math.ceil(length * fps / 1000));
        if (!footage.blob)
            throw Error('Choose the original clip to render this take.');
        const mix = mixFile ? await Bounce.encode(mixFile, total / fps, offsetMs, cancelled) : null;
        if (cancelled()) throw Error('Render cancelled.');
        const { source, close } = await openSource();
        try {
            if (source.videoHeight > source.videoWidth)
                [width, height] = [height, width];
            const config = { codec: 'vp8', width, height, bitrate: fps === 60 ? 14500000 : Math.max(width, height) > 1280 ? 9500000 : 6000000, framerate: fps, latencyMode: 'quality' };
            const support = await VideoEncoder.isConfigSupported(config);
            if (!support.supported)
                throw Error('This browser cannot encode VP8 at the requested size. Try 720p.');
            const draw = framePainter(width, height, poses, curves, routes, source);
            const frames = [];
            let problem = null;
            const encoder = new VideoEncoder({
                output(chunk) {
                    const bytes = new Uint8Array(chunk.byteLength);
                    chunk.copyTo(bytes);
                    frames.push({ timestamp: chunk.timestamp, key: chunk.type === 'key', bytes });
                },
                error(error) { problem = error; }
            });
            const stamp = i => Math.round(1e6 * i / fps);
            try {
                encoder.configure(config);
                for (let i = 0; i < total; i++) {
                    if (problem)
                        throw problem;
                    if (cancelled())
                        throw Error('Render cancelled.');
                    const videoFrame = new VideoFrame(await draw(1000 * i / fps), { timestamp: stamp(i), duration: stamp(i + 1) - stamp(i) });
                    try {
                        encoder.encode(videoFrame, { keyFrame: i % (2 * fps) === 0 });
                    }
                    finally {
                        videoFrame.close();
                    }
                    if (i % 5 === 0 || encoder.encodeQueueSize > 6) {
                        progress(i + 1, total);
                        do {
                            await new Promise(done => setTimeout(done, 2));
                        } while (encoder.encodeQueueSize > 6 && !problem && !cancelled());
                    }
                }
                await encoder.flush();
                if (problem)
                    throw problem;
                if (frames.length !== total)
                    throw Error('The encoder dropped frames. Try the lower resolution.');
                progress(total, total);
                for(let i=0;i<total;++i)if(frames[i].timestamp!==stamp(i))
                    throw Error('Unexpected encoder timestamp at frame '+i);
                return {blob:Webm.mux(width,height,fps,frames,mix),width,height,fps,frames,hasAudio:!!mix};
            }
            finally {
                if (encoder.state !== 'closed')
                    encoder.close();
            }
        }
        finally {
            close();
        }
    }
    return { render };
})();
let rendering = false;
$('exportFilm').onclick = () => {
    if (rendering)
        return;
    dialog('Render video', `
      <p>Render your original picture with the selected look and edited curves. Portrait input stays vertical. Add a DAW bounce for stereo sound or leave the video silent.</p>
      <p id="clipLabel"></p><input id="relink" type="file" accept="video/*" hidden>
      <div class="line"><button id="pickClip">Relink original video</button></div>
      <input id="mixFile" type="file" accept="audio/*,.wav" hidden>
      <div class="line"><button id="pickMix">Add DAW mix</button><button id="removeMix" hidden>Remove mix</button></div>
      <div id="mixOptions" hidden>
        <p id="mixLabel"></p>
        <div class="setting"><label for="mixOffset">Audio offset · ms</label><input id="mixOffset" type="number" step="1" min="-300000" max="300000" value="0"></div>
        <p>Positive delays the mix. Negative trims its start. Audio ends with the video. Review is silent.</p>
      </div>
      <div class="setting"><label for="qualityFilm">Format</label><select id="qualityFilm">
        <option>720p · 30 fps</option><option>1080p · 30 fps</option><option>1080p · 60 fps</option>
      </select></div>
      <p id="renderStatus">Rendering pauses live control. Run it after your performance.</p>
      <progress id="renderMeter" max="1" value="0" hidden></progress>
      <div class="line"><button id="cancelFilm">Cancel</button><button id="renderGo" class="hot">Render WebM</button></div>`);
    function syncClip() {
        $('clipLabel').textContent = footage.blob ? 'Original clip linked  ·  ' + $('look').selectedOptions[0].text : 'Choose the original clip used for this take, or use Capture source + write for a new camera take.';
        $('renderGo').disabled = !footage.blob;
    }
    syncClip();
    $('pickClip').onclick = () => $('relink').click();
    $('relink').onchange = e => {
        if (rendering || !e.target.files[0])
            return;
        footage.blob = e.target.files[0];
        loadReview();
        syncClip();
    };
    const mixInput = $('mixFile'), offset = $('mixOffset');
    function updateMix() {
        const mix = mixInput.files[0];
        $('mixOptions').hidden = $('removeMix').hidden = !mix;
        $('pickMix').textContent = mix ? 'Replace mix' : 'Add DAW mix';
        $('mixLabel').textContent = mix?.name || '';
        offset.value = 0;
    }
    $('pickMix').onclick = () => mixInput.click();
    mixInput.onchange = updateMix;
    $('removeMix').onclick = () => { mixInput.value = ''; updateMix(); };
    let cancelled = false;
    $('cancelFilm').onclick = () => { $('modal').close(); };
    $('modal').addEventListener('close', () => { cancelled = true; }, { once: true });
    $('renderGo').onclick = async () => {
        const option = $('qualityFilm').selectedIndex;
        const bar = $('renderMeter'), status = $('renderStatus'), go = $('renderGo');
        rendering = true;
        go.disabled = true;
        const controls = [$('pickClip'), $('pickMix'), $('removeMix'), offset, $('qualityFilm')];
        controls.forEach(el => el.disabled = true);
        status.textContent = mixInput.files.length ? 'Encoding stereo mix…' : 'Opening picture…';
        bar.hidden = false;
        setHold(true);
        try {
            const clip = await Film.render({
                width: option ? 1920 : 1280, height: option ? 1080 : 720, fps: option === 2 ? 60 : 30,
                poses: poseFrames, curves: framesCC, routes: rows, mixFile: mixInput.files[0], offsetMs: offset.valueAsNumber,
                cancelled: () => cancelled, progress: (n, total) => {
                    bar.value = n / total;
                    status.textContent = n + ' / ' + total + ' frames';
                }
            });
            if (cancelled)
                return;
            download(clip.blob, 'video/webm', 'webm');
            proof(clip);
            notice('Exported · Control on hold');
        }
        catch (err) {
            status.textContent = err.message;
        }
        finally {
            rendering = false;
            go.disabled = false;
            controls.forEach(el => el.disabled = false);
        }
    };
};
