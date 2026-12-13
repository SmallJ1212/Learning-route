# Android WebView 竖屏测试壳

这是用于竖屏 Android 手机或模拟器的测试 APK 工程，不是最终正式发布工程。

- 应用名称：`学习路径`
- 固定竖屏、暗色系统栏
- 使用系统 WebView
- 将 Web 资源打入 `assets/www`
- App 内启动仅监听 `127.0.0.1:8765` 的静态服务器
- 因此 `localStorage` 的 origin 固定，ES Modules 也能正常加载
- 不依赖电脑上的 8080 服务器
- 自带书本/检查清单应用图标（普通 + Android 8+ 自适应图标）
- 通过 `AndroidBackup` JS 桥接调用系统文件选择器，支持导出/导入 JSON 备份

## 已验证结果

- 已在竖屏 Android 手机加载内置 Web 资源
- 首页、路径详情、成果卡和暗色表单正常显示
- 覆盖安装保留原有路径数据
- 手机分辨率和系统栏由实际设备决定

## 测试目标

任意竖屏 Android 手机/模拟器；先用 `adb devices` 确认设备序列号，再替换下面命令中的 `<serial>`。

## 构建

```powershell
cd "D:\软件创作\android-test"
powershell -ExecutionPolicy Bypass -File .\build-test-apk.ps1
```

输出：

```text
android-test/build/studyflow-test.apk
```

> Windows 版 aapt2 会把 assets 路径写成反斜杠。构建脚本因此先在纯 ASCII 临时目录中构建，再用 `pack-apk.py` 以正斜杠路径写入 `assets/www/...` 和 `classes.dex`。图标资源位于 `android-test/res/`，构建时会用 aapt2 编译。

调试签名固定保存在本地的 `android-test/build/debug.keystore`，后续重新构建可直接覆盖安装，不需要卸载。`android-test/build/` 与签名文件已被 `.gitignore` 忽略，不会提交到远程仓库。

## 安装到竖屏设备

```powershell
adb -s <serial> install -r "D:\软件创作\android-test\build\studyflow-test.apk"
adb -s <serial> shell am start -n com.smallj.studyflow.test/.MainActivity
```

## 通过 WebView DevTools 测试

App 已开启 WebView 调试。先启动 App，然后：

```powershell
adb -s <serial> forward tcp:9333 localabstract:webview_devtools_remote_<pid>
node .\cdp-test.mjs
```

`cdp-test.mjs` 会创建测试路径、添加两个步骤并验证第二步的勾选进度。

## 测试数据

测试路径会保存在 App 的 localStorage 中。清除数据：

```powershell
adb -s <serial> shell pm clear com.smallj.studyflow.test
```

测试包卸载：

```powershell
adb -s <serial> uninstall com.smallj.studyflow.test
```
