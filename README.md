# Gestalt 0.6

[![Build and test Gestalt](https://github.com/ianhuxx/Gestalt/actions/workflows/build.yml/badge.svg)](https://github.com/ianhuxx/Gestalt/actions/workflows/build.yml)

Control an eight-effect stereo rack with your hands. Use a camera or a recorded video, edit six lanes of motion, and send MIDI CC to other tracks. The plug-in and standalone app share the same C++ engine. Camera inference runs separately in a browser. The native audio callback never opens the camera or talks to the network.

## Get a build

| 0.6 development build | Contents | SHA-256 of the downloaded zip |
| --- | --- | --- |
| [Gestalt-Windows-x64](https://github.com/ianhuxx/Gestalt/actions/runs/49840595103/artifacts/17018744028) | VST3, EXE and camera controller | `1b2ddc7004a89d687e1c8e863022b96c3d8fa72dc009f251d484101fbb9267d2` |
| [Gestalt-Mac-universal](https://github.com/ianhuxx/Gestalt/actions/runs/49840595103/artifacts/17022660874) | VST3, AU, app and camera controller | `e8fba24677acf42867bbb9d7ca110682d5f95f07d6fd0480bced39edb28a622b` |

[Build log](https://github.com/ianhuxx/Gestalt/actions/runs/49840595103) · [Preview frame counts, CPU measurements and validation](VALIDATION.md) · [Source at e082060](https://github.com/ianhuxx/Gestalt/tree/e082060f396e3020c541610ae698891c81ea8deb)

The links above require a GitHub sign-in. These archives expire on March 16, 2027. For a newer build, visit [Build and test Gestalt](https://github.com/ianhuxx/Gestalt/actions/workflows/build.yml), open a successful run and scroll to **Artifacts**. These are development builds for testing. Windows builds are unsigned. Mac bundles use local ad hoc signing without Apple notarization.

| Target | Windows x64 | macOS Intel and Apple silicon |
| --- | --- | --- |
| VST3 | Copy the complete `Gestalt.vst3` directory to `C:\Program Files\Common Files\VST3` | Extract the VST3 archive into `~/Library/Audio/Plug-Ins/VST3` |
| Audio Unit | macOS only | Extract the AU archive into `~/Library/Audio/Plug-Ins/Components` |
| Standalone | Open `Gestalt.exe` | Extract the app archive and move `Gestalt.app` to Applications |
| Browser | Open `Gestalt.html` in Chrome or Edge | Open `Gestalt.html` in Chrome or Edge |

Restart or rescan your DAW after installing an effect. If the OS blocks a development build, use a local build from reviewed source. See [BUILD.md](BUILD.md) and [TESTS.md](TESTS.md).

## First performance

1. Insert Gestalt on a playing audio track. In the standalone app choose the audio interface and input from the device settings. Check your monitoring path before enabling live input. Start at low gain, preferably with headphones.
2. Select **Open controller** in the native window. Use this instance's newly opened page for **Link FX**. A separately opened HTML file can send MIDI and play browser audio but cannot directly write this native instance.
3. Choose **Starter** and **Start camera**. In **Calibrate**, check the left and right labels. For each hand, hold a relaxed fist through **Set closed**, then open your palm fully for **Set open**. Fist is 0%, open is 100%. Set **Near**, **Far** and **Zero twist** with both hands visible. Swap the output range endpoints to invert a gesture.
4. **Link FX** sends the browser rack to the native instance. Check the preset before linking. Right-hand openness sweeps cutoff, left wrist rotation changes filter peak and distance between hands sets reverb mix. Click any module name to reveal its three controls. In the browser, right-click a knob to bind a lane. Shift-drag adjusts finely and double-click resets the control. Manual adjustment disables the matching gesture lane.
5. For **Stutter · Tape Fragments**, play audio first, then pinch the right thumb and index finger. Release to let the original signal through. Right wrist rotation sets the next capture length within the preset range. The full dial spans 30–600 ms. Left-hand height sets the gate. Length is free-running in milliseconds.
6. Enable DAW automation writing only after checking the mappings. Select **Release** in the native editor before reading recorded DAW automation or bouncing. Finish a stutter take with its mix at zero.

**Signal path**

Drive → Filter → Phaser → Chorus → Tremolo → Stutter → Delay → Reverb

## Studio One / Fender Studio Pro 跨轨控制

要控制其他轨道的旋钮，可单独运行网页控制器。先准备好虚拟 MIDI 总线，macOS 可用 IAC。Windows 需要可用的虚拟 MIDI 端口。

1. 选 **Studio One · Global**。在 **Connect** 启用 MIDI，选好输出。在 Studio One 的 External Devices 里添加 New Keyboard，Receive From 选择同一端口。Send To 留空，以免回送。先关闭自动化写入。
2. 在 F3 混音台打开 External，双击设备，打开 MIDI Learn。在 Gestalt 的 **Studio One · Control Link** 页面逐行发送 CC。连续参数用 Knob，瞬时按钮用 Press/Release，自锁按钮用 On/Off。完成后退出 MIDI Learn。
3. 固定跨轨目标时关闭 Focus。先在 DAW 里动一下目标旋钮，回到 Gestalt 发送对应的 CC，再回到 DAW 点 Assign 或按 Alt / Option + M。换另一轨，用另一条 CC 重复操作。下表沿用预设的英文标签。可以换成任意宿主公开的目标，映射保存在宿主里。

| 手势 | 默认 CC | 建议目标 |
| --- | --- | --- |
| 右手张开 | 20 | Track 1 · Volume |
| 右腕转动 | 21 | Track 2 · Cutoff |
| 双手间距 | 22 | FX · Send |
| 左手捏合 | 23 | Delay · Bypass |
| 右手捏合 | 24 | Track · Mute |
| 左手高度 | 25 | Track 3 · Pan |

4. 配对页会进入 Hold。完成后解除 Hold，先确认手势对应正确，再用 Latch 写入。结束后停止写入，按 Hold 并切到 Read。仅能控制宿主公开的参数。浏览器不会读取其他插件的旋钮状态。

[Fender MIDI Learn](https://fenderstudiopromanual.fender.com/en/Content/Control_Link_Topics/Map_Your_Keyboard.htm) · [Control Link](https://fenderstudiopromanual.fender.com/en/Content/Control_Link_Topics/Control_Linking.htm) · [Automation](https://fenderstudiopromanual.fender.com/en/Content/Control_Link_Topics/Automation_with_Hardware.htm)

## Capture and playback

- The browser’s **Write** records local automation. Drag on a curve to edit it. **Read** plays the saved lanes using the controller clock, independently of the DAW transport. Use the DAW's own lanes for sample-aligned production work.
- **Video** can capture the displayed picture or a clean source with an editable take. Keep the source and the take together. Relink the original clip for offline rendering. Live recording can include the browser's synth or file playback. No DAW audio or microphone is recorded by the browser.
- **Render video** writes silent VP8 WebM, up to five minutes, with a regular 30 or 60 fps timeline. Portrait input stays vertical. The proof player checks frame order and plays a bounded queue in sequence. It can extend playback after a slow refresh. A 60 fps file does not double the original camera's spatial or temporal detail.
- Eco, Live and Fine target 15, 20 and 30 tracking updates per second. Output timing and pose interpolation are separate. Give browser permissions only to the local controller. Tracking loads MediaPipe Tasks Vision 0.10.21 from jsDelivr and a Google-hosted hand model. Test on the performance computer before relying on the cache. Video and landmarks are processed on the device.

## Development

Use this repository as the source of truth. Edit `Web/` and `Source/`. The controller is generated at build time. Commit source and tests together. Each code push to main starts the two-platform build. For design decisions and references see [DESIGN.md](DESIGN.md).
