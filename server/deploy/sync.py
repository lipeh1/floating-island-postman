"""在腾讯云的普通用户下运行。只发布 GitHub 上 main 的已通过检查的提交。"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
from datetime import datetime, timezone


HERE = Path(__file__).resolve().parent
RELEASES = HERE.parent / "releases"
SHA = re.compile(r"[0-9a-f]{40}")
RELEASE_ID = re.compile(r"[0-9a-f]{7,40}")
CONTAINER = "island-party-island-party-1"
RUNTIME = ("server/start.js", "node_modules/ws/index.js", "dist/index.html", "dist/version.txt",
           "dist/postman/index.html", "dist/models/island.glb", "dist/models/party.glb",
           "dist/models/rilakkuma.glb", "dist/models/kiiroitori.glb",
           "dist/models/rilakkuma-NOTICE.txt", "dist/models/kiiroitori-NOTICE.txt")
SOURCES = {"LICENSE", "package.json", "package-lock.json", "index.html", "tsconfig.json",
           "tsconfig.host.json", "vite.config.ts", "src", "server", "public", "postman", "tests"}
MAX_SOURCE = 64 * 1024 * 1024


def log(*parts):
    print(datetime.now(timezone.utc).isoformat(timespec="seconds"), *parts, flush=True)


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def flush_directory():
    if os.name == "posix":
        fd = os.open(HERE, os.O_RDONLY | os.O_DIRECTORY)
        try:
            os.fsync(fd)
        finally:
            os.close(fd)


def write_marker(path, value):
    # 状态变更在 sync.lock 内完成。先落盘再原子替换，避免进程终止留下半份 JSON。
    with tempfile.NamedTemporaryFile(dir=HERE, mode="w", encoding="utf-8", delete=False) as out:
        out.write(value + "\n")
        out.flush()
        os.fsync(out.fileno())
    os.replace(out.name, path)
    flush_directory()


def clear_pending():
    (HERE / "pending-release.json").unlink()
    flush_directory()


def mark_pending(previous, revision, step):
    write_marker(HERE / "pending-release.json", json.dumps(
        {"previous": previous, "revision": revision, "step": step}))


def run(argv, *, timeout=45, **kwargs):
    # 命令的详细输出不进入自动发布日志，避免打印环境变量、昵称或请求信息。
    result = subprocess.run(argv, timeout=timeout, capture_output=True, text=True, **kwargs)
    require(result.returncode == 0, f"{argv[0]} 退出码 {result.returncode}")
    return result.stdout.strip()


def fetch(url, dest=None):
    limit, seconds = (MAX_SOURCE, 600) if dest else (2_000_000, 30)
    args = ["curl", "-qfsS", "--proto", "=https", "--connect-timeout", "12",
            "--max-filesize", str(limit), "--max-time", str(seconds)]
    if dest:
        args.extend(["-o", str(dest)])
    return run([*args, url], timeout=seconds + 5)


def approved(run_info, repo_id):
    # 不接受 PR、分叉仓库、其他工作流或上一次成功但现已过时的提交。
    if (run_info.get("status") == "completed" and run_info.get("conclusion") == "success"
            and run_info.get("event") == "push" and run_info.get("head_branch") == "main"
            and run_info.get("path") == ".github/workflows/checks.yml"
            and run_info["repository"]["id"] == run_info["head_repository"]["id"] == repo_id
            and SHA.fullmatch(run_info["head_sha"])):
        return run_info["head_sha"]
    return None


def unpack(archive, folder, repository, revision):
    prefix = repository.split("/")[-1] + "-" + revision
    total = 0
    with tarfile.open(archive, "r|gz") as tar:
        require(tar.pax_headers.get("comment") == revision, "源码包与提交号不符")
        for index, member in enumerate(tar):
            parts = PurePosixPath(member.name).parts
            total += member.size
            require(index < 5000 and total <= MAX_SOURCE, "源码包过大")
            require(parts and parts[0] == prefix and ".." not in parts and "\\" not in member.name,
                    "源码路径无效")
            require(member.isdir() or member.isreg(), "不接受链接或特殊文件")
            if member.isdir() or len(parts) < 2 or parts[1] not in SOURCES:
                continue
            path = folder.joinpath(*parts[1:])
            path.parent.mkdir(parents=True, exist_ok=True)
            with tar.extractfile(member) as src, path.open("xb") as out:
                shutil.copyfileobj(src, out)


def validate(app, revision):
    require(app.is_dir() and not app.is_symlink(), "运行目录无效")
    files = {}
    for item in app.rglob("*"):
        require(not item.is_symlink() and (item.is_dir() or item.is_file()), "构建含特殊文件")
        if item.is_file():
            files[item.relative_to(app).as_posix()] = item
    manifest = files.pop("runtime.json", None)
    require(manifest and manifest.stat().st_size <= 1_000_000 and all(name in files for name in RUNTIME),
            "构建不完整")
    expected = json.loads(manifest.read_text(encoding="utf-8"))
    require(isinstance(expected, dict) and files.keys() == expected.keys(), "构建文件与清单不符")
    for name, file in files.items():
        with file.open("rb") as stream:
            require(hashlib.file_digest(stream, "sha256").hexdigest() == expected[name], "构建文件校验失败")
    require((app / "dist/version.txt").read_text().strip() == revision, "构建版本不符")


class Publisher:
    def __init__(self, config):
        self.repo = config["repo"]
        self.repo_id = config["repo_id"]
        self.image = config["image"]
        self.network = config["network"]
        self.base = config["site"]
        self.api = "https://api.github.com/repos/" + self.repo
        require(re.fullmatch(r"[\w.-]+/[\w.-]+", self.repo) and self.base.endswith("/party/"),
                "检查仓库名和站点路径")

    def latest(self):
        url = self.api + "/actions/workflows/checks.yml/runs?branch=main&event=push&per_page=1"
        rows = json.loads(fetch(url))["workflow_runs"]
        return approved(rows[0], self.repo_id) if rows else None

    def still_current(self, revision):
        return json.loads(fetch(self.api + "/commits/main"))["sha"] == revision

    def active(self):
        try:
            value = run(["docker", "inspect", CONTAINER,
                         "--format", '{{range .Mounts}}{{if eq .Destination "/srv"}}{{.Source}}{{end}}{{end}}'])
        except RuntimeError:
            # Compose 可能在移除旧容器后中断。Docker 不可用不能等同于容器不存在。
            if not run(["docker", "ps", "-aq", "--filter", f"name=^/{CONTAINER}$"]):
                return None
            raise
        root = Path(value)
        require(root.name == "app" and root.parent.parent == RELEASES
                and RELEASE_ID.fullmatch(root.parent.name)
                and root.resolve() == root, "当前容器不在受管发布目录中")
        return root.parent.name

    def running(self):
        state = run(["docker", "inspect", CONTAINER, "--format", "{{.State.Status}}"])
        require(state in {"running", "exited", "dead", "created", "restarting"}, "容器状态不允许自动切换")
        return state == "running"

    def build(self, revision):
        target = RELEASES / revision
        require(SHA.fullmatch(revision) and not target.is_symlink(), "发布目录无效")
        if target.exists():
            try:
                validate(target / "app", revision)
                return
            except (RuntimeError, OSError, ValueError):
                require(self.active() != revision, "当前运行版本不完整，暂停更新")
                # 保留坏缓存供排查，重建失败也不能动到正在运行的目录。
                target.rename(RELEASES / ("invalid-" + revision + "-" + datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S%f")))
                log("缓存校验失败，隔离后重新构建", revision)
        cache = HERE / "cache"
        cache.mkdir(exist_ok=True)
        with tempfile.TemporaryDirectory(dir=HERE, prefix="build-") as tmp:
            root = Path(tmp)
            source = root / "source"
            source.mkdir()
            archive = root / "source.tgz"
            log("下载源码", revision)
            fetch(f"https://codeload.github.com/{self.repo}/tar.gz/{revision}", archive)
            unpack(archive, source, self.repo, revision)
            # 安装只使用锁文件。后续执行项目代码的容器不联网，不挂载 Docker 套接字。
            docker = ["docker", "run", "--rm", "--init", "--pull", "never",
                      "--user", f"{os.getuid()}:{os.getgid()}", "--cap-drop", "ALL",
                      "--security-opt", "no-new-privileges", "--read-only",
                      "--pids-limit", "164", "--memory", "840m", "--cpus", "1",
                      "--tmpfs", "/tmp:rw,nosuid,nodev,size=160m", "-e", "HOME=/tmp",
                      "-v", f"{source}:/src", "-w", "/src"]
            log("安装依赖", revision)
            run([*docker, "-v", f"{cache}:/cache", self.image, "npm", "ci", "--no-audit",
                 "--ignore-scripts", "--no-fund", "--prefer-offline", "--cache", "/cache",
                 "--fetch-retries", "2"], timeout=420)
            log("离线构建与房间校验", revision)
            run([*docker, "--network", "none", "-e", f"PARTY_REVISION={revision}",
                 self.image, "sh", "-ec", "npm run build:host && npm run test:host"], timeout=240)
            app = source / ".local/host"
            require(app.resolve() == app, "不允许重定向运行目录")
            validate(app, revision)
            (root / "release").mkdir()
            app.rename(root / "release/app")
            (root / "release").rename(target)
            log("构建完成", revision)

    def reserve(self):
        # 此请求在游戏容器内完成。服务不可达时也不强行重启。
        code = run(["docker", "exec", CONTAINER, "node", "-e",
                    "fetch('http://127.0.0.1:8080/_island-party/reserve',{method:'POST'})"
                    ".then(r=>console.log(r.status))"], timeout=10)
        require(code in ("204", "409"), "当前版本不支持空闲切换，请检查首次安装")
        return code == "204"

    def start(self, revision):
        # 使用服务器上审核过的固定 Compose 模板，仓库内的部署配置没有宿主机权限。
        env = dict(os.environ, GATEWAY_NETWORK=self.network, PARTY_NODE_IMAGE=self.image,
                   PARTY_ROOT=str(RELEASES / revision / "app"))
        run(["docker", "compose", "--env-file", "/dev/null", "-f", str(HERE / "compose.yaml"),
             "up", "-d", "--pull", "never", "--wait", "--wait-timeout", "80", "island-party"],
            env=env, timeout=120)
        self.verify(revision)

    def verify(self, revision):
        require(self.active() == revision, "版本挂载错误")
        require(fetch(self.base + "healthz") == "ok", "服务健康检查异常")
        require(fetch(self.base + "version.txt") == revision, "公网版本校验失败")

    def rollback(self, previous, revision):
        mark_pending(previous, revision, "rollback")
        current = self.active()
        require(current in (previous, revision, None), "检测到人工切换，请核对待验版本")
        running = current is not None and self.running()
        if current == previous and running:
            self.verify(previous)
        else:
            # 新容器可能已经有人加入，原容器的空房预留不能用在这里。
            if running and not self.reserve():
                log("房间正在使用，延后回退", revision)
                return
            self.start(previous)
        write_marker(HERE / "failed-revision", revision)
        clear_pending()
        log("已回退", previous)

    def recover(self, pending):
        previous, revision, step = pending["previous"], pending["revision"], pending["step"]
        require(RELEASE_ID.fullmatch(previous) and SHA.fullmatch(revision) and previous != revision
                and step in ("switch", "rollback"), "待验记录无效")
        if step == "rollback":
            return self.rollback(previous, revision)
        current = self.active()
        require(current in (previous, revision, None), "检测到人工切换，请核对待验版本")
        if current is None or not self.running():
            return self.rollback(previous, revision)
        if current == previous:
            # 中断发生在挂载替换前，原版仍健康时允许下一轮再次尝试。
            self.verify(previous)
        else:
            try:
                self.verify(revision)
            except Exception:
                log("待验版本未通过复核，准备恢复", previous)
                return self.rollback(previous, revision)
        clear_pending()
        log("中断后复核通过", current)

    def sync(self, mode):
        pending = HERE / "pending-release.json"
        if pending.exists():
            if mode == "sync":
                self.recover(json.loads(pending.read_text(encoding="utf-8")))
            else:
                log("上次切换未完成，等待 sync 复核")
            return
        previous = self.active()
        require(previous, "未找到受管游戏容器，请检查首次安装")
        revision = self.latest()
        if mode == "check":
            log("当前版本", previous, "已通过检查的最新版本", revision or "暂无")
            return
        if not revision or revision == previous:
            return
        blocked = HERE / "failed-revision"
        if blocked.exists() and blocked.read_text().strip() == revision:
            log("已回退过此版本，跳过", revision)
            return
        if not self.still_current(revision):
            log("main 已更新，不发布旧提交", revision)
            return
        self.build(revision)
        if mode == "stage":
            return
        # 下载和构建可能需要数分钟。就绪后再次确认没有新提交或人工切换。
        if self.latest() != revision or not self.still_current(revision) or self.active() != previous:
            log("版本已变化，放弃本轮切换", revision)
            return
        if not self.reserve():
            log("房间正在使用，延后更新", revision)
            return
        mark_pending(previous, revision, "switch")
        try:
            self.start(revision)
        except Exception:
            log("新版本未通过验证，恢复", previous)
            self.rollback(previous, revision)
            raise
        clear_pending()
        log("已发布", revision, "上一版", previous)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=("check", "stage", "sync"))
    args = parser.parse_args()
    import fcntl

    os.umask(0o077)
    with (HERE / "sync.lock").open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            log("上一轮仍在执行")
            return
        config = json.loads((HERE / "settings.json").read_text())
        Publisher(config).sync(args.mode)


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        log("更新失败", type(error).__name__, str(error) if isinstance(error, RuntimeError) else "")
        sys.exit(1)
