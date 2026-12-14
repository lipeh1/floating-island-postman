# 浮岛邮差

一封从浓雾里寄出的信，一架纸飞机，两只邮箱。穿过云海，把信送给星落岛的守灯人。灯塔亮起后，等窗户一扇扇变暖，收下第一枚纪念邮戳。

![灯塔送达后的生产页面，左侧是投递回执，右侧是亮灯的星落岛](docs/delivered.jpg)

## 本地试玩

需要 Node.js 22.13+（22.x）或 24+ 和支持 WebGL 2 的浏览器。仓库的 `.nvmrc` 记录了验证用的版本。在项目根目录执行

```sh
npm ci
npm run dev
```

打开终端打印的本地链接。普通试玩和内容贡献只需要网页依赖，模型已经导出到仓库。

| 阶段 | 操作 |
| --- | --- |
| 云端邮局 | 读地址和信末的线索，点「启程送信」或按 Enter |
| 飞行 | 移动鼠标、左右滑动或按 ← → 转向，穿过星光会加速。纸飞机会自动前进，也可选「直接抵达」 |
| 投递 | 点岛上的邮箱、下方按钮，或按 1 / 2。也可用 Tab 或方向键选择，再按 Enter 或空格 |
| 回执 | 投错后看提示再试。送达后可选「再飞一次」，本页内保留已收集的邮戳，刷新后重新开始 |

第一次按自然节奏阅读、飞行、辨认邮箱和欣赏回执，预计约 60–90 秒。没有倒计时。系统启用「减少动态效果」时会跳过飞行和长运镜。加载失败可直接重试。

## 贡献一封信和一枚 SVG 邮戳

只需两个文件。下面的例子把另一封信投进海浪邮箱，默认来信保持不变。

1. 新增 `src/content/letters/tide-note.json`。

```json
{
  "id": "tide-note",
  "address": "星落岛 · 灯塔",
  "recipient": "守灯人",
  "body": "退潮时，我捡到了你丢失的小铜铃。\n把信留在有两道海浪的地方吧。",
  "sender": "拾贝人",
  "reply": "灯光越过云海，铜铃也回了家。",
  "mailboxId": "tide",
  "stamp": {
    "id": "two-waves",
    "name": "潮汐来信",
    "image": "/stamps/two-waves.svg"
  }
}
```

2. 新增 `public/stamps/two-waves.svg`。

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <title>潮汐来信</title>
  <g fill="none" stroke="#215984" stroke-width="5">
    <circle cx="64" cy="64" r="58"/>
    <circle cx="64" cy="64" r="50" stroke-dasharray="2 4"/>
    <path d="M25 55q19-18 39 0t39 0M25 73q19-18 39 0t39 0"/>
  </g>
</svg>
```

启动开发服务器，在网址末尾加上 `/?letter=tide-note` 试玩。文件由 Vite 自动收集。信件和邮戳的 ID 在各自类型中唯一，以小写英文字母开头，其余字符可用小写字母、数字和连字符。邮箱用 `star`（星星）或 `tide`（海浪）。信按纯文本展示，末段会成为投递提示。`reply` 是可选的回执短句。图片放在本地 `public/stamps/` 下，用原创 SVG 和小写文件名。

## 检查与生产预览

```sh
npm run typecheck
npm test
npm run build
npx playwright install --only-shell chromium
npm run test:browser
npm run preview
```

首次跑浏览器测试时安装一次 Chromium。Linux 缺少系统依赖时使用 `npx playwright install --with-deps --only-shell chromium`。浏览器测试会在本机 4182 端口启动独立的生产预览，检查真实模型、键盘和触摸、错投重试、重复输入与加载失败。手动试玩时打开 `npm run preview` 打印的链接，观察送达前后的灯室和窗户。

## 目录与美术

- `src/game/` 存放纯 TypeScript 投递规则。`src/content/` 管理信件、邮箱和邮戳关联。
- `src/scene/` 负责 Three.js 模型、灯光、镜头、飞行和点选。`src/main.ts` 把场景与可访问的 HTML 控件接到同一投递操作。
- [Blender 源工程](assets/blender/island.blend) 与 [网页 GLB](public/models/island.glb) 是为本项目制作的原创模型。折纸松树、屋瓦、岩层、灯塔、邮箱、栈桥与纸飞机都能在 Blender 里编辑。网页运行时不需要 Blender。
- [信封](public/envelope.svg)、[航空邮票](public/postage.svg)和[灯塔邮戳](public/stamps/beacon.svg)均为原创矢量图。星空、云海和纸张纹理由程序绘制。界面使用设备上的字体。

修改模型时用 Blender 5.3.1 打开源工程。草地在 Z ≈ 0，正面朝 −Y。纸飞机单独放在 Z = 10，导出时复位。保留集合名 `BoxStar`、`BoxTide`、`Glider`，以及 `Beacon`、`Window1` 到 `Window5` 的材质名。保存后在项目根目录执行

```sh
blender -b assets/blender/island.blend --python-exit-code 1 -P assets/blender/export.py
node assets/blender/pack.mjs
```

第一步按集合合并临时网格，第二步用 glTF Transform 优化、校验并写入 `public/models/island.glb`。同步提交源工程和 GLB，复查正面、侧面、网页近景、两只邮箱的点击位置和点亮顺序。

## PR 预览与上线

[GitHub Actions](.github/workflows/checks.yml) 在 PR 上安装锁定依赖，执行类型检查、单元和资源测试、生产构建及浏览器测试。

要启用托管，在 Vercel 导入 GitHub 仓库，选择根目录和 [Vite 预设](https://vercel.com/docs/frameworks/frontend/vite)，使用 `npm run build`，输出目录为 `dist`，生产分支设为 `main`。仓库包含 [vercel.json](vercel.json)。

启用 [Vercel 的 GitHub 集成](https://vercel.com/docs/git/vercel-for-github) 后，从功能分支向 `main` 开 PR，可在 PR 中打开预览链接。检查通过并合并后，Vercel 会构建 `main` 并更新生产站点。GitHub Actions 本身不执行部署。

## 许可

本项目代码、信件和原创资产统一采用 [MIT 许可](LICENSE)。第三方依赖沿用各自的许可证，生产输出中附有 [Three.js 许可声明](public/three-LICENSE.txt)。
