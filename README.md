# 无限画布（VideoMake 工作台）

VideoMake 内容创作流程用的本地画布工作台，源自开源项目 [basketikun/infinite-canvas](https://github.com/basketikun/infinite-canvas)，按自己的需要裁剪维护。只保留本地 CLI 版：选题、立项、画布、卡片、资产五个页面，画布内容和仓库（VideoMake）双向同步。

## 启动

```powershell
pnpm install
pnpm dev        # 等同 tsx apps/cli/src/dev.ts serve，源码热更新
```

日常从 VideoMake 的 `kit/canvas/canvas.bat` 启动，它会带上数据目录、存盘钩子（`CANVAS_ON_SAVE`）和仓库命令（`CANVAS_VM_COMMAND`）。命令行选项见 [apps/cli/README.md](apps/cli/README.md)。

## 结构与规则

目录分工、开发规范和提交前检查见 [AGENTS.md](AGENTS.md)。
