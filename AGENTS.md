# AGENTS.md

本仓库是 VideoMake 内容创作流程用的画布工作台，源自开源项目 basketikun/infinite-canvas，现在按自己的项目维护（分支 `videomake`）。只保留本地 CLI 一种产品：`apps/cli` 启动本地服务并提供界面，数据存在启动时选定的目录（`--data-dir`）。开发时优先遵循本文件，其次遵循用户当前消息。

## 范围与目录

| 路径 | 内容 |
|---|---|
| `apps/cli/` | 入口：`src/` 是命令行和服务启动，`ui/src/` 是界面入口、路由、导航（页面增删改这里的 `router.tsx`、`navigation.ts`） |
| `packages/workbench/` | 界面本体：`pages/`（画布、资产、选题、立项、卡片）、`components/`、`stores/`、`services/`、`lib/` |
| `packages/server/` | 本地服务：存盘、`/api/*`、MCP、本地钩子（`CANVAS_ON_SAVE`、`CANVAS_ON_OPEN`、`CANVAS_ON_CHANGE`，`storage/hooks.ts`）、片子仓库命令（`CANVAS_VM_COMMAND`） |
| `packages/shared/` | 跨端纯数据契约（画布 schema、存储、模型调用）；禁止 React、DOM、Node 依赖 |
| `packages/model-runtime/` | 模型调用脚本的执行，内置调用脚本在 `src/call-scripts/` |
| `packages/plugin-sdk/` | 插件契约与运行时，也是内置节点、命令的登记机制，同时提供 `ui/` 控件库 |

已删除且不要再加回：官网（`apps/web`）、文档站、桌面壳、代理、插件源码（`plugins/`）、Docker 与云部署文件、创作对话页、提示词素材页、首页。需要这些时按需求重新做，不从历史里整块恢复。

## 开发规范

- 先读现有代码，沿用已有结构；代码保持最少行数，能简单实现就不引入抽象；标准能力用成熟库，不手写底层。
- 不为兼容更多场景写分支；项目不兼容旧数据，存储结构改了就直接按新设计，不写迁移兜底。
- 不改无关文件，不顺手重构；工作区有用户改动时不回滚、不覆盖。
- 前端用 Vite、React、React Router、TypeScript、Tailwind、Zustand，pnpm 管依赖；页面文案中文，图标用 `lucide-react`。
- 控件从 `@infinite-canvas/plugin-sdk/ui/<组件>` 取；全局或跨页面状态放 `packages/workbench/src/stores/`，组件直接用对应 store 或 hook，不层层透传 props；页面私有 hook、组件放在页面目录下，多页复用才放外层。
- 不新增只做转发的组件；样式优先 Tailwind className，全局 CSS 只放变量、重置和跨页通用样式。
- 业务存储统一经 StorageAdapter；模型生成经 ModelAdapter，渠道经 ChannelAdapter；不在业务模块直接绑定磁盘或 IndexedDB。
- 前端要在浏览器本地持久化的用 `localforage`，`localStorage` 只放极小配置。
- 新增或调整超时、重试、大小限制、并发上限等边界值前，先向用户说明默认值和失败后的处理并确认。
- 提交前跑：`packages/workbench` 的 `node --import tsx --test tests/*.test.ts`、`packages/server` 的 `node --import tsx --test src/plugins/*.test.ts`，以及 `apps/cli` 的界面类型检查和 `vite build --config ui/vite.config.ts`。类型检查里有上游遗留的少量错误，提交前后错误数不增加即可。

## 画布 UI

- 遵循当前画布主题：从 `useThemeStore` 读模式，用 `canvasThemes` 配色，不硬编码黑白灰；新弹窗、浮层优先复用 `CanvasDialog` 和已有工具栏。
- 工具栏和状态信息保持极简扁平：无边框、无阴影、无胶囊底色，只留轻微 hover；操作按钮默认透明底，灰色填充只表达选中态。
- 图片节点尺寸尊重原始比例；画布交互不占用过多空间。

## 项目注意事项

- 不考虑多人或多窗口协作，不引入 CRDT；网页持有实时编辑状态，本地服务负责持久化，保留 MCP 网页/项目绑定；多窗口按最后保存生效。
- 模型调用失败统一由 `packages/model-runtime/src/execute.ts` 的 `toModelError` 映射，尽量展示上游原始报错，本地地址、堆栈不展示。
- 调用脚本以可读性优先：多字段对象逐字段换行，条件与循环用代码块。
- 本地启动或浏览器验收时不要关闭用户已打开的浏览器窗口；自动化验证用独立端口和独立数据目录，不动 `D:\code\canvas-workspace`。
