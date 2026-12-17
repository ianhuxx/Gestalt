# Gestalt product roadmap

**0.7 development build · A performance you can reopen**

A musician should be able to shape eight bars with a hand, record the result and hear the same performance tomorrow with the camera off. Use this as the beta decision. Keep public distribution on hold until the clean-install, session and performance tests pass.

[What works today](VALIDATION.md) · [How to install and release](README.md#deployment-guide) · [Test procedures](TESTS.md)

## What changed and what still matters

| Priority | Implemented in [0.7](https://github.com/ianhuxx/Gestalt/tree/25d01b8be8e344543f685a7a7d2ad237df515d93) | Next decision |
| --- | --- | --- |
| P0 · Protect a take | Stutter release on control loss, switch release in MIDI export, movement before taking control, explicit rack transfer and undo, project recall of active routes and calibration | Verify two tracks and actual host automation across interruptions and project reopen. A failed take blocks a broader beta. |
| P0 · Install reliably | Intel and Apple silicon CI, Mac packaging after AU tests, portable tracker with integrity checks | Sign and verify clean installs. Test cold camera startup with the network physically disconnected. |
| P1 · Find a sound | **Try Tremolo**, Pulse and Chop presets, tempo divisions for Tremolo and Stutter, corrected feedback readouts | Observe whether musicians can identify the active destination, move a parameter and record an eight-bar performance. |
| P1 · Share a performance | Stereo bounce import, audio offset, real-time file playback and silent frame review | Improve review speed on slow displays. Test a complete song with realistic footage and compare exported sound to the DAW. |

[Evidence and limits](VALIDATION.md) separate automated, simulated and outstanding real-world checks.

## Who to build for first

Start with a producer or guitarist who already uses a DAW, has a webcam and wants to perform a filter sweep, reverb throw or repeated slice in one take. Start testing in Studio One / Fender Studio Pro with VST3. Use Logic with AU as the second host to catch format-specific issues. These are proposed test targets.

The most useful demo is one uninterrupted take. Play a dry guitar loop, open a fist to reveal the high end, pinch one beat, release it, then play the written automation back with the controller closed. If the second pass differs, the user has to repair the session before they can share it.

**Primary measure** · Count musicians who can record, save, close, reopen and replay an eight-bar pass without help, divided by everyone who starts the test. An installation failure counts. Aim for 4 of 5 in a moderated pilot. Report the counts and where each person stopped. No user baseline has been measured.

## Acceptance tests for 0.7

Use a copy of the project. The [original 0.6 review](https://github.com/ianhuxx/Gestalt/blob/fd47788e309f03d6eb915b94e297d7ce27520ddb/ROADMAP.md) explains why these cases were chosen. No commercial DAW or musician pilot result is implied by the proposed criteria.

### 1. End every live gesture cleanly

Test browser, native and MIDI release separately. Check that a host automation change made after the last live write survives disconnect. Pay attention to a held switch when changing scenes or muting a lane.

**Exit test.** Hold a pinch on a playing loop. Separately open the hand, hide it, press Hold, unlink, mute the lane, change preset, close the tab, interrupt the bridge and select native Release. Repeat each 20 times at 48 kHz with 64 and 128 sample buffers. Require zero stuck loops, zero unintended toggles and balanced host gesture begin/end events. Record recovery time separately for explicit stops and timeouts. Replay with the controller closed.

### 2. Keep the sound when connecting and reopening

Verify the trigger and continuous paths separately. **Link FX** waits for movement on continuous lanes. Press/release values can act immediately. Confirm **Apply entire rack** and **Undo rack** affect only the target instance. Export a calibrated preset and a second copy with calibration deselected. Device permissions and live arming must stay off after reload.

**Exit test.** Put different sounds on two tracks, change an unmapped knob and disable a module on each. Link one instance, move one hand, save, close everything and reopen on a different port. Verify the untouched track, unmapped values, switches, route ranges and host automation. Import a 0.6 preset and take. Repeat ten times with no unintended writes.

### 3. Make the first minute audible

Start with **Try Tremolo** and compare Pulse to Chop. Then leave the synth and perform on an actual DAW track. If people hear the wrong source or write to the wrong destination, prioritize a clearer track indicator over a larger preset bank.

**Exit test.** In a fresh profile, time five first-time musicians from opening the controller to hearing their own intentional sweep. Target at least four within 60 seconds without coaching. Separately record time from download to first sound, including permission prompts. Ask each person to identify the controlled track before enabling automation.

### 4. Ship a repeatable installation

Both Mac architectures now run native checks. Verify the release identity and licensing inputs using the [release procedure](README.md#deployment-guide). Exercise **Connect → Prepare offline file** online and **Load file** with an empty browser cache offline.

**Exit test.** On clean machines install the downloaded packages, scan both formats where applicable, grant and deny permissions, upgrade, remove and restore the previous version. Verify the actual publisher and checksums. Try a cold, disconnected start with an empty cache. Always preserve manual audio. Advertise offline gestures only if that test tracks both hands.

## Beta decision

Run this sequence on copies of projects. Save version numbers and anonymized results with the candidate. Collect recordings only with the tester’s permission.

| Test | Proposed pass condition | Decision if it fails |
| --- | --- | --- |
| Unassisted eight-bar session | At least 4 of 5 complete the full save/reopen task. All five can stop live control. | Fix the earliest repeated failure and rerun with new participants. |
| Real-time stability | 30 minutes at 48 kHz / 128 samples with two instances, one active camera and host automation. Zero attributable audio dropouts, stuck triggers, crashes or writes to the other track. Repeat at 64 samples before claiming that buffer. | Hold the affected configuration out of the beta. Compare with camera off and host bypassed. |
| Response | Measure at least 50 open/close transitions with hand and resulting audio on a shared recording. Report median and 95th percentile per device, tracking mode and smoothing setting. Compare Live 20 and Fine 30. | Identify delay from capture, inference, smoothing, dispatch or the audio buffer before choosing a default. |
| Playback | Reopen the same project ten times. Camera stays off. Compare the written automation, Stutter ends and bounced output against the saved reference. | Stop rollout on lost state, unintended automation or a sustained slice. |
| Video | Render a three-minute performance at 1080p60 in both orientations. Decode all 10,800 expected frames per exact 180-second clip. Measure preview duration, export duration and peak memory separately. | Limit published performance claims to verified durations and devices. |

**Test record** · Build SHA / package hash / OS and CPU / DAW and format / interface and buffer / browser and tracker / smoothing / first audible change / session replay / recovery time / dropouts / blocker and repro steps.

## Next work in order

1. **Audio QA** runs the two-track interruption matrix in Studio One / Fender Studio Pro on Windows and Logic on Mac. Attach anonymized automation and bounce comparisons and flag every unexpected write.
2. **Release engineering** validates a signed test installer on clean machines, including an upgrade and rollback. Record the OS, host and build digest. Keep the ad hoc downloads for development only.
3. **Video engineering** profiles frame presentation, decoder queue depth, memory and final file playback separately. Include a throttled display and record peak memory for the three-minute export.
4. **Product** observes the five-person pilot. Fix the first repeated failure and rerun the affected task with new participants. Collect recordings only with consent.

## Further product decisions

| Priority | Improvement | Evidence to collect |
| --- | --- | --- |
| Next | Test a tempo change across the middle of a slice. Decide whether an optional beat-aligned retrigger belongs alongside the current tempo-following mode. | Compare a sustained note and rhythmic loop at several tempos. Look for clicks, unexpected restarts and audible timing errors. |
| Next | Add a visible sync cue if manual audio offset is hard to set. | Ask three performers to export a complete clip. Record time to first satisfactory alignment and compare its first and last transient. |
| Explore | Reuse personal presets across browser origins. | Count how often users lose a personal preset after moving projects or changing ports. Active session recall and a portable preset bank solve different needs. |
| Defer | More effects, visual skins and a preset marketplace. | Revisit once musicians can reliably install, perform and reopen a set and describe a missing musical use. |
