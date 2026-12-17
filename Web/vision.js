'use strict';
// Run the detector off the UI thread where the browser supports OffscreenCanvas.
// The DAW audio callback never runs inference and the video queue is bounded to one.
async function loadDetector(preference, local=null) {
    const root = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
    const { FilesetResolver, HandLandmarker } = await import(local?local.module:root + '/vision_bundle.mjs');
    const files = local ? {wasmLoaderPath:local.loader,wasmBinaryPath:local.binary} : await FilesetResolver.forVisionTasks(root + '/wasm');
    const create = delegate => HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: local?local.model:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', delegate },
        runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: .58, minHandPresenceConfidence: .55, minTrackingConfidence: .54
    });
    let gpu = preference === 'GPU';
    if (preference === 'Auto') {
        try {
            const canvas = new OffscreenCanvas(1, 1), gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true });
            const ext = gl?.getExtension('WEBGL_debug_renderer_info');
            const device = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
            gpu = !!gl && !/swiftshader|llvmpipe|software|basic render/i.test(device);
            gl?.getExtension('WEBGL_lose_context')?.loseContext();
        }
        catch { }
    }
    if (gpu)
        try {
            return { model: await create('GPU'), backend: 'GPU' };
        }
        catch { }
    return { model: await create('CPU'), backend: 'CPU' };
}
function detectorThread() {
    let model;
    self.onmessage = async ({ data }) => {
        if (data.start) {
            try {
                const init = await loadDetector(data.start,data.local);
                model = init.model;
                if (init.backend === 'GPU') {
                    self.postMessage({ preparing: true });
                    const sample = new OffscreenCanvas(640, 360);
                    sample.getContext('2d').fillRect(0, 0, 640, 360);
                    const bmp = sample.transferToImageBitmap();
                    model.detectForVideo(bmp, 1);
                    const t = performance.now();
                    model.detectForVideo(bmp, 2);
                    bmp.close();
                    if (performance.now() - t > 65)
                        throw Error('Slow GPU path');
                }
                self.postMessage({ ready: true, backend: init.backend });
            }
            catch (e) {
                self.postMessage({ error: String(e) });
            }
            return;
        }
        const { bitmap, time, id } = data;
        try {
            const r = model.detectForVideo(bitmap, time);
            self.postMessage({ time, id, aspect: bitmap.width / bitmap.height, result: {
                    landmarks: r.landmarks, worldLandmarks: r.worldLandmarks, handedness: r.handedness || r.handednesses
                } });
        }
        catch (e) {
            self.postMessage({ error: String(e) });
        }
        finally {
            bitmap.close();
        }
    };
}
async function createTracker(pref, accept, failed) {
    if (typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap === 'function') {
        let worker, timer;
        try {
            const code = loadDetector.toString() + '\n(' + detectorThread.toString() + ')();';
            const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
            worker = new Worker(url);
            URL.revokeObjectURL(url);
            const backend = await new Promise((resolve, reject) => {
                timer = setTimeout(() => reject(Error('Worker start timeout')), 22000);
                worker.onmessage = ({ data }) => {
                    if (data.preparing) {
                        clearTimeout(timer);
                        timer = setTimeout(() => reject(Error('GPU preflight timeout')), 1700);
                    }
                    else if (data.ready)
                        resolve(data.backend);
                    else
                        reject(Error(data.error));
                };
                worker.onerror = reject;
                worker.postMessage({ start: pref, local:TrackerPack.urls });
            });
            clearTimeout(timer);
            let busy = false, closed = false;
            worker.onerror = e => { if (!closed)
                failed(e); };
            worker.onmessage = ({ data }) => {
                busy = false;
                if (closed)
                    return;
                if (data.error)
                    failed(data.error);
                else
                    accept(data);
            };
            return { backend, worker: true, close() { closed = true; worker.terminate(); },
                request(v, time, id, width) {
                    if (busy || closed)
                        return false;
                    busy = true;
                    const scale = Math.min(1, width / Math.max(v.videoHeight, v.videoWidth));
                    const dw = Math.max(1, Math.round(v.videoWidth * scale)), dh = Math.max(1, Math.round(v.videoHeight * scale));
                    createImageBitmap(v, { resizeWidth: dw, resizeHeight: dh, resizeQuality: 'low' }).then(bitmap => {
                        if (closed) {
                            bitmap.close();
                            return;
                        }
                        worker.postMessage({ bitmap, time, id }, [bitmap]);
                    }).catch(e => { busy = false; if (!closed)
                        failed(e); });
                    return true;
                } };
        }
        catch {
            clearTimeout(timer);
            worker?.terminate();
            if (pref !== 'CPU')
                return createTracker('CPU', accept, failed);
        }
    }
    const init = await loadDetector('CPU',TrackerPack.urls);
    return { backend: init.backend, worker: false, close() { init.model.close(); }, request(v, time, id) {
            const result = init.model.detectForVideo(v, time);
            accept({ result, time, id, aspect: v.videoWidth / v.videoHeight });
            return true;
        } };
}
