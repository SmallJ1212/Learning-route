# 学习路径 v0.4

一个移动端优先、完全离线的学习路径与成果展示应用。

当前已实现核心业务：

- 新建、重命名、删除学习路径
- 任意层级添加、重命名、删除步骤
- 末级步骤勾选/取消完成，不强制顺序
- 父级按所有末级后代递归汇总进度
- 新建空路径显示 0%，添加步骤后开始计算
- 暗色学习仪表盘：按完成路径/总路径计算总完成度，展示进行中与已完成路径
- 已完成路径移入简洁的“成果”列表，不再混在进行中路径里
- 拖动路径卡片排序，顺序持久化
- JSON 备份导出/导入
- 通用路径详情页、面包屑、无限层级下钻
- 删除节点级联删除所有后代
- `localStorage` 本地持久化与刷新恢复
- 应用图标（书本 + 检查清单）
- 移动端安全区、响应式布局、底部表单和确认弹窗

**尚未进行正式 Android/Capacitor 发布封装。** 当前网页可通过本地静态服务器运行；另有一个竖屏 Android WebView 测试壳，见 `android-test/`。

## 界面预览

![暗色学习路径首页](docs/screenshots/home-dark.png)

![路径详情](docs/screenshots/path-dark.png)

## 项目结构

```text
.
├─ index.html                  # 应用入口、公共头部/底部、启动提示
├─ favicon.ico                 # 浏览器默认图标回退
├─ serve.py                    # 仅用 Python 标准库的本地静态服务器
├─ package.json                # ES Module 声明与启动脚本，无第三方依赖
├─ android-test/               # MuMu 横屏 WebView 测试壳（非正式发布工程）
├─ README.md
├─ docs/
│  └─ architecture.md          # 模块边界、数据契约与业务规则
├─ src/
│  ├─ assets/
│  │  └─ favicon.svg
│  ├─ css/
│  │  ├─ tokens.css            # 颜色、字体、间距、圆角、阴影
│  │  ├─ base.css              # 重置、应用外壳、安全区、响应式
│  │  ├─ components.css        # 按钮、卡片、进度、表单、弹层、Toast
│  │  └─ app.css               # 首页、任务卡片、节点页、节点行
│  └─ js/
│     ├─ main.js               # 启动、加载本地状态、注册路由
│     ├─ router.js             # Hash 路由、挂载、标题、滚动、焦点
│     ├─ core/
│     │  ├─ actions.js         # 业务动作与保存事务
│     │  ├─ constants.js       # schema、标题长度、存储键
│     │  ├─ progress.js        # 末级节点递归进度
│     │  ├─ storage.js         # localStorage 读写、校验、异常备份
│     │  ├─ store.js           # 最小状态容器
│     │  └─ tree.js            # 树查找、路径、后代统计
│     ├─ ui/
│     │  ├─ backup.js          # JSON 备份导出/导入
│     │  ├─ dialog.js          # 表单底部弹层、确认框、动作菜单
│     │  ├─ dom.js             # 安全 DOM 创建
│     │  ├─ icons.js           # 本地内联 SVG 图标
│     │  ├─ progress-view.js   # 进度条组件
│     │  ├─ sortable.js        # 任务卡片拖动排序
│     │  └─ toast.js           # 轻提示
│     └─ views/
│        ├─ home.js            # 首页任务卡片与创建入口
│        ├─ node.js            # 通用节点页、无限层级、勾选与操作
│        └─ not-found.js       # 404
```

## 在电脑上运行

项目使用原生 ES Modules，需要通过本地静态服务器访问。

### 最简单：双击启动

双击项目根目录的 `启动应用.cmd`。它会启动服务器并自动打开浏览器：

```text
http://127.0.0.1:8080/
```

服务器会运行在一个标题为 `Study Task Server` 的窗口中；关闭该窗口即可停止服务。

