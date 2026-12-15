# 浮岛邮差

[在线试玩《浮岛邮差》](https://floating-island-postman.vercel.app/)

雾里有艘小渔船找不到回家的路。带着一封信和一只戴着邮帽的海鸥，飞到星落岛，找到守灯人的邮箱。等灯塔亮起、渔船靠岸，你会收到一枚邮戳。沿途还能收集三张风景明信片。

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
| 云端邮局 | 读地址和信末的线索，点「启程送信」或按 Enter。拖动场景可以转动小岛，右上角可以开关音效 |
| 飞行 | 移动鼠标、左右滑动或按 ← → 转向。每段有两道光环，穿过任一道即可收集该段的明信片。还可以选「直接抵达」 |
| 投递 | 把邮鸥捧着的信拖到邮箱上松手，也可以点邮箱、点按钮或按 1 / 2。用 Tab 或方向键选择后按 Enter 也能投递 |
| 回执 | 投错会退信并指出线索，投对会点灯、盖章。重复操作或重玩都不会再次发奖 |
| 环岛取景 | 打开手册，选择没收集到的风景。拖动画面、点左右按钮或按 ← →，让星标对齐中线，再按快门或空格 |
| 保存与回信 | 选中已收藏的风景后可拖动调整角度。「保存明信片」会在本机生成 1680 × 1170 的 PNG。集齐三景后，点手册上的「拆回信」。按 Esc 返回 |

第一次按自然节奏阅读、飞行、辨认邮箱和欣赏回执，预计约 60–90 秒。没有倒计时。系统启用「减少动态效果」时会跳过飞行和长运镜。加载失败可直接重试。

![送达后在邮差手册里回看云海鲸歌](docs/journal.jpg)

三张风景和回信是可选内容。略过飞行也能在送达后补拍全部风景。邮戳、明信片、保存时的拍摄角度和音效偏好使用浏览器的本地存储。刷新后从读信开始，收藏仍在。清除站点数据会清空收藏。存储被禁用时，本页仍可正常游玩和下载明信片。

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

启动开发服务器，在网址末尾加上 `/?letter=tide-note` 试玩。文件由 Vite 自动收集。信件和邮戳的 ID 在各自类型中唯一，以小写英文字母开头，其余字符可用小写字母、数字和连字符。邮箱用 `star`（星星）或 `tide`（海浪）。信按纯文本展示，末段会成为投递提示。`reply` 是可选的回执短句。`afterword` 是集齐三景后可以拆读的回信正文，可省略。图片放在本地 `public/stamps/` 下，用原创 SVG 和小写文件名。

## 检查与生产预览

```sh
npm run typecheck
npm test
npm run build
npx playwright install --only-shell chromium
npm run test:browser
npm run preview
```

首次跑浏览器测试时安装一次 Chromium。Linux 缺少系统依赖时使用 `npx playwright install --with-deps --only-shell chromium`。浏览器测试会在本机 4182 端口启动独立的生产预览，检查真实模型、键盘和触摸、穿环、错投重试、重复输入、加载失败、手册存档和明信片下载。手动试玩时打开 `npm run preview` 打印的链接，观察送达前后的灯室和窗户。

## 目录与美术

- `src/game/` 存放纯 TypeScript 投递、航线和手册规则。`src/content/` 管理信件、邮箱和邮戳关联。
- `src/scene/` 负责 Three.js 模型、灯光、镜头、飞行和点选。`src/main.ts` 把场景与可访问的 HTML 控件接到同一投递操作。
- [Blender 源工程](assets/blender/island.blend) 与 [网页 GLB](public/models/island.glb) 是为本项目制作的原创模型。折纸松树、屋瓦、岩层、灯塔、邮箱、栈桥、邮鸥、云鲸、渔船与纸飞机都能在 Blender 里编辑。网页运行时不需要 Blender。
- [信封](public/envelope.svg)、[航空邮票](public/postage.svg)、[灯塔邮戳](public/stamps/beacon.svg)和[三张风景插图](public/views/)均为原创矢量图。星空、云海和纸张纹理由程序绘制。音效由 `src/sound.ts` 使用 Web Audio 合成。界面使用设备上的字体。

修改模型时用 Blender 5.3.1 打开源工程。草地在 Z ≈ 0，正面朝 −Y。纸飞机单独放在 Z = 10，导出时复位。保留集合名 `BoxStar`、`BoxTide`、`Glider`、`Skipper`、`LeftWing`、`RightWing`、`CloudWhale`、`Homeward`、`StarGarland`，移动角色时同步调整集合的 `export_origin` 支点。保留 `Beacon`、`Window1` 到 `Window5` 的材质名。保存后在项目根目录执行

```sh
blender -b assets/blender/island.blend --python-exit-code 1 -P assets/blender/export.py
node assets/blender/pack.mjs
```

第一步按集合合并临时网格，第二步用 glTF Transform 优化、校验并写入 `public/models/island.glb`。同步提交源工程和 GLB，复查正面、侧面、网页近景、两只邮箱的点击位置和点亮顺序。

## PR 预览与上线

[GitHub Actions](.github/workflows/checks.yml) 在 PR 上安装锁定依赖，执行类型检查、单元和资源测试、生产构建及浏览器测试。

本仓库已接入 Vercel。若要在自己的账号启用托管，在 Vercel 导入 GitHub 仓库，选择根目录和 [Vite 预设](https://vercel.com/docs/frameworks/frontend/vite)，使用 `npm run build`，输出目录为 `dist`，生产分支设为 `main`。仓库包含 [vercel.json](vercel.json)。

启用 [Vercel 的 GitHub 集成](https://vercel.com/docs/git/vercel-for-github) 后，从功能分支向 `main` 开 PR，可在 PR 中打开预览链接。检查通过并合并后，Vercel 会构建 `main` 并更新生产站点。GitHub Actions 本身不执行部署。

## 许可

本项目代码、信件和原创资产统一采用 [MIT 许可](LICENSE)。第三方依赖沿用各自的许可证，生产输出中附有 [Three.js 许可声明](public/three-LICENSE.txt)。
