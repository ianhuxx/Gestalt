# Gestalt 0.7 · Verification notes

[Source 25d01b8](https://github.com/ianhuxx/Gestalt/tree/25d01b8be8e344543f685a7a7d2ad237df515d93) · [Native builds and tests](https://github.com/ianhuxx/Gestalt/actions/runs/50147564179) · [Install and verify downloads](README.md#get-a-build) · [Reproduce checks](TESTS.md)

**Development build.** Use a copy of a session for testing. The outstanding release checks are publisher signing, Mac notarization, clean installation, host automation with a real interface and the [musician pilot](ROADMAP.md#beta-decision).

## Native builds

| Runner | DSP at 48 kHz, 128 samples | Checks passed |
| --- | ---: | --- |
| [Windows x64](https://github.com/ianhuxx/Gestalt/actions/runs/50147564179/job/154636211793) | 1.10% | Engine, bridge, VST3 host, standalone build |
| [Intel Mac](https://github.com/ianhuxx/Gestalt/actions/runs/50147564179/job/154636211261) | 1.96% | Engine, bridge, VST3 host, standalone build, direct AU, auval |
| [Apple silicon](https://github.com/ianhuxx/Gestalt/actions/runs/50147564179/job/154636211741) | 0.68% | Engine, bridge, VST3 host, standalone build, direct AU, auval |

The VST3 test host found 35 parameters including bypass, saved and restored both sync choices, then processed stereo impulses at 48 kHz in 64, 128 and 512 sample blocks. The DSP tests measured the synced tremolo envelope and stutter repeat at 44.1, 48, 96 and 192 kHz. Bridge tests exercised the embedded controller, motion packets, profile storage and the rack snapshot.

Both Mac runners built universal AU, VST3 and standalone bundles. Each ran the AU factory for 100 stereo blocks at 48 kHz / 128 samples and passed Apple's `auval`. The standalone targets were built. They still need physical device tests.

The percentage is the wall time for a ten-second stereo render divided by its audio duration, with all inserts active and Stutter toggling. It excludes camera, driver, DAW and UI work. Average CPU cannot establish a real-time deadline guarantee.

## Controller and audio

- Six JavaScript suites and two Python OSC checks passed. **Pulse** produced seven modulation cycles in two seconds and **Chop** produced fourteen. The stereo envelope and MIDI release checks passed.
- A compatibility check read all 18 factory presets from 0.6. Names, positions, mappings and rack values matched the old results. The original 32 native parameter IDs have the same names and order. A profile containing Chinese and Japanese text, smoothing and calibration round-tripped through the browser serializer.
- In a separate browser check with two simulated host endpoints, linking alone left all 32 rack values unchanged. Applying Chop transferred 7 Hz, 96% depth and 98% shape. Undo restored all 32 values and unlinked. Reopened tabs recalled independent Pulse and Chop settings, including the custom smoothing on the Chop instance. Both were disarmed. Test project recall again in a commercial host.
- Desktop Chrome processed the test image with two detected hands in 60 of 60 measurements. The GPU worker averaged 42 ms round trip and 19.4 updates per second. A recorded display with a 3.06 s audio track decoded and curve replay emitted 38 CC messages after video stopped. A separate foreground canvas test encoded and decoded video with tracking in 11 of 12 frames. A background test previously produced an empty clip. Keep the camera tab visible.
- The offline pack verified 17,735,156 bytes, rejected a one-byte alteration and initialized direct and worker CPU tracking from the verified local resources. Blank frames returned no hands. A clean disconnected machine and a live two-hand performance remain to be tested.

### Extended rack exercise

A separate Windows Node.js 24.14.1 run processed 30 minutes of synthetic stereo input through one browser DSP instance at 48 kHz with 128-sample blocks. All effects were enabled. Tremolo depth, shape, rate, filter cutoff and slice length varied, with repeated Stutter triggers. All 675,000 blocks had a finite nonzero peak below full scale.

| Median | 95th percentile | 99th percentile | Maximum | Above 2.67 ms |
| ---: | ---: | ---: | ---: | ---: |
| 0.075 ms | 0.120 ms | 0.194 ms | 5.513 ms | 3 blocks |

Timing covered the JavaScript processing calls in a faster-than-real-time loop. These outliers warrant an interface test. No audio driver was active in this measurement, so actual dropouts cannot be inferred.

## Export and playback

The final short Chrome fixtures used a 20 fps moving hand photograph and a WAV with a requested +125 ms offset. Both measured 124.63 ms at the decoded tone onset. Each exported file opened in real-time playback, returned to silent frame review and decoded in a separate video player.

| File | Silent review | Review speed | Decoder waits | Separate playback drops |
| --- | ---: | ---: | ---: | ---: |
| 1920 × 1080 at 60 fps, 110 ms induced stall | 125 / 125 | 3.2 fps | 0 | 0 / 125 |
| 1080 × 1920 at 30 fps | 72 / 72 | 1.7 fps | 0 | 0 / 72 |

**Slow frame review remains open.** The manual review clock follows screen refresh and preserves picture order. These test windows refreshed slowly. An earlier silent fixture reached 57.1 fps in review but dropped 12 of 125 frames in separate playback. The short runs establish packet counts, resolution and duration. They cannot guarantee preview speed on a particular machine. Use **Play with sound** or **Play file** to review in real time.

A separate timing test repeated two seconds of 320 × 180 VP8 packets to make 10,800 video frames over 180 s and used a stereo WAV at −125 ms. The file duration was 180.000 s and decoded audio measured 179.9995 s. Timing errors at markers near the start, middle and end remained −0.396 ms on the left and −0.438 ms on the right. Seeking into the final second succeeded. This tests mux timing only. Full-song 1080p60 export, peak memory and sync to a physical camera remain open.

## Earlier results

The [0.6 measurements and archive hashes](https://github.com/ianhuxx/Gestalt/blob/fd47788e309f03d6eb915b94e297d7ce27520ddb/VALIDATION.md) apply only to that revision.
