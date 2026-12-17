'use strict';
// VP8 and optional stereo Opus. One cluster per keyframe. All timecodes use ms.
const Webm = (() => {
    const utf8 = new TextEncoder();
    function uint(n, width = 1) {
        if (!Number.isSafeInteger(n) || n < 0)
            throw Error('Invalid WebM integer');
        while (n >= 256 ** width)
            width++;
        const bytes = new Uint8Array(width);
        for (let i = width - 1; i >= 0; i--) {
            bytes[i] = n % 256;
            n = Math.floor(n / 256);
        }
        return bytes;
    }
    function size(n) {
        let width = 1;
        while (n >= 2 ** (7 * width) - 1)
            width++;
        const out = uint(n, width);
        out[0] |= 128 >> (width - 1);
        return out;
    }
    function node(id, ...children) {
        const parts = children.map(v => {
            if (typeof v === 'string')
                return utf8.encode(v);
            if (typeof v === 'number')
                return uint(v);
            return v;
        });
        const len = parts.reduce((total, v) => total + (v.size ?? v.byteLength), 0);
        return new Blob([uint(id), size(len), ...parts]);
    }
    function f64(x) {
        const bytes = new ArrayBuffer(8);
        new DataView(bytes).setFloat64(0, x);
        return bytes;
    }
    function mux(width, height, fps, frames, mix = null) {
        if (!frames.length || !frames[0].key)
            throw Error('Expected initial VP8 keyframe');
        const header = node(0x1a45dfa3, node(0x4286, 1), node(0x42f7, 1), node(0x42f2, 4), node(0x42f3, 8), node(0x4282, 'webm'), node(0x4287, mix ? 4 : 2), node(0x4285, 2));
        const info = node(0x1549a966, node(0x2ad7b1, 1000000), node(0x4d80, 'Gestalt'), node(0x5741, 'Gestalt'), node(0x4489, f64(1000 * frames.length / fps)));
        const video = node(0xae, node(0xd7, 1), node(0x73c5, 1), node(0x83, 1), node(0x9c, 0), node(0x86, 'V_VP8'), node(0x23e383, Math.round(1e9 / fps)), node(0xe0, node(0xb0, width), node(0xba, height)));
        const tracks = [video];
        if (mix) {
            tracks.push(node(0xae, node(0xd7, 2), node(0x73c5, 2), node(0x83, 2), node(0x9c, 0),
                node(0x86, 'A_OPUS'), node(0x63a2, mix.head), node(0x56aa, mix.delay), node(0x56bb, 80000000),
                node(0xe1, node(0xb5, f64(48000)), node(0x9f, 2))));
        }
        const track = node(0x1654ae6b, ...tracks);
        let position = info.size + track.size, origin = 0, blocks = [];
        const clusters = [], cues = [];
        function finishCluster() {
            if (!blocks.length)
                return;
            const cluster = node(0x1f43b675, node(0xe7, origin), ...blocks);
            cues.push(node(0xbb, node(0xb3, origin), node(0xb7, node(0xf7, 1), node(0xf1, position))));
            clusters.push(cluster);
            position += cluster.size;
            blocks = [];
        }
        let index = 0;
        function audioBefore(time) {
            while (mix && index < mix.packets.length && mix.packets[index].timestamp / 1000 < time) {
                const packet = mix.packets[index++];
                const rel = packet.timestamp / 1000 - origin;
                if (rel < 0 || rel > 32767)
                    throw Error('Invalid audio packet timestamp');
                const last = index === mix.packets.length && mix.trim > 0;
                const prefix = Uint8Array.of(0x82, rel >> 8, rel & 255, last ? 0 : 0x80);
                // DiscardPadding is a signed integer. Four bytes cover a 20 ms packet.
                blocks.push(last ? node(0xa0, node(0xa1, prefix, packet.bytes), node(0x75a2, uint(mix.trim, 4)))
                    : node(0xa3, prefix, packet.bytes));
            }
        }
        for (const frame of frames) {
            const time = Math.round(frame.timestamp / 1000);
            audioBefore(time);
            if (frame.key) {
                finishCluster();
                origin = time;
            }
            const rel = time - origin;
            if (rel < 0 || rel > 32767)
                throw Error('Invalid video packet timestamp');
            const prefix = Uint8Array.of(0x81, rel >> 8, rel & 255, frame.key ? 0x80 : 0);
            blocks.push(node(0xa3, prefix, frame.bytes));
        }
        audioBefore(Infinity);
        finishCluster();
        return new Blob([header, node(0x18538067, info, track, ...clusters, node(0x1c53bb6b, ...cues))], { type: 'video/webm' });
    }
    return { mux };
})();
if (typeof module !== 'undefined')
    module.exports = Webm;