> 如果 Windows 的 `python` 命令指向“应用商店占位程序”，直接执行 `python serve.py` 会立即退出且没有输出。此时请使用 `启动应用.cmd`，或安装真正的 Python 3。

### 手动启动

```powershell
cd "D:\软件创作"
python serve.py
```

然后打开：

```text
http://127.0.0.1:8080/
```

也可以执行：

```powershell
npm start
```

它会运行同一个 `serve.py`，不需要 `npm install`。

按 `Ctrl+C` 停止服务器。

> 不要直接双击 `index.html`。`file://` 会阻止 ES Modules 加载。  
> 不建议直接使用 `python -m http.server`：部分 Windows 环境会把 `.js` 返回为 `text/plain`；`serve.py` 已显式设置正确的 MIME 类型。

## 建议的人工检查流程

1. 打开首页，点击“新建任务”，输入名称后保存。
2. 确认新路径显示为 0%，并提示“等待添加步骤”。
3. 进入任务，点击“添加小进程”，添加两个末级项。
4. 勾选第二个小进程，确认第一个未勾选，但父级进度变为 50%，说明不强制顺序。
5. 进入第一个小进程，继续添加子进程，确认它变成父节点且进度重新计算。
6. 勾选新的末级小进程，确认父级和首页卡片进度更新。
7. 通过“⋯”菜单重命名任务或小进程。
8. 删除一个带后代的节点，确认确认框提示后代数量，并验证级联删除。
9. 创建至少两个任务，拖动卡片左侧的手柄调整顺序，刷新后确认顺序保留。
10. 在首页右上角“⋯”菜单中导出 JSON 备份，再导入该备份，确认数据恢复。
11. 刷新页面或重新打开，确认树结构、顺序和完成状态保留。
12. 检查浏览器 Console 是否有报错；Network 中应只有本地资源。
13. 在约 360px、390px 和桌面宽度下检查无横向滚动条。

## 数据说明

- 存储键：`study_tasks_data`
- 根对象包含 `schemaVersion: 1` 和 `tasks`
- 每次新增、改名、删除、勾选都会立即写入 `localStorage`
- 父节点不保存自己的完成状态，进度实时推导
- 任务卡片顺序保存在 `tasks` 数组顺序中，拖拽后立即持久化
- 导出生成带版本号的 JSON 备份；导入会覆盖当前全部任务
- 卸载应用或清除浏览器数据后，本地数据不可恢复（请先导出备份）

## Android 竖屏测试壳

现有 `android-test/` 是一个临时测试工程，不是正式发布包：

- 包名：`com.smallj.studyflow.test`
- 应用名称：`学习路径`
- 目标：竖屏 Android 手机或 Android 模拟器
- 测试壳内使用固定 `127.0.0.1:8765` 的本地静态服务器，避免 `file://` 下 ES Modules 失效
- 暗色系统栏、暗色 WebView 背景和系统文件选择器桥接均已接入
- 测试壳提供系统文件选择器桥接，支持导出/导入备份
- 构建产物 `android-test/build/`、调试签名和测试截图不会提交到 Git

构建、安装和测试细节见 [android-test/README.md](android-test/README.md)。

## 当前尚未实现

- 正式 Android/Capacitor 发布封装（现有 `android-test` 仅为测试壳）
- 正式发布签名和包名
- Android 返回键、状态栏、安全区和软键盘的正式适配
- 云端同步、账号和多设备
- 步骤拖拽排序或移动到其他父级
- 搜索、筛选、归档、提醒
- 自动化测试工程和真机回归

## 下一步

在确认当前暗色测试壳中的功能后，再进入正式封装阶段：

1. 固定正式包名与 WebView origin
2. 决定继续使用 WebView 壳还是接入 Capacitor
3. 完成 Android 返回键、状态栏、安全区和键盘的真机回归
4. 验证离线启动、强制停止、升级安装后的数据保留
5. 生成正式签名的 APK

模块边界和业务规则见 [docs/architecture.md](docs/architecture.md)。
