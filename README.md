# Gestalt 0.7

[![Build and test Gestalt](https://github.com/ianhuxx/Gestalt/actions/workflows/build.yml/badge.svg)](https://github.com/ianhuxx/Gestalt/actions/workflows/build.yml)

Close your right hand to darken a guitar loop. Open it to bring the highs back. Spread both hands to push the sound into reverb. Gestalt turns a camera or recorded video into six control lanes for an eight-effect rack, your DAW or both.

**Development build** · Windows x64 VST3 and standalone · macOS universal VST3, AU and standalone · Chrome or Edge controller

[Tremolo](#play-tremolo) · [Install](#get-a-build) · [First performance](#first-performance) · [Studio One](#studio-one-and-fender-studio-pro) · [Save a session](#save-and-reopen) · [Troubleshoot](#troubleshooting) · [Deploy](#deployment-guide) · [Product roadmap](ROADMAP.md)

## Play Tremolo

Click **Try Tremolo** in the browser to play a synth loop or the audio you already loaded and open the three controls. **Pulse** starts at 3.5 Hz. Open your right hand for depth, rotate the right wrist for speed and open the left hand to square off the wave. **Chop** starts at 7 Hz and uses right-hand height for speed and wrist rotation for shape. **Perform** returns to the camera view.

**To hear these presets on a DAW track**, open the controller from that track, select **Tremolo · Pulse** or **Tremolo · Chop** in the preset menu and leave the browser synth stopped. With automation writing off, choose **Link FX → Rack… → Apply entire rack** to copy the preset sound. This changes the whole rack. **Undo rack** restores your previous settings and unlinks. To keep your current sound, use **Link FX** alone and move the mapped lanes.

In the native editor select **Tremolo** or **Stutter**. The menu below the curve switches between **Free**, quarter, eighth, eighth-triplet, sixteenth and thirty-second notes. Host tempo sets the pulse period or the next slice length. No phase reset or trigger quantization is applied. With no host BPM, 120 BPM is used. Synced slices are limited to 30–1,000 ms. **Free** restores the saved rate or length. The browser preview uses free timing.

## Pick a starting point

| I want to… | Open | First check |
| --- | --- | --- |
| Hear a gesture without a DAW | `Gestalt.html` in desktop Chrome or Edge | Pick **Starter**, turn the volume down, click **Play synth**, then **Start camera**. Watch **R · OPEN** as you make a fist. |
| Play an effect on a track or instrument | Gestalt in the DAW or standalone → **Open controller** | Use the tab opened by that instance. After **Link FX**, the native Filter cutoff should move. No MIDI cable or Python needed. |
| Control other tracks | Browser → **Studio One · Global** → **Connect** | Pair one CC with automation writing off. Confirm only the intended track moves. |
| Rehearse the same movement twice | Browser → **Video → Open + write** | Choose a short clip. Check **Automation** for curves, then use **Read**. |

The native audio engine runs independently of tracking. The browser processes camera frames locally and downloads [MediaPipe Tasks Vision 0.10.21 and a hand model](Web/vision.js) from jsDelivr and Google Storage. Manual native effects still work without the browser.

### Prepare for an offline performance

1. In a desktop Chromium browser, stop capture and playback. Choose **Connect → Prepare offline file** while online. Gestalt downloads about 18 MB, verifies four pinned SHA-256 hashes and saves a `.gestalt-tracker` file. Keep it alongside your set.
2. In each new controller tab choose **Connect → Load file** and select that file. Look for **Offline tracker verified**, then start the camera. The verified loader, SIMD WebAssembly runtime, JS module and model stay local to that tab. **Use online** returns to network loading.
3. Before a show, start a new tab with the network disconnected and test both hands. Use the current browser and a CPU with WebAssembly SIMD support. If loading fails, reconnect, prepare a new copy using the same controller version and retry. A hash mismatch blocks the import. [Asset manifest](Web/tracker.js) · [Tracker test](Tests/offline.html)

## Get a build

Download a **0.7 development build** from the [verified run](https://github.com/ianhuxx/Gestalt/actions/runs/50147564179) for [commit 25d01b8](https://github.com/ianhuxx/Gestalt/tree/25d01b8be8e344543f685a7a7d2ad237df515d93). Sign in to GitHub first. These two artifacts expire on **2027-03-17**.

| 0.7 development build | Contents | SHA-256 of the downloaded ZIP |
| --- | --- | --- |
| [Gestalt-Windows-x64](https://github.com/ianhuxx/Gestalt/actions/runs/50147564179/artifacts/17159607465) | VST3, EXE and camera controller | `0c75912d04ecbfff2c074669ed27a2bd751fcf882b4a3c7ea5cfb9ecfe83d528` |
| [Gestalt-Mac-universal](https://github.com/ianhuxx/Gestalt/actions/runs/50147564179/artifacts/17160569021) | VST3, AU, app and camera controller | `12dd512778b6bc7a554f87da9c967bb452376db83c469e663ad2868e18609370` |

[Test results and known limits](VALIDATION.md) · [Previous 0.6 downloads and hashes](https://github.com/ianhuxx/Gestalt/blob/fd47788e309f03d6eb915b94e297d7ce27520ddb/VALIDATION.md#package-checksums)

For another build, open [Actions](https://github.com/ianhuxx/Gestalt/actions/workflows/build.yml), select a run with all jobs green and use **Artifacts**. Starting with 0.7, the Mac upload follows direct AU rendering and Apple validation on the Apple silicon job. Wait for the independent Intel check too. Compare the **outer ZIP** to the digest for that exact run before extracting it.

- **Windows** · `Get-FileHash .\Gestalt-Windows-x64.zip -Algorithm SHA256` in PowerShell. The binaries are unsigned.
- **Mac** · `shasum -a 256 Gestalt-Mac-universal.zip` in Terminal. The bundles are ad hoc signed and have no Apple notarization. Unzip the outer archive, then use Archive Utility on the inner ZIPs you want.

If security software blocks a development build, [build reviewed source locally](BUILD.md) or wait for a signed release. Keep OS protections enabled.

Close the host before installing. Use one format per track. The standalone app and the plug-ins install separately.

| Target | Windows x64 | macOS Intel and Apple silicon |
| --- | --- | --- |
| VST3 | Copy the complete `Gestalt.vst3` directory to `C:\Program Files\Common Files\VST3` | Extract the VST3 archive into `~/Library/Audio/Plug-Ins/VST3` |
| Audio Unit | macOS only | Extract the AU archive into `~/Library/Audio/Plug-Ins/Components` |
| Standalone | Open `Gestalt.exe` | Extract the app archive and move `Gestalt.app` to Applications |
| Browser | Open `Gestalt.html` in Chrome or Edge | Open `Gestalt.html` in Chrome or Edge |

Reopen the host, rescan effects and insert **Gestalt** on a mono or stereo audio track. [Validation notes](VALIDATION.md) cover the automated hosts and short video fixtures. A universal Mac build includes both CPU architectures. The 0.7 build runs its Mac tests on both Intel and Apple silicon.

## First performance

1. **Start with sound.** Loop a bright part at low volume. In standalone, select the audio interface, input and output. Use headphones when monitoring a live input. Leave host automation writing off.
2. **Open the right tab.** Click **Open controller** on the target instance. Select **Starter** in that tab, then **Start camera**. Allow camera access there. If using browser audio alone, skip the native controls.
3. **Calibrate.** Check hand labels first. **Swap L/R** clears calibration. In **Calibrate**, select a hand, click **Set closed** and hold a relaxed fist through the countdown. Repeat with **Set open** and a flat palm. Check 0–100%. Repeat for the other hand. Use both hands for **Near**, **Far** and **Zero twist**. Choose **Back** to resume routing.
4. **Check before linking.** **Link FX** sends active gesture lanes after movement. It keeps unmapped knobs and switches in place. Press/release lanes, Stutter, deliberate knob edits and recorded automation can act immediately. **Rack… → Apply entire rack** explicitly sends all knobs and switches. **Undo rack** restores the previous rack and disconnects control. Stop writing before either action. Open and close your right hand. With Starter, Filter cutoff moves from about 255 Hz to 20 kHz. Left wrist rotation controls Peak/Q. Distance between hands sets Reverb mix.
5. **Keep a take.** Enable host automation writing for the intended parameters, perform a short pass, end momentary gestures, stop writing and select **Release** in the native editor. Switch the host to **Read**. Play back with your hands down and check the bounce.

**Signal path** · Drive → Filter → Phaser → Chorus → Tremolo → Stutter → Delay → Reverb

Click a module name to see its three controls. In the browser, right-click a knob to assign a lane, Shift-drag for fine adjustment or double-click to reset. Manual adjustment mutes that knob’s route. Click the lane number to re-enable it. Reverse a range by swapping its endpoints.

**Stutter · Tape Fragments** captures audio already playing. Pinch your right thumb and index finger to loop it. Right wrist rotation sets the next slice length, left hand height sets the gate and left hand openness adds delay. The free length dial spans 30–600 ms. The native sync menu can instead follow tempo.

> **Before Hold, Unlink FX or playback, open the pinch and confirm Stutter Mix reaches 0%.** Hold suspends output. Unlink stops sending FX changes. Version 0.7 clears a live Stutter trigger when the controller relinquishes it. Version 0.6 can leave the last mix in place. If a loop persists, bypass the effect, stop host writing, click native **Release** and manually set **Stutter Mix** to zero. Check the automation lane before re-enabling the effect.

## Studio One and Fender Studio Pro

Use **Studio One · Global** in the browser for cross-track control. The native effect accepts audio. The browser sends MIDI CC.

1. Create a virtual MIDI bus (IAC on macOS or a virtual loopback port on Windows). In **Connect → Enable MIDI devices**, select that output. In the DAW, add **New Keyboard**, set **Receive From** to the bus and leave **Send To** empty to avoid feedback.
2. Open the mixer’s **External** panel, double-click the device and enable **MIDI Learn**. In **Connect → Studio One · Control Link**, click each lane once. The guide holds live output. Use Knob for continuous values, Press/Release for a gate and On/Off for a toggle. Exit Learn.
3. For fixed targets, turn off Focus. Move the destination in the DAW, send the matching CC from the guide and use Assign or Alt/Option + M in the DAW. Repeat for each target. **Export map** saves a reference sheet. The DAW holds the actual assignments.
4. Choose **Done · stay held**, then **Resume**. Test each destination before writing automation. Finish with writing off and the host in **Read**.

The default suggestions are CC20 volume, CC21 cutoff, CC22 send, CC23 delay bypass, CC24 mute and CC25 pan. Host mappings can differ. The browser cannot read another plug-in’s knob positions.

<details>
<summary>中文 · Studio One / Fender Studio Pro 跨轨控制</summary>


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

配对页会进入 Hold。完成后解除 Hold，先确认手势对应正确，需要录制时再用 Latch 写入。结束后停止写入，按 Hold 并切到 Read。仅能控制宿主公开的参数。浏览器不会读取其他插件的旋钮状态。

[Fender MIDI Learn](https://fenderstudiopromanual.fender.com/en/Content/Control_Link_Topics/Map_Your_Keyboard.htm) · [Control Link](https://fenderstudiopromanual.fender.com/en/Content/Control_Link_Topics/Control_Linking.htm) · [Automation](https://fenderstudiopromanual.fender.com/en/Content/Control_Link_Topics/Automation_with_Hardware.htm)

</details>

## Save and reopen

| Keep | Save now | Restore later |
| --- | --- | --- |
| Native sound and host automation | Save the DAW project after **Release** | Reopen the project in **Read**. Check playback before linking. |
| Routes, response curves, smoothing, MIDI assignments and rack | Preset save icon → **Export JSON** (`.gestalt-preset.json`) | Open the intended instance’s controller, **Import JSON**, check the rack, recalibrate and reconnect ports. Resume when ready. |
| Editable performance | **Automation → Save take** (`.gestalt.json`) plus the original clip | **Automation → Import**, then **Render video → Relink original video** if needed. **Write** replaces the current take. |
| Portable controller data | **Record MIDI** and click again to save, or **Export MIDI** from a take | Import the `.mid` into the DAW and check timing and CC routing. |

Version 0.7 stores the active controller profile, calibration and hand labels with the native instance. Wait for the controller to sync before saving the project. Reopen its controller after restoring host state. The standalone browser page keeps its personal library in browser storage. A new native controller tab restores just the active session profile. Export any other custom presets before closing it. Export a preset to move it between instances. **Include hand calibration** is optional and checked by default. Hardware and live arming stay off. Keep exports with the project. The local controller URL is temporary and private.

## Capture and playback

- **Write** records six local lanes. Drag on a curve to edit it. **Read** uses the browser clock. Use the DAW’s own automation for a production bounce tied to its transport.
- **Video → Capture source + write** keeps clean footage for re-editing. **Record + write** records the display and motion. Display recordings can include the browser synth or file if already playing. Browser capture excludes DAW and microphone audio.
- **Render video** exports VP8 WebM up to five minutes long, in 720p30, 1080p30 or 1080p60. Portrait input stays vertical. A 60 fps export can repeat source frames.
- For sound, bounce a mono or stereo PCM WAV from your DAW starting at the first frame of the take. Choose **Render video → Add DAW mix**, then **Render WebM**. Set **Audio offset** in milliseconds if needed. Enter `125` to delay the sound by one eighth of a second or `-125` to trim that much from the front. The mix is padded or trimmed to video length and encoded locally as stereo Opus at 48 kHz. Use a file up to 128 MB and a browser with WebCodecs Opus encoding. Remove the mix to export silent video. Retain the WAV for mastering.
- **Play with sound** opens real-time playback of the saved file. **Frame review** is silent and can slow down to show every picture in order. Keep the tab visible. The session JSON excludes the mix and original clip. Relink them for a new export.
- Eco, Live and Fine target 15, 20 and 30 tracking updates per second. Tracking, preview and export run on different clocks. [Test procedures](TESTS.md) include portrait, landscape and delayed refresh cases.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| No **Link FX**, or the wrong track moves | Click native **Release** on the old instance. Close its tab. Use **Open controller** on the correct track. A standalone HTML tab has no native link. |
| Camera will not start | Check permissions and close other camera users. For a model error, check `cdn.jsdelivr.net` and `storage.googleapis.com`. Stop the camera and try **Calibrate → Processor → CPU**. For file permission issues use the local launcher below. |
| A hand moves but a knob stays still | Check **Resume**, **Back** out of calibration, clear Solo and enable the lane. Verify the module is on and the destination is correct. |
| No plug-in after a scan | Check the whole bundle is in the right folder with no extra nesting. Check both user and system Mac folders for duplicates. Rescan. For AU run `auval -v aufx Gstf Gest` after installation. |
| Playback fights the live controls | End the pinch, confirm zero mix, stop writing and select **Release**. Disable external MIDI output if a separate controller also drives the track. |
| Video stutters or has no audio | Try **Live 20** or **Eco 15**, keep the tab visible, then inspect the exported file separately. Add a DAW mix at render time and choose **Play with sound**. If review is slow, choose **Play file** for real-time playback of a silent render. |

[Report a reproducible issue](https://github.com/ianhuxx/Gestalt/issues/new) with build SHA, OS and CPU, DAW and plug-in format, sample rate and buffer, browser, tracking mode, preset, expected result and steps. Omit controller URLs, credentials, personal footage and private sessions.

## Deployment guide

**For maintainers.** [build.yml](.github/workflows/build.yml) tests and packages development builds on code pushes to `main` and manual dispatch. Markdown-only pushes skip it. There is no automated signing, notarization, installer or release publication in this workflow. The signing recipes below are proposed operator procedures. They still need a credentialed run and clean-machine validation.

[Build](#1-build-from-source) · [macOS](#2-sign-and-notarize-macos) · [Windows](#3-sign-and-package-windows) · [Automate](#4-automate-a-release) · [Verify and publish](#5-verify-and-publish) · [Roll back](#6-upgrade-or-roll-back)

### 1. Build from source

Use a clean checkout of the same approved commit on each platform. Install Git, Python 3.9+, current Node.js for tests, CMake 3.22+ and a C++17 toolchain. The native build fetches JUCE 8.0.12 or accepts `-DGESTALT_JUCE=/absolute/path/to/JUCE`. Use `python3` where the Python 3 executable has that name.

```sh
git clone https://github.com/ianhuxx/Gestalt.git
cd Gestalt
git rev-parse HEAD
python BuildTools/assemble.py
node Tests/core.test.cjs
node Tests/studio.test.cjs
node Tests/rack.test.cjs
node Tests/display.test.cjs
node Tests/proof.test.cjs
python -B Tests/osc_test.py
```

Stop on any failed command. Edit `Web/` and `Source/`, then rebuild. Native builds embed the generated controller. Editing the downloaded HTML leaves the plug-in unchanged.

| Output | Requirements and command | Collect from |
| --- | --- | --- |
| Windows x64 | VS 2022 Desktop development with C++ and Windows SDK. Run `.\Build-Windows.cmd` from PowerShell. | `build-win/Gestalt_artefacts/Release` |
| Mac universal | Full Xcode selected. Run `bash Build-Mac.command`. The deployment target is macOS 11. | `build-mac/Gestalt_artefacts/Release` |
| Browser and optional OSC | After assembly, run `python Start.py --no-browser`. Open [the local controller](http://127.0.0.1:47963/Gestalt.html). | `Gestalt.html` beside `Start.py`. Stop with Ctrl+C. |

For OSC, enable **Connect → Send OSC** on the launcher page. Lanes send floats from 0 to 1 on `/gestalt/1` through `/gestalt/6` to 127.0.0.1 UDP 9000. Change the destination with `--osc-port 9100`. Keep this service local. For browser-only hosting, copy `Gestalt.html` to the static host as `index.html`, serve it over HTTPS and test camera and MIDI permissions in a fresh profile. Keep a versioned copy of the previous file for rollback. Direct FX linking belongs to the page served by the native instance. OSC requires the Python launcher.

**Before distributing a build**

- Match the version in [CMakeLists.txt](CMakeLists.txt), the controller’s visible version, release notes and tag. Record the commit, dependency revisions, tools and test run. Keep plug-in IDs, parameter indices and AU version hints stable for existing sessions.
- Confirm the project’s distribution terms and the applicable [JUCE 8.0.12 licence](https://github.com/juce-framework/JUCE/blob/8.0.12/LICENSE.md). Review the bundled SDKs, codecs, MediaPipe runtime and model separately. Prepare the applicable licences, attribution and source materials. The recipes expect a reviewed, nonempty `NOTICES.txt` in the checkout root. This is a release input the build does not generate.
- Choose who signs the software. The verified publisher can be visible to users. Register the legal entity if the signature must identify the company. Keep credentials and private keys outside Git and the package.

### 2. Sign and notarize macOS

The target is one Developer ID installer for the app, VST3, AU and browser controller. This is direct distribution outside the Mac App Store. Only the final PKG is covered by this recipe. Do not publish the intermediate ZIPs as notarized downloads.

<details>
<summary>Apple enrollment, signing, installer and Gatekeeper checks</summary>

1. [Enroll with Apple](https://developer.apple.com/programs/enroll/) using two-factor authentication. US membership is $99 per year. The Account Holder can request [Developer ID certificates](https://developer.apple.com/help/account/certificates/create-developer-id-certificates). Use **Developer ID Application** for the three executable bundles and **Developer ID Installer** for the PKG.
2. On the signing Mac, create [certificate signing requests](https://developer.apple.com/help/account/certificates/create-a-certificate-signing-request/), install both certificates in the keychain holding their private keys and confirm both identities with `security find-identity -v`. Back up each identity securely. Replace the examples below with the exact identity names.
3. Run `xcrun notarytool store-credentials "gestalt-notary"` once. Follow the prompts using an Apple ID, app-specific password and Team ID, or use an authorized App Store Connect key. Validate access with `xcrun notarytool history --keychain-profile "gestalt-notary"`.

From the checkout root, use Bash after a successful native build. Stage copies so an interrupted release leaves the original builds intact. Keep the standalone’s microphone usage description and grant its [audio input entitlement](https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.security.device.audio-input). The browser requests the camera separately.

```bash
(
set -euo pipefail
app_id='Developer ID Application: YOUR LEGAL NAME (TEAMID)'
pkg_id='Developer ID Installer: YOUR LEGAL NAME (TEAMID)'
src="$PWD/build-mac/Gestalt_artefacts/Release"
work=$(mktemp -d)
echo "Temporary staging and notary log in $work"
root="$work/root"
plugins="$root/Library/Audio/Plug-Ins"
support="$root/Library/Application Support/Gestalt"
app="$root/Applications/Gestalt.app"
au="$plugins/Components/Gestalt.component"
vst="$plugins/VST3/Gestalt.vst3"
mkdir -p "$root/Applications" "$plugins/Components" "$plugins/VST3" "$support"
test -s NOTICES.txt
cp Gestalt.html NOTICES.txt "$support/"
ditto "$src/Standalone/Gestalt.app" "$app"
ditto "$src/AU/Gestalt.component" "$au"
ditto "$src/VST3/Gestalt.vst3" "$vst"
version=$(plutil -extract CFBundleShortVersionString raw "$app/Contents/Info.plist")
plutil -extract NSMicrophoneUsageDescription raw "$app/Contents/Info.plist"
pkg="$PWD/Gestalt-$version-macOS-universal.pkg"
test ! -e "$pkg"
cat > "$work/audio.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
  <key>com.apple.security.device.audio-input</key><true/>
</dict></plist>
PLIST
for bundle in "$au" "$vst" "$app"; do
  lipo "$bundle/Contents/MacOS/Gestalt" -verify_arch arm64 x86_64
  args=(--force --timestamp --options runtime --sign "$app_id")
  if [[ "$bundle" == "$app" ]]; then args+=(--entitlements "$work/audio.plist"); fi
  codesign "${args[@]}" "$bundle"
  codesign --verify --deep --strict --verbose=2 "$bundle"
  codesign -dv --verbose=4 "$bundle"
done
pkgbuild --analyze --root "$root" "$work/components.plist"
python3 - "$work/components.plist" <<'PY'
import pathlib, plistlib, sys
path = pathlib.Path(sys.argv[1])
items = plistlib.loads(path.read_bytes())
for item in items:
    item["BundleIsRelocatable"] = False
path.write_bytes(plistlib.dumps(items))
PY
pkgbuild --root "$root" --component-plist "$work/components.plist" \
  --identifier audio.gestalt.gesturefx.pkg --version "$version" \
  --install-location / --sign "$pkg_id" --timestamp "$pkg"
pkgutil --check-signature "$pkg"
xcrun notarytool submit "$pkg" --keychain-profile gestalt-notary \
  --wait --output-format json | tee "$work/result.json"
python3 -c 'import json,sys; sys.exit(json.load(open(sys.argv[1]))["status"] != "Accepted")' "$work/result.json"
xcrun stapler staple "$pkg"
xcrun stapler validate "$pkg"
spctl --assess --type install --verbose=4 "$pkg"
shasum -a 256 "$pkg"
)
```

Check the displayed signing authorities, Team ID and timestamps. Keep the temporary work directory private. The controller and notices are installed under `/Library/Application Support/Gestalt`. If embedded helpers or frameworks are added later, sign those first from the inside out. On rejection, use `xcrun notarytool log SUBMISSION_ID --keychain-profile gestalt-notary`. Correct the reported path, rebuild and resubmit. Keep the submission ID and verify the **stapled** file on another Mac. Never change a signed payload in place.

[Apple notarization requirements](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution) · [Custom workflow](https://developer.apple.com/documentation/security/customizing-the-notarization-workflow)

</details>

### 3. Sign and package Windows

The target is a ZIP containing the signed EXE, intact VST3 bundle, controller, README and notices. Authenticode covers executable files. Publish a separate ZIP hash. New downloads can still trigger [SmartScreen](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation).

<details>
<summary>Azure setup, Authenticode signatures and ZIP verification</summary>

1. Follow the [Artifact Signing quickstart](https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart). Create an account, complete identity validation and create a **Public Trust** certificate profile. Individuals located in the US and Canada can apply using an Individual billing account with matching identity details. The [Basic plan](https://azure.microsoft.com/en-us/products/artifact-signing/) lists $9.99/month for up to 5,000 signatures. Confirm current pricing before enrollment.
2. Grant the signing identity **Artifact Signing Certificate Profile Signer** at the specific profile. Install Azure CLI and the [Microsoft signing tools](https://learn.microsoft.com/en-us/azure/artifact-signing/how-to-signing-integrations). Use matching x64 SignTool, .NET 8 runtime and Azure.CodeSigning.Dlib.dll. Run `az login` for a local signing session and confirm the intended tenant and subscription.
3. Create `gestalt-signing.json` in your home directory. Substitute the endpoint for your account region and the exact account and profile names. The example uses East US.

```json
{
  "Endpoint": "https://eus.codesigning.azure.net",
  "CodeSigningAccountName": "YOUR_ACCOUNT",
  "CertificateProfileName": "YOUR_PUBLIC_TRUST_PROFILE"
}
```

From the checkout root in PowerShell 7, put the x64 SignTool on PATH. Set `$env:GESTALT_DLIB` to the absolute path of the x64 DLL. Set `$version` to the version in the approved checkout. The script rejects a missing file, a failed signature, a verification warning or a previously staged version.

```powershell
& {
    $ErrorActionPreference = 'Stop'
    $version = '0.7.0'
    $src = 'build-win/Gestalt_artefacts/Release'
    $tool = (Get-Command signtool.exe -CommandType Application).Source
    $dll = (Resolve-Path -LiteralPath $env:GESTALT_DLIB).Path
    $meta = (Resolve-Path -LiteralPath (Join-Path $HOME 'gestalt-signing.json')).Path
    $stage = Join-Path $PWD "Gestalt-$version-Windows-x64"
    $zip = "$stage.zip"
    if ((Test-Path $stage) -or (Test-Path $zip)) { throw 'Use a fresh staging path' }
    if ((Get-Item NOTICES.txt).Length -eq 0) { throw 'Missing notices' }
    New-Item -ItemType Directory -Path $stage | Out-Null
    Copy-Item "$src/VST3/Gestalt.vst3" $stage -Recurse
    Copy-Item "$src/Standalone/Gestalt.exe", 'Gestalt.html', 'NOTICES.txt', 'README.md' $stage
    $files = 'Gestalt.exe', 'Gestalt.vst3/Contents/x86_64-win/Gestalt.vst3'
    foreach ($name in $files) {
        $file = (Resolve-Path -LiteralPath (Join-Path $stage $name)).Path
        & $tool sign /v /fd SHA256 /tr http://timestamp.acs.microsoft.com /td SHA256 /dlib $dll /dmdf $meta $file
        if ($LASTEXITCODE -ne 0) { throw "Signing failed for $name" }
        & $tool verify /pa /all /tw /v $file
        if ($LASTEXITCODE -ne 0) { throw "Signature or timestamp check failed for $name" }
    }
    [System.IO.Compression.ZipFile]::CreateFromDirectory($stage, $zip)
    Get-FileHash -LiteralPath $zip -Algorithm SHA256
}
```

Inspect both signer names and timestamps. A 403 warrants checking the region, selected identity and profile role. Unzip on a clean PC and repeat `signtool verify /pa /all /tw /v` against each extracted executable. Check the standalone launches without a development toolchain. Document any runtime prerequisite. If adding an MSI or setup EXE, build it from signed payloads, sign and verify the installer separately, then hash it.

</details>

### 4. Automate a release

Keep the existing read-only build for daily development. For a future release workflow, separate the following jobs so an ordinary branch build cannot use signing credentials.

| Job | Inputs and permissions | Exit condition |
| --- | --- | --- |
| Build and test | Reviewed release commit from a protected tag or approved manual run. Pin actions to reviewed commit SHAs. Use `contents: read`. | Both platforms pass, including direct AU render and `auval`. Record SHA and input hashes. |
| Sign Mac | Protected release environment. Use [a temporary keychain](https://docs.github.com/en/actions/how-tos/deploy/deploy-to-third-party-platforms/sign-xcode-applications) for both password-protected P12 identities. Use separate notary credentials. | Validate team, signatures, accepted submission, stapled ticket and Gatekeeper. Clean up temporary keys even on failure. |
| Sign Windows | Restrict [Azure OIDC](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-azure) to this repository and release environment. Grant `id-token: write` only here. Use Azure login and [Artifact Signing](https://github.com/Azure/artifact-signing-action) with the two explicit binary paths. | Both files have the expected publisher and timestamp. ZIP the complete bundle. |
| Draft release | Only this job needs `contents: write`. Consume the verified final packages for the same SHA. | Draft contains packages, hashes, notes and tested platform matrix. Publish only after clean-machine sign-off. |

Keep private keys, P12 passwords and notary secrets in protected environment secrets. Store non-secret account, profile, endpoint and identity IDs as environment variables. Never log credential material, run code from untrusted PRs in a signing job, or sign an arbitrary uploaded binary. Rotate or revoke exposed credentials and stop distribution pending review.

### 5. Verify and publish

Run the [complete test plan](TESTS.md) on the exact release candidate. Check the packages again after transport. Stop on a failed check or exclude the unverified configuration from the advertised support list.

- [ ] Verify the final hashes and publisher on clean Windows x64, Apple silicon and Intel Mac machines for each claimed target. On Mac, install the downloaded PKG, run `auval -v aufx Gstf Gest` and test both the AU and VST3 in real hosts.
- [ ] Launch standalone with a physical interface, allow and deny input permission, select an output and recover from device changes. Test the camera separately.
- [ ] In Studio One / Fender Studio Pro, test a two-instance session, CC routing, loss of tracking, Stutter release, host automation, project reopen and offline bounce. Record OS, CPU, host version, rate, buffer and any dropouts.
- [ ] Test a fresh install, upgrade, removal and restoration from the previous build. Reopen a copy of an older project and compare the settings and audio.
- [ ] Create a [draft GitHub Release](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository) against the tested commit. Use a unique version tag. Attach the final PKG, Windows ZIP, `SHA256SUMS.txt`, required licensing materials and release notes with known limits, install and rollback steps. Use one `<sha256>  <filename>` line per file. Keep signing logs and the build record privately.
- [ ] Check the draft assets against the recorded digests. Mark beta builds as prereleases. After publication download as a listener would, recheck hashes and install. Link the stable release from this README instead of relying on expiring Actions artifacts.

### 6. Upgrade or roll back

Save a copy of the DAW project and export presets, takes and source media. Keep the previous verified installer or archive and its hash. Quit the DAW, standalone app and controller tabs. Move old Gestalt bundles outside scan paths before replacing them. Keep only one copy per format.

- **Windows** · Restore or remove the entire `Gestalt.vst3` folder from the VST3 location above. Restore or remove the separate EXE and controller folder.
- **Mac** · Check both `~/Library/Audio/Plug-Ins` for manual installs and `/Library/Audio/Plug-Ins` for the proposed PKG. Restore or remove only Gestalt’s `Components/Gestalt.component`, `VST3/Gestalt.vst3`, `/Applications/Gestalt.app` and any files installed under `/Library/Application Support/Gestalt`. Keep user exports.
- **After a rollback** · Verify the known-good build, rescan, reopen the saved project copy and play the same pass. If a release is faulty, flag it, point users to the previous verified version and issue the fix with a new version and checksums. Preserve the original tag and investigation record.

## Development

[Build notes](BUILD.md) · [Test plan](TESTS.md) · [Measured results](VALIDATION.md) · [Interaction design](DESIGN.md) · [Next release](ROADMAP.md)

Commit source and tests together. Keep generated HTML, binaries, private keys and signing configuration out of Git. For links in a downloaded copy, use the [repository README](https://github.com/ianhuxx/Gestalt#readme).
