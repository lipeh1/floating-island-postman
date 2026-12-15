# 浮岛生存派对

[在线开房](https://floating-island-postman.vercel.app/) · [玩单人故事《浮岛邮差》](https://floating-island-postman.vercel.app/postman/)

云海里的救援船需要六盏船灯指路。变成企鹅、兔子、小鸡或橘猫，和朋友一起在会碎裂、会涨潮的浮岛上守住灯塔。每局 3 分钟，2–8 人合作，也可以和一名电脑伙伴练习。

![浮岛生存派对的纸艺小岛和四位伙伴](docs/party.jpg)

## 和朋友玩

1. 点小动物或左右箭头选角色，点昵称修改名字。创建房间后点左上角房间码，把邀请链接发给朋友。也能从「加入房间」输入六位房间码。游戏无需账号。
2. 房主点「开始派对」。大家分头碰星星，带回北边灯塔的金圈。每人一次带一颗。每 30 秒出现新事件并开放一盏船灯，星数目标随开局人数增加。漏送的星能在后面补齐，超过当场目标后继续运星能回血。
3. 落水或被潮水淹太久会失去一颗心。靠近倒地的伙伴，按互动键救起。全队倒下就会失败。结束时点亮全部六盏灯且有人站着，救援船就会靠岸。选择「保存合影」可在本机下载含小队昵称的 PNG。房主可以带全队再玩一局。

联机时可以接力。一个人去远处收星，另一个留在靠近灯塔的高地。两人相隔约一块地时，朝灯塔方向的空手队友会亮起金边。按 E 或点「传星」，队友就能接住星星或齿轮。每颗星只传一次，成功送到金圈才额外增加一点灯火。附近有伙伴倒下时，会优先救人。

手机请横握。派对和送信场景会按横向排版，系统锁定竖屏时也会自动转动画面和触摸方向。支持全屏的手机浏览器可以点右上角的全屏图标。

| 操作 | 键盘 | 触屏 |
| --- | --- | --- |
| 移动 | WASD 或方向键 | 拖动左下角摇杆 |
| 跳跃、冲刺 | 空格、Shift | 右侧跳跃和闪电键 |
| 传星、搬箱、放下、抓紧、救人 | E | 靠近后点手掌，文字会提示可用操作 |
| 发出表情 | Q 打开表情，或直接按 1–4 | 点笑脸选表情 |

每局六种事件各出现一次，顺序随机。龙卷风中抓住绳桩或逆风跑。涨潮前搬木箱垫脚，或者跳上青色高地。岛屿碎裂时离开红色地块。停电后把齿轮送回金圈恢复照明。空投带来护盾、加速或三倍金星。东侧靠岸的云鲸会带你去摘金星，待在鲸背上就能返航。

单人练习在本机运行，打开说明时暂停。电脑伙伴会运星和救人，最后至少三颗星由你送达。联机中打开说明不会暂停。昵称、角色和声音偏好只保存在当前浏览器。

## 本地试玩

需要 Node.js 22.13+（22.x）或 24+ 和支持 WebGL 2 的浏览器。仓库的 `.nvmrc` 记录了验证用的版本。在项目根目录执行

```sh
npm ci
npm run dev
```

打开终端打印的本地链接。开发和生产预览都在同一端口提供网页及 `/api/party` WebSocket 房间。可以用两个独立浏览器窗口验证邀请链接。手机同一局域网试玩时，可执行 `npm run dev -- --host`，打开终端显示的局域网地址。模型已经导出到仓库，普通试玩和内容贡献不需要安装 Blender。

## 单人故事《浮岛邮差》

从首页左上角的信封或 `/postman/` 进入。雾里有艘小渔船找不到回家的路。带着一封信和一只戴着邮帽的海鸥，飞到星落岛，找到守灯人的邮箱。等灯塔亮起、渔船靠岸，你会收到一枚邮戳。沿途还能收集三张风景明信片。

![灯塔送达后的回执和亮灯的星落岛](docs/delivered.jpg)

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

启动开发服务器，访问 `/postman/?letter=tide-note` 试玩。旧链接 `/?letter=tide-note` 会自动跳转。文件由 Vite 自动收集。信件和邮戳的 ID 在各自类型中唯一，以小写英文字母开头，其余字符可用小写字母、数字和连字符。邮箱用 `star`（星星）或 `tide`（海浪）。信按纯文本展示，末段会成为投递提示。`reply` 是可选的回执短句。`afterword` 是集齐三景后可以拆读的回信正文，可省略。图片放在本地 `public/stamps/` 下，用原创 SVG 和小写文件名。

## 检查与生产预览

```sh
npm run typecheck
npm test
npm run build
npx playwright install --only-shell chromium
npm run test:browser
npm run preview
```

首次跑浏览器测试时安装一次 Chromium。Linux 缺少系统依赖时使用 `npx playwright install --with-deps --only-shell chromium`。浏览器测试会在本机 4182 端口启动独立的生产预览，检查模型加载和重试、两人建房与加入、动作同步、房主移交、多点触摸、穿环、错投重试、重复输入、手册存档和明信片下载。手动试玩时打开 `npm run preview` 打印的链接，观察派对船灯和旧故事的灯室与窗户。

## 目录与美术

- `src/game/` 存放纯 TypeScript 派对模拟、投递、航线和手册规则。`src/content/` 管理事件提示、小动物、信件、邮箱和邮戳关联。
- `src/party/` 负责派对界面、输入、练习与联机。`api/party.ts` 是线上入口，`server/rooms.ts` 维护房间、输入队列、重连和房主移交。浏览器发送方向与动作，房间以每秒 30 步模拟，统一结算。
- `src/scene/` 负责 Three.js 模型、灯光、镜头、飞行和点选。旧故事入口在 `postman/index.html`，`src/main.ts` 把场景与可访问的 HTML 控件接到同一投递操作。
- 派对的 [Blender 源工程](assets/blender/party.blend) 和 [网页 GLB](public/models/party.glb) 包含四名可活动的动物伙伴、开场岛、六角地块、灯塔、船灯、云鲸、救援船和事件道具。[标题、图标与四种表情](public/party/) 为原创 SVG。天空由 Canvas 绘制。
- [Blender 源工程](assets/blender/island.blend) 与 [网页 GLB](public/models/island.glb) 是为本项目制作的原创模型。折纸松树、屋瓦、岩层、灯塔、邮箱、栈桥、邮鸥、云鲸、渔船与纸飞机都能在 Blender 里编辑。网页运行时不需要 Blender。
- [信封](public/envelope.svg)、[航空邮票](public/postage.svg)、[灯塔邮戳](public/stamps/beacon.svg)和[三张风景插图](public/views/)均为原创矢量图。星空、云海和纸张纹理由程序绘制。音效由 `src/sound.ts` 使用 Web Audio 合成。界面使用设备上的字体。

修改模型时用 Blender 5.3.1 打开源工程。草地在 Z ≈ 0，正面朝 −Y。纸飞机单独放在 Z = 10，导出时复位。保留集合名 `BoxStar`、`BoxTide`、`Glider`、`Skipper`、`LeftWing`、`RightWing`、`CloudWhale`、`Homeward`、`StarGarland`，移动角色时同步调整集合的 `export_origin` 支点。保留 `Beacon`、`Window1` 到 `Window5` 的材质名。保存后在项目根目录执行

```sh
blender -b assets/blender/island.blend --python-exit-code 1 -P assets/blender/export.py
node assets/blender/pack.mjs
```

第一步按集合合并临时网格，第二步用 glTF Transform 优化、校验并写入 `public/models/island.glb`。同步提交源工程和 GLB，复查正面、侧面、网页近景、两只邮箱的点击位置和点亮顺序。

派对资产单独导出。集合名与动画节点一一对应，`export_origin` 决定角色和四肢的支点。导出时把各面的材质颜色写入顶点，灯室 `Lantern`、灯芯 `Wick` 和底座分别保留，以便在浏览器控制亮度。导出后检查四只角色的正侧面、箱子碰撞范围、事件道具和结局船灯。

```sh
blender -b assets/blender/party.blend --python-exit-code 1 -P assets/blender/export.py
node assets/blender/pack.mjs party
```

## 在独立服务器上运行

执行下面三条命令即可在本机用生产资源和常驻房间服务试玩。默认地址为 `http://127.0.0.1:8080/party/`，旧故事为 `/party/postman/`。端口可用 `PORT` 覆盖。

```sh
npm run build:host
npm run test:host
npm run start:host
```

构建输出在 `.local/host/`，包含前端、编译后的房间服务和锁定版本的 ws。只需将该目录和 [Compose 配置](server/compose.yaml) 复制到服务器。将环境变量 `PARTY_ROOT` 指向构建目录的绝对路径，`GATEWAY_NETWORK` 设为反向代理所在的 Docker 网络名。启动时执行 `docker compose -f compose.yaml up -d`。服务以普通用户运行，容器内监听 8080，不向公网映射端口。

已有 HTTPS 的 Caddy 站点可以在对应站点块内添加以下两条路由。保留路径前缀，网页与 WebSocket 共用同一个入口。先备份原配置，通过 `caddy validate` 后再热加载，确认原网站仍可访问。网关不向游戏转发原站的登录信息。

```caddyfile
handle /party {
    redir /party/ 308
}
handle /party/* {
    reverse_proxy island-party:8080 {
        header_up -Cookie
        header_up -Authorization
    }
}
```

检查 `/party/healthz` 返回 `ok`，再从两个窗口验证邀请链接和房间。房间由单个进程托管，重启容器会中断当前对局。升级时宜保留上一份构建并选择没有玩家在线的时段。

## PR 预览与上线

[GitHub Actions](.github/workflows/checks.yml) 在 PR 上安装锁定依赖，执行类型检查、单元和资源测试、生产构建、浏览器测试和独立服务器子目录测试。

本仓库已接入 Vercel。若要在自己的账号启用托管，在 Vercel 导入 GitHub 仓库，选择根目录和 [Vite 预设](https://vercel.com/docs/frameworks/frontend/vite)，使用 `npm run build`，输出目录为 `dist`，生产分支设为 `main`。仓库包含 [vercel.json](vercel.json)。

启用 [Vercel 的 GitHub 集成](https://vercel.com/docs/git/vercel-for-github) 后，从功能分支向 `main` 开 PR，可在 PR 中打开预览链接。检查通过并合并后，Vercel 会构建 `main` 并更新生产站点。GitHub Actions 本身不执行部署。

多人联机需要一并部署 `api/party.ts`，并开启 [Vercel Functions 的 WebSocket 支持所需的 Fluid compute](https://vercel.com/docs/functions/websockets)。仅托管静态文件时可以玩练习与送信。房间暂存在函数进程内，无需账号、数据库或第三方实时服务。主动退出会释放座位，意外断线时客户端会重试，原进程最多保留座位 20 秒。

这是给朋友短局试玩的实现。单条连接配置的最长时长为 300 秒，客户端约在第 4 分钟主动续接，收到新快照后切换。连接可能被分配到其他函数实例，部署切换和进程回收也可能令房间失效。找不到房间时，请让房主重新开房并发送新链接。大规模并发或需要跨实例续局的部署，应增加共享房间存储与跨实例消息转发。

## 许可

本项目代码、信件和原创资产统一采用 [MIT 许可](LICENSE)。第三方依赖沿用各自的许可证，生产输出中附有 [Three.js 许可声明](public/three-LICENSE.txt)。
