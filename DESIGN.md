# Gestalt · Interaction notes

## Performing from a DAW

Keep the signal chain readable while editing a detail. Drive through Reverb stay in processing order across the bottom of the native editor. Choose the name of a module to bring its three parameters forward. Its power switch is independent. Choosing another module never changes the sound. The main dial stays available for each effect.

The central span value sits between mirrored left and right readings. A dash means there is no measurement. A closed hand reads zero. Twist has a center reference, signed degrees and a tick scale. Openness has a percentage and a filled bar. A color change never carries a performance instruction by itself. **Release** is always visible because it ends live editing before host playback.

| Module | Primary | Detail | Detail |
| --- | --- | --- | --- |
| Drive | Mix | Gain | Tone |
| Filter | Cutoff | Peak / Q | High-pass blend |
| Phaser | Mix | Rate | Feedback |
| Chorus | Mix | Depth | Rate |
| Tremolo | Depth | Rate | Shape |
| Stutter | Mix / trigger | Length | Gate |
| Delay | Mix | Time | Feedback |
| Reverb | Mix | Decay | Tone |

Tremolo and Stutter also have a native tempo menu. In **Free**, the rate or length dial is editable. Selecting a note division preserves that value and displays the derived frequency or slice length. The host supplies the tempo. The browser demo uses the free-rate controls.

The response graphics illustrate the controls. They do not measure the output spectrum. The native window starts at 920 × 574 and scales as a unit. Adjustment targets remain aligned with their numeric labels. The native display polls at 20 Hz independently of audio processing.

## Camera controller

**Perform** puts the real camera or loaded clip next to the six route slots. **Effects** opens the editor. **Automation** shows the recorded gesture lanes. Inspect one route at a time. Use the lane number to mute it, S to solo it and Active only to hide unused controls. An inverted range changes a destination without altering the hand calibration shared by other routes.

**Prism, Halo, Radar, Contour, Staff, Chrome, Ink** and **Clean** share the same fitted video bounds. Clean removes drawing. In the other modes, points come from the detector or recorded poses. Gestalt draws no substitute hands when tracking is lost. Silent frame review uses a bounded decode queue and can run slowly to preserve frame order. **Play with sound** or **Play file** switches to real-time playback of the export. Gestalt takes the optional audio from a local DAW bounce, with an adjustable start offset.

## Design references

- [Archetype Tim Henson X](https://neuraldsp.com/manual/archetype-tim-henson-x) and [Petrucci X](https://neuraldsp.com/plugins/archetype-petrucci) informed the split between global controls and a selected effect with physical dials.
- [GetGood Drums mixer](https://support.ggd.co/hc/en-us/articles/31476720068503-Mix-your-drums) informed the repeated strips and independent solo / mute actions.
- [ROLI Cypher2](https://roli.com/us/experience/cypher2) provided a modulation workflow reference. Gestalt allows assignment from a destination knob or a route.
- [FabFilter Pro-Q](https://prod.fabfilter.com/help/pro-q/using/fullscreenandresize) informed separate compact editing and expanded viewing.
- [Jasmine Sokko’s performance notes](https://www.youtube.com/watch?v=0sG1DDCEqRc) describe hand tracking and musical control. Gestalt keeps performance video and measured landmarks together. All graphics and controls are drawn by the application.
