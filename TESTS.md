# Test plan for Gestalt 0.7

## Fast checks

From the repository root, use a current Node.js and Python 3.

```sh
python BuildTools/assemble.py
node Tests/core.test.cjs
node Tests/live.test.cjs
node Tests/studio.test.cjs
node Tests/rack.test.cjs
node Tests/display.test.cjs
node Tests/proof.test.cjs
python -B Tests/osc_test.py
```

The live-control test exercises movement thresholds, MIDI switch release and rack transfer validation. It counts the output cycles produced by both tremolo presets over two seconds. The preview test uses a virtual decoder and clock. It checks 30/60 fps, one-frame and long clips, repeated playback, bounded memory, pause accounting, a 110 ms late callback and disposal. Use the browser test for real codec performance.

## Native checks

Run the platform build described in [BUILD.md](BUILD.md). The build runs the following checks in Release mode.

- **Engine** exercises tempo-synced tremolo cycles and stutter impulses, exact bypass, a reverb tail, random extreme controls, mono and stereo at 44.1, 48, 96 and 192 kHz. The final benchmark times approximately ten seconds of stereo DSP in blocks of 128. Multiply elapsed seconds by ten to estimate percent of one core. These numbers exclude the host, controller, driver, graphics and camera inference.
- **Bridge** checks the local controller handshake, motion packet parsing, round-trip profile storage and a 32-control snapshot.
- **VST3Host** scans the built VST3 from a separate JUCE host, creates an instance, checks its parameter count, round-trips the two sync parameter values through saved state and processes stereo impulses at 48 kHz in 64, 128 and 512 sample blocks. It fails on silent, unbounded or non-finite output.
- The Mac build verifies both architectures and ad hoc signatures. The Mac CI job packages all three bundles, runs a direct AU factory test for 100 stereo blocks, then installs the AU on a temporary machine, waits for registration and runs Apple’s `auval -v aufx Gstf Gest`.

For a C++ engine-only check without JUCE downloads use

```sh
cmake -S . -B build-engine -DENGINE_ONLY=ON -DCMAKE_BUILD_TYPE=Release
cmake --build build-engine --config Release
ctest --test-dir build-engine -C Release -V
```

## Browser checks

After assembling the page, run `python -m http.server 8124 --bind 127.0.0.1` in the project directory. Use Chrome or Edge. Open each link separately and click Run. These tests load a public [MediaPipe photograph](https://storage.googleapis.com/mediapipe-assets/woman_hands.jpg) in a moving 20 fps clip. The camera fixture uses this stream in the test frame. It does not access a physical camera. Keep the test window in the foreground. Ctrl+C stops the server.

| Test | Verify |
| --- | --- |
| [Audio and curves](http://127.0.0.1:8124/Tests/performance.html?audio) | Detection, automation recording, CC replay and decoded audio |
| [Landscape Ink](http://127.0.0.1:8124/Tests/studio.html?format=2&capture&ink) | Clean capture, relink, 1920 × 1080 export and playback |
| [Portrait](http://127.0.0.1:8124/Tests/studio.html?format=2&portrait) | 1080 × 1920, 60 fps |
| [Landscape under load](http://127.0.0.1:8124/Tests/studio.html?format=2&ink&capture&stress) | Deliberate 110 ms main-thread stall during preview |
| [Portrait under load](http://127.0.0.1:8124/Tests/studio.html?format=2&portrait&stress) | Same stall for vertical video |

- [Offline pack](http://127.0.0.1:8124/Tests/offline.html) downloads the four files, rejects a modified last byte and runs CPU and worker inference on a blank canvas from verified local URLs. Separately confirm a new tab can track both hands on a disconnected machine.
- [Portrait with mix](http://127.0.0.1:8124/Tests/studio.html?format=1&mix&portrait) and [1080p60 capture with mix](http://127.0.0.1:8124/Tests/studio.html?format=2&mix&ink&stress&capture) add a generated one-second WAV at +125 ms. Decode the actual WebM and check both channels within 10 ms of the target and duration within one Opus packet. Verify real-time playback can switch back to frame review. Allow more time if the machine throttles screen refreshes.

Compare the player’s drawn frame count with the expected count. The preview decoder validates timestamps and draws each packet in sequence. At 60 fps it buffers at most twelve pictures including pending requests. Late screen refreshes may lengthen silent review. A separate browser player opens the generated WebM and reports [total and dropped frames](https://developer.mozilla.org/en-US/docs/Web/API/VideoPlaybackQuality). A successful draw does not guarantee a physical refresh. The 60 fps file can contain repeated source pictures when the input runs below 60 fps.

## Before a live show

1. Check the camera, exposure, hands, orientation, actual interface and the chosen DAW buffer size. Load the model before starting. Confirm that closing and opening each hand reaches 0 and 100% after calibration.
2. Record a short automation pass in a copy of the session. Check for end-of-gesture releases when tracking is lost. Try two instances, leave one disconnected, then verify that only the desired track follows the controller.
3. Set the DAW to 120 BPM. In the native editor choose Tremolo **1/8** and listen for four pulses per second on a sustained sound. At 90 BPM expect three per second. Check **Free** restores the previous dial value. Repeat with Stutter **1/8** and a new trigger at each tempo. Expect 250 ms and about 333 ms respectively.
4. Test Stutter press and release, close the controller during a held slice, and check recovery. Use **Release** before DAW playback. Reload the project, compare automation and bounce offline.
5. Rehearse for the intended duration with monitoring enabled. Watch the host's audio deadline meter separately from video FPS. Confirm the Mac AU and Windows VST3 in your actual host. Hosted native checks cover Windows x64, Intel Mac and Apple silicon. They leave commercial DAWs, physical interfaces, camera permissions and stage lighting untested.
