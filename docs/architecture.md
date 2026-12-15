# 架构与业务规则

本文记录当前已实现模块的职责、数据契约和已确认的业务规则。

## 当前状态

已实现 Web 端核心业务，尚未进行 Android/Capacitor 封装。

- 学习路径与任意层级步骤的创建、重命名、删除
- 末级步骤勾选，不强制顺序
- 父级递归进度
- 新建空路径从 0% 开始，添加步骤后计算
- 暗色学习仪表盘：总完成度按“完成路径数 / 总路径数”计算，展示进行中与已完成路径，以及已完成成果列表
- 首页路径卡片拖动排序并持久化
- JSON 备份导出/导入
- 本地持久化
- 路径详情、面包屑、表单、确认框、Toast
- 移动端 AppBar、底部操作栏、键盘可视区域适配
- 360px/390px 移动端布局和基础桌面居中布局

## 目录职责

| 文件/目录 | 职责 |
|---|---|
| `index.html` | 应用外壳、启动提示、Toast 区域 |
| `src/css/tokens.css` | 设计令牌 |
| `src/css/base.css` | 重置、应用容器、安全区、响应式、滚动锁 |
| `src/css/components.css` | 按钮、卡片、进度、表单、弹层、Toast |
| `src/css/app.css` | 首页任务卡片、FAB、节点页、节点行、面包屑 |
| `src/js/main.js` | 加载状态、创建 store/actions、注册路由 |
| `src/js/router.js` | Hash 路由、重新渲染、标题、滚动、焦点 |
| `src/js/core/constants.js` | schema 版本、标题长度、存储键 |
| `src/js/core/store.js` | 运行状态容器 |
| `src/js/core/storage.js` | localStorage 读写、结构校验、异常备份 |
| `src/js/core/tree.js` | 树查找、路径、后代计数 |
| `src/js/core/progress.js` | 末级节点进度汇总 |
| `src/js/core/insights.js` | 总完成度、路径统计、下一步 |
| `src/js/core/actions.js` | CRUD、排序、导入业务动作与保存事务 |
| `src/js/ui/backup.js` | JSON 备份生成、解析、浏览器/Android 文件交互 |
| `src/js/ui/dialog.js` | 表单底部弹层、确认框、动作菜单、焦点管理 |
| `src/js/ui/sortable.js` | 任务卡片指针拖动排序 |
| `src/js/ui/toast.js` | 轻提示 |
| `src/js/ui/progress-view.js` | 进度条视图 |
| `src/js/ui/dom.js` | 安全 DOM 创建 |
| `src/js/ui/icons.js` | 本地 SVG 图标 |
| `src/js/views/home.js` | 首页 |
| `src/js/views/node.js` | 通用节点页 |
| `src/js/views/not-found.js` | 404 |

## 数据模型

```text
RootState {
  schemaVersion: 1,
  tasks: Node[]
}

Node {
  id: string,
  title: string,
  createdAt: string,
  updatedAt: string,
  done: boolean,
  children: Node[]
}
```

规则：

- `children` 数组顺序就是展示顺序。
- 节点 ID 全局唯一。
- `done` 只对“非顶层末级节点”有意义。
- 顶层任务从不直接勾选；没有子节点时显示 0%，并标记为“待规划”。
- 父节点和顶层任务的完成状态不写入存储，完全派生。
- 新增第一个子节点后，该节点变成父节点，原有 `done` 不再参与计算。
- 删除最后一个子节点后，该节点重新变成末级节点，并按未完成处理。
- 第一版不支持移动到其他父级，因此树结构不会产生环。
- 顶层任务卡片顺序就是 `tasks` 数组顺序；新任务置顶，拖拽后更新数组并持久化。
- 勾选完成状态不会改变任务卡片顺序；只有拖动排序会改变。

## 进度规则

定义：

- 末级节点：`children.length === 0`
- 顶层空任务：根任务且没有子节点，进度为 0%

计算：

| 节点类型 | total | remaining | percent |
|---|---:|---:|---:|
| 顶层空任务 | 0 | 0 | 0 |
| 非顶层末级，未完成 | 1 | 1 | 0 |
| 非顶层末级，已完成 | 1 | 0 | 100 |
| 有子节点 | 所有末级后代数 | 未完成末级后代数 | 完成数 / 总数 |

补充：

- 父节点“剩余数”按所有末级后代统计，而不是只数直接子节点。
- 父节点不能直接勾选。
- 任何末级节点可独立勾选，不要求顺序。
- 百分比显示整数，进度条按实际比例绘制。
- 空路径 0% 是顶层任务特例，添加步骤后进入正常计算。

## 存储

- 使用固定 key：`study_tasks_data`
- 根对象保存 `schemaVersion: 1`
- 每次业务动作先写入 `localStorage`，成功后才更新内存状态
- 写入失败时保留原内存状态，并向用户显示错误
- 读取时校验完整树结构；解析失败会将原始文本备份到
  `study_tasks_data_corrupt_<timestamp>`，再进入空状态并提示
- 卸载应用或清除浏览器数据后不可恢复；可先导出 JSON 备份
- 导出格式包含 `app`、`version`、`exportedAt` 和 `state`
- 导入时校验格式并整体替换当前任务；导入前必须确认
- 浏览器使用文件下载/文件选择；Android 测试壳通过 SAF 文件选择器桥接

## Actions 接口

`createActions({ store, storage })` 当前提供：

```text
getState()
getNode(id)
getNodeContext(id)
addRootTask(title)
addChild(parentId, title)
renameNode(id, title)
deleteNode(id)
toggleLeaf(id)
reorderRootTasks(orderedIds)
importState(nextState)
```

`reorderRootTasks` 校验 ID 集合完整且无重复后，按传入顺序替换 `tasks`。
`importState` 使用 `normalizeState` 校验备份树，再整体保存。

`getNodeContext(id)` 返回：

```text
{
  node,
  parent,
  ancestors,
  index,
  isRoot,
  path,
  summary
}
```

`deleteNode` 返回：

```text
{
  parentId,
  title,
  descendants,
  wasRoot
}
```

删除当前节点后，视图使用 `parentId` 返回父节点或首页，并替换历史记录，避免返回已删除路由。

## 路由

| 路由 | 视图 |
|---|---|
| `#/` | 首页 |
| `#/node/:id` | 通用节点页；节点不存在时显示“任务不存在” |
| 其他 | 404 |

路由负责：

- 匹配 Hash
- 替换主内容
- 更新文档标题
- 回到页面顶部
- 聚焦指定操作元素或页面 `h1`

## 导航

- 首页 → 顶层任务节点页
- 节点页 → 子节点页，可无限下钻
- 返回箭头返回上一级；顶层任务返回首页
- 面包屑最多展示 4 个信息段，深层路径用省略号折叠
- 删除当前节点后返回父节点或首页，并替换历史记录
- 没有整棵树同屏视图，避免无限缩进导致手机端不可用

## 剩余的后续工作

- Android/Capacitor 封装
- 固定包名和 WebView origin
- Android 返回键、状态栏、安全区、软键盘专项适配
- 离线、强制停止、升级安装后的真机验证
- 可选的小进程排序、移动节点、搜索、归档等
- 导出/导入的真机文件选择器回归

## 明确不做的内容

- 账号、云同步、多人协作
- 第三方 API、CDN、远程字体
- 通知、提醒、桌面小组件
- 复杂流程图、依赖关系、多级权限
- 自动归档已完成任务
