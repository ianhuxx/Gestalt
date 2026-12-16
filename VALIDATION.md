# Gestalt 0.6 · Verification notes

The [Windows and Mac packages](https://github.com/ianhuxx/Gestalt/actions/runs/49840595103) were built from [e082060](https://github.com/ianhuxx/Gestalt/commit/e082060f396e3020c541610ae698891c81ea8deb). The application sources and browser tests are identical to [d74f4db](https://github.com/ianhuxx/Gestalt/commit/d74f4dbf39b8705f28a520a22b9b299f1776ca84). Test procedure and remaining hardware checks are in [TESTS.md](TESTS.md).

## Native

The release-mode VST3 was opened by a separate JUCE host, with state save and restore, a 48 kHz stereo impulse, and blocks of 64, 128 and 512 samples. The host enumerated 33 parameters, including its bypass. Gestalt owns 24 adjustable parameters and eight module switches.

| Host | DSP at 48 kHz and 128 samples | Result |
| --- | ---: | --- |
| [Windows x64](https://github.com/ianhuxx/Gestalt/actions/runs/49840595103/job/153572855020) | 1.38% of one core | Engine, bridge, VST3 host and standalone build passed |
| [Intel Mac](https://github.com/ianhuxx/Gestalt/actions/runs/49840595103/job/153572855791) | 2.47% of one core | Engine, bridge, VST3 host, direct AU rendering, Apple auval and standalone build passed |

The direct AUv2 test exercised 100 stereo blocks at 48 kHz and 128 samples through the component's factory function. Apple auval succeeded separately after system registration on the disposable runner. The AU, VST3 and app each contain x86_64 and arm64. The final native tests executed on Intel. Standalone launches on physical audio interfaces, Apple silicon runtime tests for this build and Studio One Control Link sessions are still to be checked.

DSP numbers are wall time divided by audio duration for a ten-second stereo render with the rack active and Stutter toggled. Values are specific to individual hosted runners and exclude DAW overhead and video processing. They are not peak callback measurements.

## Browser

Each clip used Ink and the final WebCodecs preview. A separate HTML video element decoded each exported file at the requested size and duration. All four runs reported zero dropped frames on that second playback.

| 60 fps WebM | Preview frames drawn | Preview fps | Buffer waits | Added stall |
| --- | ---: | ---: | ---: | ---: |
| 1920 × 1080 | 126 / 126 | 59.3 | 0 | None |
| 1080 × 1920 | 146 / 146 | 59.4 | 0 | None |
| 1920 × 1080 | 125 / 125 | 57.4 | 0 | 110 ms |
| 1080 × 1920 | 147 / 147 | 57.3 | 0 | 110 ms |

These 2.08–2.45 s test clips used a moving photograph of two real hands. The fixture supplies 20 source frames per second. Frame counts vary with the test take. A slow refresh can extend silent playback. The graph and video layer are decoupled from the gesture update rate. These results establish the behavior of the preview path in the test browser. They do not measure the physical panel, camera latency or a full live set.

In a separate browser recording test the GPU worker detected two hands in 62 of 62 measurements at 20 updates per second with a mean 35 ms round trip. The recording decoded with audio, and the saved gesture curve emitted CC data after the source stopped. This was a fixture test with the previous revision of the same detector.

## Package checksums

Compare SHA-256 with the outer zip from the linked Actions run before extraction. Hashes below cover those downloads. A new build may have a different hash.

- [Gestalt-Mac-universal](https://github.com/ianhuxx/Gestalt/actions/runs/49840595103/artifacts/17022660874) — 20,750,292 bytes, `e8fba24677acf42867bbb9d7ca110682d5f95f07d6fd0480bced39edb28a622b`
- [Gestalt-Windows-x64](https://github.com/ianhuxx/Gestalt/actions/runs/49840595103/artifacts/17018744028) — 6,396,622 bytes, `1b2ddc7004a89d687e1c8e863022b96c3d8fa72dc009f251d484101fbb9267d2`
