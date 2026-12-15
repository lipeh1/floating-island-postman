# AGENTS.md

## 项目

这是用 Vite、TypeScript 和 Three.js 制作的开源浏览器 3D 游戏。首页是《浮岛生存派对》，支持好友实时房间与单人练习。原来的《浮岛邮差》故事保留在 `/postman/`，包含读信、飞行、辨认邮箱、投递和收藏。玩法保持短小，美术以原创纸艺微缩场景为准。除非有明确需求，不加入账号、物理引擎或关卡编辑器。

## 目录约定

- `src/game/`：投递规则、派对模拟和协议，不依赖 DOM 或 Three.js。
- `src/party/`：派对界面、输入、练习和联机客户端。
- `api/party.ts`、`server/`：房间入口与实时同步，开发、预览和生产共用房间逻辑。`src/game/partySites.ts` 管理正式入口与邀请链接。`server/start.ts` 和 `server/compose.yaml` 支持独立服务器的 `/party/` 路径。`server/deploy/` 存放发布程序和运维说明。
- `src/scene/`：模型加载、场景、镜头、灯光和拾取。
- `src/content/`：信件、邮箱、邮戳、角色和事件提示。
- `assets/blender/`：可编辑的 Blender 源工程。
- `public/models/`、`public/party/`、`public/stamps/`：网页使用的 GLB 和 SVG 资源。

如果实现采用不同目录，更新此处和 README，避免文档和实际结构脱节。

## 交互规则

- 联机由房间统一判定移动、拾取、救援、点灯与结算。单人练习共用模拟逻辑，清楚标记电脑伙伴。玩家昵称按纯文本显示，不在邀请链接或快照中携带重连令牌。

- 3D 场景和界面按钮调用同一个投递操作；关键信息不能只出现在画布内。
- 错投保留信件及进度，给出可操作的线索。正确投递只登记一次，重复操作不能再发邮戳或重复触发完成事件。
- 界面支持键盘焦点和触屏；遵循系统的减少动态效果偏好。资源加载失败时提供提示及重试，不让玩家卡在黑屏。

## 内容与资产

- 用稳定的 ID 关联信、邮箱和邮戳。测试覆盖重复 ID、找不到的目标邮箱和缺失的资源；玩家提交的信件按纯文本渲染。
- README 提供「新增一封信和一枚 SVG 邮戳」的最小贡献范例，不要求贡献者安装 Blender。
- 更新 3D 资产时，同步维护 Blender 源工程和导出的 GLB。导出后检查实际网页中的尺度、朝向、材质和发光状态。记录资产来源及许可，不引入来源不明的素材。

## 本地验证与发布

- `npm ci`：安装锁定的依赖；`npm run dev`：启动开发服务器。
- `npm run typecheck`、`npm test`、`npm run build`：合入前必跑。修改脚本时同步更新 CI 和 README。
- `npm run build:host`、`npm run test:host`：构建和验证独立站点，`npm run start:host` 在本机启动子目录服务。
- `npm run preview`：试玩生产构建。用 `npm run test:browser` 验收真实模型、双人加入与同步、房主移交、键盘和窄屏触摸，同时检查旧故事的错投重试、正确送达和重复操作。报告没实际验证的浏览器或设备。
- GitHub Actions 检查 PR 和 `main` 推送。Vercel 从 `dist` 部署，PR 用于预览，`main` 用于生产。腾讯云只更新通过主分支检查的提交，两个正式入口共用腾讯云房间。修改发布流程时另跑 `python3 -B -m unittest discover -s tests -p 'test_*.py'`。未经明确授权，不创建远端仓库、推送或发布。
