# Gestalt 0.5

用 Chrome 或 Edge 打开 Gestalt.html。摄像头和 MIDI 都需要浏览器许可。如果本地文件权限受限，可运行 python Start.py 后使用本机地址。首次加载手势模型需要联网。摄像头仅采集视频。Studio One 的声音不会自动进入浏览器录像。

## 演奏

1. 打开 Calibrate，确认左右手。右手握拳，点 Set closed，倒计时结束前保持。然后张开，点 Set open。左手单独重复。握拳为 0%，张开为 100%。双手距离使用 Near 和 Far，手腕自然直立时使用 Zero twist。
2. 右键点效果旋钮或打开一路路由，选手势、目标、起点和终点。颠倒起止值即可反向。可静音、独奏或仅显示启用的路由。开关动作建议用瞬时或锁定模式。
3. 在 Starter 试右手开合扫 Filter Cutoff，左手转动调 Peak Q，双手间距调混响。试 Stutter 时先让声音通过，再触发 Mix。Length 从 30 到 600 毫秒，Gate 决定每轮发声占比。松手释放后再触发会重新抓取。没有 BPM 锁定。
4. 内置链路顺序为 Drive → Filter → Phaser → Chorus → Tremolo → Stutter → Delay → Reverb。高 Q 和反馈会增加峰值，预留余量。
5. 默认 Live 档约每秒请求 20 次识别。Eco 降到 15 次，Fine 提到 30 次。丢失画面时连续控制停止更新。演奏前检查瞬时按键能正确释放。

## Studio One 和 Fender Studio Pro

用系统虚拟 MIDI 总线把 Gestalt 的输出接到 DAW，macOS 可使用 IAC。Windows 需要一个可用的虚拟 MIDI 端口。仅控制其他插件时不需要安装 Gestalt 原生插件。

1. 选 Studio One 预设，在 Connect 启用 MIDI 并选择 Output。在 DAW 的 External Devices 添加 New Keyboard，Receive From 选同一端口，Send To 留空，避免回路。先关闭自动化写入。
2. 在 F3 混音台的 External 双击设备，启用 MIDI Learn。用 Gestalt 的 Studio One 配对页逐行发送。连续参数用 Knob，瞬时按钮用 Press/Release，自锁按钮用 On/Off。退出 MIDI Learn。
3. 要固定跨轨目标，关闭 Focus。先移动 A 轨插件里需要的旋钮，再发第一路 CC，回到 DAW 点 Assign 或按 Alt / Option + M。B 轨重复，用不同 CC。映射保存在宿主中。配对页导出的分配表仅供核对。
4. 解除 Hold，先试转动再开 Latch 写入。结束后停止写入，Hold 或断开控制，切回 Read。先在工程副本上试。目标需要向 DAW 公开对应参数。浏览器不能读取其他插件的值或自动重建 Control Link。
5. Gestalt 的 Write / Read 录的是六条控制曲线，可以本地编辑、存取或导出 MIDI。DAW 时间线与网页回放独立。录像和手势数据分开保存，后期渲染需保留对应源视频。

## 本地构建

原生目标为 Windows x64 VST3 和 macOS VST3 / AU。用 CMake 3.22 或更新版本、Git 和 C++17 工具链运行 Build-Windows.cmd 或 bash Build-Mac.command。首次需获取 JUCE 8.0.12。构建后从 build-win 或 build-mac 的 Gestalt_artefacts/Release 中取对应格式，用宿主扫描。用 Open controller 启动本实例的本地控制页面，Link FX 开始传值，Release 交还宿主。网页控制器可单独运行。

工程包含源码，没有已编译或签名的二进制文件。发布前还需原生构建、宿主和设备验证、授权检查、签名和 macOS 公证。未指定的 DAW 需按自身的 MIDI 映射机制配置。

## 参考

- [设备学习](https://fenderstudiopromanual.fender.com/en/Content/Control_Link_Topics/Map_Your_Keyboard.htm)
- [Control Link](https://fenderstudiopromanual.fender.com/en/Content/Control_Link_Topics/Control_Linking.htm)
- [自动化](https://fenderstudiopromanual.fender.com/en/Content/Control_Link_Topics/Automation_with_Hardware.htm)
- [Archetype Tim Henson X](https://downloads.neuraldsp.com/file/archetype-tim-henson-x/Archetype%20Tim%20Henson%20X%20v1.0.0.pdf#page=24)
- [GGD 混音操作](https://support.ggd.co/hc/en-us/articles/31476720068503-Mix-your-drums)
