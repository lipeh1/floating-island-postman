# 独立服务器自动更新

适用于已有 HTTPS 网关和 Docker Compose 的 Linux 主机。部署程序以有权管理游戏容器的普通用户运行。只读取一个公开仓库的 `main` 分支，不需要仓库写权限、SSH 私钥、管理接口或额外公网端口。单独在本机试玩请看[项目说明](../../README.md#本地试玩)。

## 一次性安装

1. 准备 Python 3.12、curl、cron、Docker Compose v2 和可用的 Node 24 Alpine 镜像。确认服务器可通过 HTTPS 访问 GitHub API、源码归档、npm 注册表和自己的游戏网址。按[独立服务器说明](../../README.md#在独立服务器上运行)配置 HTTPS，保留 `/party/` 前缀。网关只向游戏转发 `/party` 和 `/party/*`。
2. 在项目根目录按下面的示例给当前提交生成独立构建。确保 `git status` 中没有未提交的游戏改动。首次构建应使用已经包含空闲检查和 `version.txt` 的版本。

```sh
revision=$(git rev-parse HEAD)
npm ci
PARTY_REVISION="$revision" npm run build:host
npm run test:host
```

3. 在服务器的 `~/island-party` 下创建 `sync/` 和 `releases/<完整提交号>/app/`。将 `.local/host/` 的内容复制到该 `app/` 下，包含 `dist`、`server`、`src`、`node_modules` 等。把已复核的 [sync.py](sync.py) 与 [compose.yaml](../compose.yaml) 单独放进 `sync/`。目录仅向该运维用户开放，运行镜像中的 node 用户需要能读取挂载后的 `app/`。
4. 在 `sync/settings.json` 写入自己的配置。仓库的数字 ID 可从 GitHub 的 `GET /repos/<owner>/<repo>` 返回值中获取。`network` 为网关现用的 Docker 网络，`image` 为主机已安装的镜像。示例中的值都需要对照实际环境确认。

```json
{
  "repo": "owner/floating-island-postman",
  "repo_id": 123456789,
  "image": "node:24-alpine",
  "network": "web_default",
  "site": "https://example.org/party/"
}
```

5. 从服务器的 `sync/` 目录启动首次部署。用实际值替换示例里的镜像、网络和提交号。Compose 项目名固定为 `island-party`，应用挂载点为 `/srv`。确认 `/party/healthz` 返回 `ok`、`/party/version.txt` 返回完整提交号，验证游戏、模型和房间后再开启自动更新。

```sh
cd "$HOME/island-party/sync"
export PARTY_NODE_IMAGE=node:24-alpine GATEWAY_NETWORK=web_default
export PARTY_ROOT="$HOME/island-party/releases/<完整提交号>/app"
docker compose --env-file /dev/null -f compose.yaml up -d --pull never --wait island-party
python3 -IB sync.py check
```

## 运行与验证

在本机的 Git 仓库里运行 [`npm run check:live`](../../README.md#核对线上版本) 可以从外部核对 GitHub 和两个生产入口。CI 用模拟响应测试这条命令，不依赖生产站点在线。

`check` 只核对当前部署和最新 CI 记录，`stage` 仅准备通过检查的新版本，`sync` 完成准备与切换。在普通部署用户的 `crontab -e` 中追加下面一行，保留已有任务。每三分钟检查一次。脚本使用文件锁防止重复构建。

```cron
*/3 * * * * cd "$HOME/island-party/sync" && /usr/bin/python3 -IB sync.py sync >>sync.log 2>&1
```

- 在 `~/island-party/sync/` 运行 `tail -n 20 sync.log` 查看更新记录，用 `python3 -IB sync.py check` 和站点上的 `/party/version.txt` 核对提交。没有新版本时日志不会增加。若房间忙，已完成的构建会保留到下次空闲。
- 脚本只选择指定仓库、指定工作流、主分支推送产生的最新成功检查。它核对提交号和源码包标记，用隔离容器安装锁定依赖，然后断网构建并运行服务器测试。切换前再次检查 `main`，不会用旧任务覆盖新提交。
- 应用容器仅在没有玩家、握手连接和保留座位时预留 15 秒切换窗口。运行中的游戏不依赖 GitHub 或 Vercel 下载服务。网络或构建失败时保留当前版本，下一轮重试。
- 独立站构建的 `app/runtime.json` 记录站点、服务端代码和依赖的 SHA-256。复用缓存前会检查清单、实际文件、模型、角色说明和版本号。未上线且校验失败的目录会保留为 `releases/invalid-提交号-时间`，重新构建通过后才允许切换。旧版已经运行的目录可以保留作回退。
- 自动更新只更换游戏运行目录。宿主机使用的 `sync.py`、Compose 模板和主机配置需单独审核安装。定期查看磁盘空间、缓存和日志大小。构建依赖的缓存与旧版本放在游戏目录中。
- 修改更新脚本后，在源码根目录运行 `python3 -B -m unittest discover -s tests -p 'test_*.py'`。这组测试不会访问云服务器。

## 暂停与回退

需要暂停时，在 `crontab -e` 中只注释上面的游戏更新行，并确认当前构建已经结束。新版本启动、健康检查或公网版本校验失败时，脚本尝试恢复切换前的目录。成功恢复后会把失败的提交写入 `sync/failed-revision`，等待修复提交，避免反复重启。

切换前会原子写入 `sync/pending-release.json`，保存上一版、目标版本和当前步骤。若主机重启或进程中断，下一次 `sync` 会优先核对挂载、健康状态和公网版本，随后完成切换或回退。回退前会向运行中的游戏容器重新申请空房预留。有玩家时保留记录，下一轮再试。若容器已消失会恢复上一版。记录存在时，`check` 和 `stage` 只提示待复核，不改动容器。

如实际挂载指向第三个版本或无法确认房间空闲，自动恢复会停止切换并写日志。先核对挂载、`pending-release.json` 和公网版本，保留这份记录直到恢复完成。不要用另一个提交覆盖尚未复核的现场。

如需人工回退，先暂停更新、确认无人在线，把首次启动命令里的 `PARTY_ROOT` 指向上一个正常版本的 `app/`，再运行同一条 Compose 命令。核对站点和版本号，修复主分支后恢复更新。仅替换游戏容器，不用重启网关。
