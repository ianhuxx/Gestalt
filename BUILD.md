# Build Gestalt 0.7

## Use a packaged build

See the [installation table](README.md#get-a-build) for each host format. Keep the Windows VST3 directory intact. The outer Mac artifact contains three separate zip files to preserve the bundles and executable permissions. Extract the one(s) you need using Archive Utility. Use one format per track. Installing a plug-in does not install the standalone app.

GitHub Actions archives expire. Download the build you want to keep or check out its commit and rebuild. The Mac archive is uploaded after the Apple silicon AU checks. The Intel job runs separately. Check the job results before relying on the AU in a session. The repository tracks the source, tests and packaging workflow. Generated HTML and native bundles stay outside Git.

## Native build

Install Git, CMake 3.22 or later, Python 3.9 or later and a C++17 compiler. The configure step fetches JUCE 8.0.12 from its upstream repository. To use an existing checkout instead, append `-DGESTALT_JUCE=/absolute/path/to/JUCE` to either build script. Use a fresh build directory if you change generators, architecture or JUCE trees.

```sh
git clone https://github.com/ianhuxx/Gestalt.git
cd Gestalt
```

### Windows x64

Install Visual Studio 2022 with Desktop development with C++ and a Windows SDK. In PowerShell run

```powershell
.\Build-Windows.cmd
```

Collect `VST3/Gestalt.vst3` and `Standalone/Gestalt.exe` from `build-win/Gestalt_artefacts/Release`. Keep the folder structure under the VST3 bundle. The script checks the output and runs CTest. For unattended builds set `CI=true` in the environment.

### macOS universal

Select a full Xcode installation as your developer toolchain. The script targets macOS 11+ and requests both arm64 and x86_64.

```sh
bash Build-Mac.command
```

Collect `AU/Gestalt.component`, `VST3/Gestalt.vst3` and `Standalone/Gestalt.app` from `build-mac/Gestalt_artefacts/Release`. All three products undergo architecture checks and local ad hoc signing. After installing the component, run `auval -v aufx Gstf Gest` in Terminal. If the installed version is missing from the scan, confirm the component location and reopen the host.

## Controller only

No compiler is necessary for the controller. Generate the single page and open it over loopback with

```sh
python BuildTools/assemble.py
python Start.py
```

Use `python3` if required on your machine. The page is at [127.0.0.1:47963](http://127.0.0.1:47963/Gestalt.html). Optional OSC messages go to 127.0.0.1 on UDP 9000, with addresses `/gestalt/1` through `/gestalt/6`. Change the port with `python Start.py --osc-port 9100`. Ctrl+C closes the helper. For direct plug-in control use **Open controller** on that instance instead. Native targets package the page internally at compile time and serve it on demand. No Python runtime is required for those targets.

Use recent desktop Chrome or Edge for Web MIDI, camera access, WebCodecs and worker support. The tracking model and runtime load from Google and jsDelivr. Allow the browser to finish loading them before a show. Do a soundcheck with the intended connection, browser and interface. For an offline set, prepare and load a [verified tracker file](README.md#prepare-for-an-offline-performance) and test the disconnected setup first.

## Development and distribution

- Edit the source in `Web/` and `Source/`. Avoid editing generated `Gestalt.html`. After changing DSP parameters, compare the UI display scale and DSP scale, and preserve automation IDs and version hints for existing sessions.
- Run the [test plan](TESTS.md). A code push to main starts the Windows and both Mac jobs. Markdown-only changes skip the build. A manual run is available under Actions.
- These are unsigned Windows and ad hoc signed Mac development builds. A public production release needs distribution signing, Mac notarization, licensing review for dependencies and physical DAW testing. Do not disable OS security checks for a development build.
