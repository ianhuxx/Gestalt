# Validation

The camera controller and the plug-in are separate processes. No camera access or browser work occurs inside processBlock. Native project files still require a platform build, DAW testing, licensing review and signing.

## Automated checks

- Run node Tests/core.test.cjs, node Tests/studio.test.cjs, node Tests/rack.test.cjs and python -B Tests/osc_test.py.
- Serve the project over localhost to use Tests/studio.html?format=1&portrait, Tests/studio.html?format=2&capture&ink and Tests/performance.html?audio. Use only the bundled or developer-provided test fixtures.
- Run node BuildTools/demo.cjs to generate a short dry/wet musical comparison.
- Run the platform build script for native tests. The workflow is manual. It has no publication step.

## Measurements on the controller before this patch

- GPU worker test clip returned 59 frames with two detected hands in all 59, average round trip 53 ms, 19.1 observed tracking frames/s. MIDI test sink received 90 CC messages, and 34 more during playback. The audio track decoded.
- Portrait 1080 × 1920 at 30 fps, 74 frames. Landscape 1920 × 1080 at 60 fps, 125 frames. Local playback reported 6 and 10 dropped frames respectively. Offline output cadence exceeds measured detection cadence by interpolating pose and control data.
- The updated JS engine passed isolated tests at 44.1, 48 and 96 kHz. This is separate from browser integration. Run the checks above on the rebuilt page.

## Remaining release gates

1. Build native VST3 and AU. Test audio buses, recall, stale bridge frames, disconnection while Stutter is engaged, automated bypass and offline bounce. When recording Stutter, explicitly return Mix to 0 before stopping.
2. Measure render time under representative 64 and 128 sample buffers on Intel, Apple silicon and Windows x64 with camera, multiple instances and recording. Log audio dropouts separately from video frame drops.
3. Confirm Control Link in an actual host with two tracks, an external insert, and independent automation lanes. Record with Latch, disengage live input and compare Read against the take.
4. Test with the performer’s hand sizes, left/right swap, side lighting, fast crossings and occlusion. Check 0 and 100 repeatedly before a live set. Confirm device permissions with the performance network disconnected after caching model resources.
5. Cross-check camera and DAW timestamps with an audible and visible cue before a long performance. Move the final audio from the DAW into a video editor when exact sync is required.
