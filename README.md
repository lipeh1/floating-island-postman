# 浮岛生存派对

**[腾讯云入口 · 国内推荐](https://43.142.185.77/party/)**　·　**[Vercel 入口](https://floating-island-postman.vercel.app/)**　·　[玩单人故事《浮岛邮差》](https://43.142.185.77/party/postman/)

在一座纸做的小岛上，和朋友合力救船，或是抢皇冠、涂地盘、跳起来穿过云环。2–8 人用浏览器就能开房，每局最多 3 分钟。一个人也能和电脑玩，或从大厅的信封进入[单人故事《浮岛邮差》](#单人故事浮岛邮差)。

[本地试玩](#本地试玩) · [在独立服务器上运行](#在独立服务器上运行) · [双站发布](#pr-预览与双站发布) · [贡献一封信](#贡献一封信和一枚-svg-邮戳)

![灯塔救援大厅，轻松熊趴在格纹垫上，鼻孔鸡和另外四只伙伴站在两旁](docs/companions.jpg)

## 和朋友玩

手机请横握。第一次上岛可以先试玩「彩岛争夺」，走过地块就能染色，跑到对手的地盘中间再点「泼彩」。

**两个正式入口能一起玩。** 你可以在 Vercel 开房，朋友在腾讯云输入同一个房间码加入，反过来也可以。两端分享的邀请链接都指向腾讯云。角色、音效偏好和邮差收藏保存在各自站点的浏览器存储里，换入口不会同步这些记录。

1. 在大厅选玩法。点小动物或左右箭头选角色，点昵称改名。六位伙伴都能参加全部四种玩法，速度、碰撞范围和技能规则相同。
2. 点「创建房间」，再点左上角房间码，把邀请链接发给朋友。朋友也可以点「加入房间」，输入六位房间码。无需注册。
3. 房主点「开始派对」。一局结束后可以再来一局，或点「换个玩法」。房间码不变，朋友无需重新加入。房主退出时，其他在线玩家会接任。

从默认的船长企鹅按一次 **←** 选鼻孔鸡（啾啾），按两次选轻松熊（松饼）。在「灯塔救援」里选轻松熊，稍等片刻就能看到它趴在格纹垫上。选它们中的任意一只练习救援，另一只就会作为电脑伙伴陪你运星。切换到[皇冠追逐](docs/party.jpg)还能试戴皇冠。

| 玩法 | 时限 | 怎么赢 | 互动键 E 或右侧手掌 |
| --- | --- | --- | --- |
| 灯塔救援 | 3 分钟 | 把星星带回灯塔，点亮六盏船灯，至少一人坚持到最后 | 传星、搬放木箱、抓绳桩或救人 |
| 皇冠追逐 | 90 秒 | 在岛中央捡皇冠，或冲刺撞到持冠者抢走它。累计戴满 30 秒就赢，超时比持冠时长 | 追击时加速，持冠时开护盾，共用 8 秒冷却 |
| 彩岛争夺 | 75 秒 | 踩地块就能染色，每占一格每秒得一分，最后总分最高的人赢 | 「泼彩」给脚下和相邻六格染色，冷却 10 秒 |
| 云环竞速 | 90 秒 | 沿虚线按顺序绕岛两圈，金环跑过，蓝环跳过。先过 16 环就赢，超时比过环数 | 「疾风」加速，冷却 8 秒 |

持冠时踩青色箭头可以加速。抢皇冠前看一眼对方脚下，白圈消失再冲刺。同一时刻护冠优先于冲撞。多人同时撞到持冠者时，移动后离他最近的人夺冠，最近的两人等距则皇冠留在原处。

彩岛里可以踩掉别人的颜色，泼彩留到跑进对方地盘再用。竞速时每过一环都会加速，掉下去会从上一个环继续。

终场成绩和救援合影使用同一份终场名单。断线重连可回到自己的座位。主动退房后重新加入，即使用同一个昵称，也只会看到上一局的公共成绩，可以等待下一局开赛。

点「单人练习」直接开局。救援有一名电脑伙伴，会运星和救人，最后至少三颗星要由你送达。三种比赛各有三名电脑对手。打开说明时练习会暂停，联机对局继续进行。

### 操作

派对和送信场景会按横向排版，系统锁定竖屏时也会自动转动画面和触摸方向。支持全屏的手机浏览器可以点右上角的全屏图标。

| 操作 | 键盘 | 触屏 |
| --- | --- | --- |
| 移动 | WASD 或方向键 | 拖动左下角摇杆 |
| 跳跃、冲刺 | 空格、Shift | 右侧跳跃和闪电键 |
| 互动或使用技能 | E | 点手掌，文字会提示当前动作 |
| 发出表情 | Q 打开表情，或直接按 1–4 | 点笑脸选表情 |

### 灯塔救援

大家分头碰星星，一人带一颗，走进北边灯塔的金圈自动交付。每 30 秒出现新事件并开放一盏船灯，目标随开局人数增加。漏掉的星可以补送，多送还能回血。落水或被潮水淹太久会失去一颗心，全队倒下就会失败。结算时点「保存合影」可在本机下载含小队昵称的 PNG。

联机时可以接力。一个人去远处收星，另一个留在靠近灯塔的高地。两人相隔约一块地时，朝灯塔方向的空手队友会亮起金边。按 E 或点「传星」，队友就能接住星星或齿轮。每颗星只传一次，成功送到金圈才额外增加一点灯火。附近有伙伴倒下时，会优先救人。

每局六种事件各出现一次，顺序随机。龙卷风中抓住绳桩或逆风跑。涨潮前搬木箱垫脚，或者跳上青色高地。岛屿碎裂时离开红色地块。停电后把齿轮送回金圈恢复照明。空投带来护盾、加速或三倍金星。东侧靠岸的云鲸会带你去摘金星，待在鲸背上就能返航。

## 本地试玩

需要 Node.js 22.13+（22.x）或 24+ 和支持 WebGL 2 的浏览器。仓库的 `.nvmrc` 记录了验证用的版本。在项目根目录执行

```sh
npm ci
npm run dev
```

打开终端打印的本地链接。开发和生产预览都在同一端口提供网页及 `/api/party` WebSocket 房间。可以用两个独立浏览器窗口验证邀请链接。手机同一局域网试玩时，可执行 `npm run dev -- --host`，打开终端显示的局域网地址。模型已经导出到仓库，普通试玩和内容贡献不需要安装 Blender。

## 单人故事《浮岛邮差》

从大厅右上角的「浮岛邮差」或 `/postman/` 进入。独立服务器上的入口是 `/party/postman/`。雾里有艘小渔船找不到回家的路。带着一封信和一只戴着邮帽的海鸥，飞到星落岛，找到守灯人的邮箱。等灯塔亮起、渔船靠岸，你会收到一枚邮戳。沿途还能收集三张风景明信片。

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

三张风景和回信是可选内容。略过飞行也能在送达后补拍全部风景。邮戳、明信片、保存时的拍摄角度和音效偏好使用浏览器的本地存储。刷新后从读信开始，收藏仍在。清除站点数据会清空收藏。

同一浏览器里同时打开同一站点时，标签页会同步新收藏。每张卡独立保存，旧版手册仍可读取。首次盖章通过 Web Locks 排队，不支持时尝试使用 IndexedDB 事务。存储被禁用时，本页仍可正常投递、重玩和下载明信片，无法跨页面保存进度。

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

首次跑浏览器测试时安装一次 Chromium。Linux 缺少系统依赖时使用 `npx playwright install --with-deps --only-shell chromium`。浏览器测试会在本机 4182 端口启动独立的生产预览，检查模型加载和重试、触摸选角与刷新记忆、四种玩法与同房切换、两人加入与同步、房主移交、横竖屏切换、多点触摸、穿环、错投重试、掉帧后的点灯回执、重复输入、手册存档和明信片下载。手动试玩时打开 `npm run preview` 打印的链接，观察派对船灯和旧故事的灯室与窗户。

修改服务器时另跑 `npm run build:host` 和 `npm run test:host`。独立站把文件的 SHA-256 校验值写到 `.local/host/runtime.json`，复制部署包时保留这份清单。CI 会用发布程序检查真实构建包和提交号。缺文件、内容损坏或版本不符时，缓存不能用于发布。站点启动时会再次核对清单，运行中静态资源丢失会让 `/party/healthz` 返回 503。

修改自动更新程序时，用 Python 3.12 运行 `python3 -B -m unittest discover -s tests -p 'test_*.py'`，检查提交筛选、缓存损坏、空房切换、中断复核和失败回退。脚本在切换之前记录新旧版本，重启后优先复核未完成的切换。回退也要确认运行中的房间空闲。操作细节见[独立服务器自动更新](server/deploy/README.md)。普通玩家无需安装 Python。

## 目录与美术

- `src/game/` 存放纯 TypeScript 派对模拟、投递、航线和手册规则。三种竞赛的判定、结算和电脑对手在 [contests.ts](src/game/contests.ts)。`src/content/` 管理玩法说明、事件提示、小动物、信件、邮箱和邮戳关联。
- `src/party/` 负责派对界面、输入、练习与联机。独立服务器入口是 `server/start.ts`，Vercel 入口是 `api/party.ts`，两者共用 `server/rooms.ts` 的房间、输入队列、重连和房主移交。浏览器发送方向与动作，房间以每秒 30 步模拟，统一结算。
- `src/scene/` 负责 Three.js 模型、灯光、镜头、飞行和点选。旧故事入口在 `postman/index.html`，`src/main.ts` 把场景与可访问的 HTML 控件接到同一投递操作。
- 派对的 [Blender 源工程](assets/blender/party.blend) 和 [网页 GLB](public/models/party.glb) 包含四名可活动的动物伙伴、开场岛、六角地块、灯塔、船灯、云鲸、救援船、皇冠、加速带、颜料桶、赛旗和双翼云环。[标题、玩法图标与四种表情](public/party/) 为原创 SVG。天空由 Canvas 绘制。
- [Blender 源工程](assets/blender/island.blend) 与 [网页 GLB](public/models/island.glb) 是为本项目制作的原创模型。折纸松树、屋瓦、岩层、灯塔、邮箱、栈桥、邮鸥、云鲸、渔船与纸飞机都能在 Blender 里编辑。网页运行时不需要 Blender。
- [信封](public/envelope.svg)、[航空邮票](public/postage.svg)、[灯塔邮戳](public/stamps/beacon.svg)和[三张风景插图](public/views/)均为原创矢量图。星空、云海和纸张纹理由程序绘制。音效由 `src/sound.ts` 使用 Web Audio 合成。界面使用设备上的字体。

修改模型时用 Blender 5.3.1 打开源工程。草地在 Z ≈ 0，正面朝 −Y。纸飞机单独放在 Z = 10，导出时复位。保留集合名 `BoxStar`、`BoxTide`、`Glider`、`Skipper`、`LeftWing`、`RightWing`、`CloudWhale`、`Homeward`、`StarGarland`，移动角色时同步调整集合的 `export_origin` 支点。保留 `Beacon`、`Window1` 到 `Window5` 的材质名。保存后在项目根目录执行

```sh
blender -b assets/blender/island.blend --python-exit-code 1 -P assets/blender/export.py
node assets/blender/pack.mjs
```

第一步按集合合并临时网格，第二步用 glTF Transform 优化、校验并写入 `public/models/island.glb`。同步提交源工程和 GLB，复查正面、侧面、网页近景、两只邮箱的点击位置和点亮顺序。

派对资产单独导出。集合名与动画节点一一对应，`export_origin` 决定角色和四肢的支点。导出时把各面的材质颜色写入顶点，灯室 `Lantern`、灯芯 `Wick` 和底座分别保留，以便在浏览器控制亮度。保留竞赛集合 `Crown`、`SunGate`、`SkyGate`、`WindPad`、`InkPail` 和 `RaceFlag`。导出后检查角色和道具的正侧面、箱子碰撞范围、云环高度、加速带方向和结局船灯。

```sh
blender -b assets/blender/party.blend --python-exit-code 1 -P assets/blender/export.py
node assets/blender/pack.mjs party
```

轻松熊和鼻孔鸡按维护者提供的两张参考图制作，分别保存和导出，授权见[许可](#许可)。每个角色的身体、左右臂与脚都保留独立支点。轻松熊另有头部、坐垫与松饼、星光三个集合。修改后在大厅检查趴卧、挥手、皇冠和画笔的位置，再进房检查跑跳与合影。

```sh
blender -b assets/blender/rilakkuma.blend --python-exit-code 1 -P assets/blender/export.py
node assets/blender/pack.mjs rilakkuma
blender -b assets/blender/kiiroitori.blend --python-exit-code 1 -P assets/blender/export.py
node assets/blender/pack.mjs kiiroitori
```

## 在独立服务器上运行

执行下面三条命令即可在本机用生产资源和常驻房间服务试玩。默认地址为 `http://127.0.0.1:8080/party/`，旧故事为 `/party/postman/`。端口可用 `PORT` 覆盖。

```sh
npm run build:host
npm run test:host
npm run start:host
```

构建输出在 `.local/host/`，包含前端、编译后的房间服务和锁定版本的 ws。只需将该目录和 [Compose 配置](server/compose.yaml) 复制到服务器。将环境变量 `PARTY_ROOT` 指向构建目录的绝对路径，`GATEWAY_NETWORK` 设为反向代理所在的 Docker 网络名。启动时执行 `docker compose -f compose.yaml up -d`。服务以普通用户运行，容器内监听 8080，不向公网映射端口。

构建会给 GLB 模型生成 Brotli 压缩副本。支持 Brotli 的浏览器仍请求原来的 `.glb` 地址，服务根据 `Accept-Encoding` 返回压缩内容或原文件。两者分别校验缓存，升级模型无需改动链接。

已有 HTTPS 的 Caddy 站点可以在对应站点块内添加以下路由。使用 IP 地址时，证书也要覆盖这个 IP。保留路径前缀，网页和 `/party/api/party` WebSocket 共用同一个入口。先备份原配置，通过 `caddy validate` 后再热加载，确认原网站仍可访问。网关会移除转发给游戏的 Cookie 和 Authorization 请求头。

```caddyfile
@island_party path /party /party/*
handle @island_party {
    reverse_proxy island-party:8080 {
        header_up -Cookie
        header_up -Authorization
    }
}
```

检查 `/party/healthz` 返回 `ok`，再从两个窗口验证邀请链接和房间。`/party?room=ABCDEF` 会保留房间码并跳转到 `/party/?room=ABCDEF`。房间由单个进程托管，重启容器会中断当前对局。升级时宜保留上一份构建并选择没有玩家在线的时段。

## PR 预览与双站发布

1. 从功能分支向 `main` 开 PR。[GitHub Actions](.github/workflows/checks.yml) 跑类型检查、模拟与资源测试、发布脚本测试、两种生产构建、Chromium 试玩和房间服务测试。Vercel 在 PR 中提供预览链接。预览站和本机使用各自的房间。
2. 合入 `main` 后，Vercel 从 GitHub 拉取该提交，通过类型检查与单元测试后发布 `dist/`。腾讯云每三分钟检查一次同一分支最新推送的 CI 结果。全部通过才会按完整提交号下载源码，构建并测试 `/party/` 版本。
3. 腾讯云等所有房间空闲后才切换，包括断线后保留座位的 20 秒。新容器未通过健康检查或公网版本不符时，发布程序会尝试自动恢复上一版。更新只替换游戏容器，IP 根路径上的原站不变。

两个站点各自完成构建，短时间内可能显示不同版本。对照 [Vercel 版本号](https://floating-island-postman.vercel.app/version.txt)、[腾讯云版本号](https://43.142.185.77/party/version.txt) 和 [主分支检查结果](https://github.com/lipeh1/floating-island-postman/actions/workflows/checks.yml) 即可确认进度。如果浏览器检查失败，腾讯云会保留旧版，Vercel 可能已经更新。改联机协议时要兼容上一版客户端。

选角时，新页面在 `avatar` 中发送所选角色，`animal` 里保留旧房间认识的外观。尚未刷新的旧页面会把轻松熊显示为橘猫、把鼻孔鸡显示为豆芽鸡。双方刷新到新版后即可看到彼此的新角色。

### 核对线上版本

在仓库根目录执行下面的命令。它只读取 GitHub 的 `main` 提交号、两个正式站点的版本号和腾讯云健康状态，无需登录，不会开房或触发部署。

```sh
npm run check:live
```

三个提交号一致且健康状态为 `ok` 时返回 0。请求失败或版本不同时返回 1，并列出各项结果。Vercel 落后时，先在项目的 Deployments 中找对应提交。腾讯云落后时，先看主分支检查、在线房间和[服务器更新日志](server/deploy/README.md#运行与验证)。若从本地无法访问某个入口，可换网络复核。此命令不验证完整对局。

### 联机服务

两个正式页面都直接连接 `wss://43.142.185.77/party/api/party`。房间只在腾讯云的游戏进程中保存，无需账号或数据库。主动退出会释放座位，异常断线会自动重连。服务器重启会清空内存中的房间。联机服务暂时不可用时仍可单人练习和送信。

在自己的 Vercel 账号中，导入仓库并选择根目录、[Vite 预设](https://vercel.com/docs/frameworks/frontend/vite) 和 `main` 生产分支。[vercel.json](vercel.json) 已声明构建命令和输出目录。[Git 集成](https://vercel.com/docs/git/vercel-for-github) 负责预览与生产发布。独立预览用 `api/party.ts` 与 [支持 WebSocket 的 Vercel Functions](https://vercel.com/docs/functions/websockets)，房间受函数实例生命周期限制。

若要让自己的两个站点共用房间，修改 [partySites.ts](src/game/partySites.ts) 里的正式前端来源和带路径的游戏地址。服务只在指定的主机与路径上接受这个额外的 HTTPS 来源。其他副本默认连接本站，复制代码不会让测试玩家加入正式房间。自建站使用 `check:live` 时，还要将 [status.ts](server/deploy/status.ts) 的主分支 API 地址改为自己的公开仓库。

### 腾讯云自动更新

服务器只需读取公开仓库，不需要保存 GitHub 令牌、给 GitHub 配 SSH 私钥或对外开放部署端口。[安装、验证与回退说明](server/deploy/README.md) 介绍了首次接入方式。日常只需合入 `main`。修改发布程序和 Compose 模板时单独在服务器上复核并安装。

## 许可

项目代码、信件和原创资产采用 [MIT 许可](LICENSE)。第三方依赖沿用各自的许可证，生产输出中附有 [Three.js 许可声明](public/three-LICENSE.txt)。

以下两个角色分别授权。维护者已确认本项目有公开使用和分发许可。两只角色的形象、对应模型和截图中的角色形象均不适用 MIT 许可，复用前请确认自己的授权范围。

| 角色 | 可编辑模型 | 网页模型 | 授权说明 |
| --- | --- | --- | --- |
| 轻松熊 | [rilakkuma.blend](assets/blender/rilakkuma.blend) | [rilakkuma.glb](public/models/rilakkuma.glb) | [轻松熊单独授权说明](public/models/rilakkuma-NOTICE.txt) |
| 鼻孔鸡 | [kiiroitori.blend](assets/blender/kiiroitori.blend) | [kiiroitori.glb](public/models/kiiroitori.glb) | [鼻孔鸡单独授权说明](public/models/kiiroitori-NOTICE.txt) |
