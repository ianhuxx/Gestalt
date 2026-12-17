# Gestalt product roadmap

**Recommendation for 0.7 · A performance you can reopen**

A musician should be able to shape eight bars with a hand, record the result and hear the same performance tomorrow with the camera off. Make that the next beta’s defining test. Keep 0.6 labeled as a development build until the release checks pass.

[What works today](VALIDATION.md) · [How to install and release](README.md#deployment-guide) · [Test procedures](TESTS.md)

## 0.7 implementation update

The development branch now includes Stutter release handling, guarded linking with an explicit rack transfer and undo, project-based controller recall, calibration export, Pulse and Chop tremolo presets, native tempo divisions and feedback scale fixes. The controller can verify and load a portable tracker file, mux a DAW bounce with the video, and switch between real-time sound and silent frame review. CI now includes both Mac architectures and stages the Mac download after AU checks. The findings below refer to the original 0.6 review. Keep the hardware, user and distribution checks open until verified.

## Who to build for first

Start with a producer or guitarist who already uses a DAW, has a webcam and wants to perform a filter sweep, reverb throw or repeated slice in one take. Start testing in Studio One / Fender Studio Pro with VST3. Use Logic with AU as the second host to catch format-specific issues. These are proposed test targets.

The most useful demo is one uninterrupted take. Play a dry guitar loop, open a fist to reveal the high end, pinch one beat, release it, then play the written automation back with the controller closed. If the second pass differs, the user has to repair the session before they can share it.

**Primary measure** · Count musicians who can record, save, close, reopen and replay an eight-bar pass without help, divided by everyone who starts the test. An installation failure counts. Aim for 4 of 5 in a moderated pilot. Report the counts and where each person stopped. No user baseline has been measured.

## What 0.6 proves

| Evidence | What remains open |
| --- | --- |
| [Windows and Intel Mac CI](https://github.com/ianhuxx/Gestalt/actions/runs/49840595103) exercised the DSP, loopback bridge and VST3 test host. The Mac job also rendered AU audio and passed `auval`. | Physical audio interfaces, Apple silicon execution, commercial DAW routing and long sessions. A universal binary alone cannot answer these. |
| [Recorded DSP benchmarks](VALIDATION.md) measured 1.38% and 2.47% of one core on two hosted runners at 48 kHz / 128 samples. | Worst audio callback time, dropouts with camera tracking and gesture-to-audio latency. Average render time cannot predict a late buffer. |
| All frames were drawn in four short 1080p60 preview fixtures, including two delayed refreshes. | Sustained playback, audiovisual sync and memory use over a song. These fixtures ran for roughly two seconds each. |

## What to build next

The order below reflects the cost of a failed take. Work on distribution can proceed alongside the first two fixes. The exit tests describe proposed criteria.

### 1. End every live gesture cleanly

**Finding.** With Tape Fragments, the [browser bridge](Web/controller.js) sent Stutter Mix `10000` on pinch, `-1` on Hold or Unlink and `0` on an open pinch. This was reproduced at the packet level. In [Processor.h](Source/Processor.h) a fresh `-1` ends the edit without resetting the value. The timeout and native Release paths only clear a slice while the mix is still marked as touched. A loop can therefore persist. An audible failure in a commercial DAW still needs confirmation.

**Change.** End a live momentary trigger before relinquishing control. Keep ordinary continuous values and intentional toggles intact. Make native Release work even if the browser has already gone away. Cover browser audio, the native effect and MIDI output where connected. Protect host-owned automation.

**Exit test.** Hold a pinch on a playing loop. Separately open the hand, hide it, press Hold, unlink, mute the lane, change preset, close the tab, interrupt the bridge and select native Release. Repeat each 20 times at 48 kHz with 64 and 128 sample buffers. Require zero stuck loops, zero unintended toggles and balanced host gesture begin/end events. Record recovery time separately for explicit stops and timeouts. Replay with the controller closed.

### 2. Keep the sound when connecting and reopening

**Finding.** [Link FX](Web/controller.js) briefly enables transmission of all 24 controls and eight switches. An old browser preset can replace a carefully adjusted native sound. [Browser saves](Web/routing.js) use origin-scoped local storage while [the bridge](Source/Bridge.h) chooses a new local port. A reopened session may have a different preset bank. Preset export omits calibration. The DAW stores native parameters separately.

**Change.** Open disconnected and show the target instance. Default to moving only mapped parameters after the performer takes control. Offer a separate, explicit **Apply entire rack** action with undo. Store a versioned routing snapshot with each instance. Keep calibration as a reusable, opt-in device profile. Never restore live arming or device permissions automatically.

**Exit test.** Put different sounds on two tracks, change an unmapped knob and disable a module on each. Link one instance, move one hand, save, close everything and reopen on a different port. Verify the untouched track, unmapped values, switches, route ranges and host automation. Import a 0.6 preset and take. Repeat ten times with no unintended writes.

### 3. Make the first minute audible

**Finding.** Browser preview audio, direct FX linking and external MIDI need different launch paths. A user can see moving hands in the wrong tab while hearing no change on the track.

**Change.** Offer **Try a sound**, **Play this track** and **Control another track** on the first screen. Show the active destination, detected hand and last value sent. Use one right-hand cutoff sweep first. Add the second hand and advanced routing after the first audible change. When a link is unavailable, say which window to open.

**Exit test.** In a fresh profile, time five first-time musicians from opening the controller to hearing their own intentional sweep. Target at least four within 60 seconds without coaching. Separately record time from download to first sound, including permission prompts. Ask each person to identify the controlled track before enabling automation.

### 4. Ship a repeatable installation

**Finding.** [The build workflow](.github/workflows/build.yml) uploads the Mac archive before AU validation. Downloads require GitHub access and expire. Development outputs lack distribution signatures. [Tracking](Web/vision.js) depends on two remote hosts.

**Change.** Move artifact publication after validation. Test Apple silicon alongside Intel. Follow the [release procedure](README.md#deployment-guide) with protected signing, reviewed licences, a Mac PKG and a Windows ZIP. Before promising offline camera use, verify redistribution rights and package pinned tracker assets locally or provide a verified download with a readiness check.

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

## Sequence and accountability

| Milestone | Lead | Deliverable |
| --- | --- | --- |
| First internal build | Audio and controller engineering | Reproduce the held slice in a host, add failing tests, implement release handling and verify against the previous version. |
| Second internal build | Plug-in and UX engineering | Ship conservative linking, per-instance recall and a single-gesture introduction. Test old sessions before changing any parameter display. |
| Parallel release work | Release engineering and publisher | Decide the signing identity and licensing path, prepare clean-machine packages and record the tested compatibility matrix. |
| Moderated pilot | Product and QA | Watch five musicians complete the task without help. Record failures and decide which configurations are ready for a public beta. |

## After the beta

| Priority | Improvement | Evidence to collect |
| --- | --- | --- |
| Next | Match feedback readouts. The [browser](Web/core.js) shows 76% for Phaser and 88% for Delay at full travel. The [native display](Source/Processor.h) shows 100% for both. | Choose one display convention for all surfaces. Test minimum, midpoint and maximum while preserving stored automation values. |
| Next | Add tempo-synced Stutter lengths with the existing free-time mode available. | Compare a one-beat hold and release at several tempos and across a tempo change. Require old sessions to sound unchanged. |
| Explore | Pair a DAW bounce with video using a visible sync cue and offset control. | Ask three performers to export a publishable clip. Measure sync drift at the first and last transient and time spent in an external editor. |
| Defer | More effects, visual skins and a preset marketplace. | Reconsider once the current rack can be installed, performed and recalled reliably and testers identify a missing musical use case. |
