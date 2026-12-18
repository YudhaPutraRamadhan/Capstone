"""Azure Expo only. The root-owned controller is never loaded from the downloaded release."""
import fcntl
from datetime import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import socket
import subprocess
import tempfile
import time
from urllib.request import Request, urlopen

REPO = "YudhaPutraRamadhan/Capstone"
CI_ID = 393818851
REQUIRED = {"Build & test", "Windows standalone artifact", "Windows deployment configuration",
            "Azure Expo tests"}
BASE = Path("/srv/capstone-expo")
RELEASES = BASE / "releases"
CURRENT = BASE / "current"
STATE = Path("/var/lib/capstone-expo-cd")
REPORT = STATE / "status.json"
PENDING = STATE / "pending.json"
SERVICE = "capstone-expo.service"
BUILDER = "capstone-expo-build"
APP = "capstone-expo"
ORIGIN = os.getenv("EXPO_ORIGIN", "")


def require(condition, reason):
    if not condition:
        raise RuntimeError(reason)


def command(*args, timeout=60):
    return subprocess.check_output(args, text=True, timeout=timeout).strip()


def github(path):
    request = Request("https://api.github.com/repos/" + REPO + path,
                      headers={"Accept": "application/vnd.github+json", "User-Agent": "capstone-azure-expo"})
    with urlopen(request, timeout=15) as response:
        return json.load(response)


def verified_request(deployment):
    sha = deployment["sha"]
    require(deployment["environment"] == "azure-expo" and deployment["task"] == "deploy"
            and deployment["creator"]["login"] == "github-actions[bot]"
            and re.fullmatch(r"[0-9a-f]{40}", sha), "Invalid deployment identity")
    payload = deployment["payload"]
    if isinstance(payload, str):
        payload = json.loads(payload)
    run_id = int(payload["ci_run"])
    attempt = int(payload["ci_attempt"])
    run_path = f"/actions/runs/{run_id}"
    run = github(run_path)
    require(run["workflow_id"] == CI_ID and run["path"] == ".github/workflows/ci.yml"
            and run["repository"]["id"] == 1425326334 and run["head_repository"]["id"] == 1425326334
            and run["event"] == "push" and run["head_branch"] == "master" and run["head_sha"] == sha
            and run["run_attempt"] == attempt and run["status"] == "completed"
            and run["conclusion"] == "success", "CI did not authorize this commit")
    jobs = github(f"{run_path}/jobs?filter=latest&per_page=100")["jobs"]
    passed = {job["name"] for job in jobs if job["conclusion"] == "success" and job["head_sha"] == sha}
    require(REQUIRED <= passed, "Missing successful tests: " + str(REQUIRED - passed))
    return sha


def latest_sha():
    return command("runuser", "-u", BUILDER, "--", "git", "ls-remote", "--exit-code", "--heads",
                   "https://github.com/" + REPO + ".git", "refs/heads/master", timeout=25).split()[0]


def write_atomic(path, data, mode=0o600):
    temporary = path.with_suffix(".tmp")
    with temporary.open("w", encoding="utf8") as stream:
        os.fchmod(stream.fileno(), mode)
        json.dump(data, stream)
        stream.flush()
        os.fsync(stream.fileno())
    temporary.replace(path)
    directory = os.open(path.parent, os.O_DIRECTORY)
    try:
        os.fsync(directory)
    finally:
        os.close(directory)


def report(request, state):
    print(f"Deploy {request['id']} {request['sha']} {state}", flush=True)
    write_atomic(REPORT, {"id": str(request["id"]), "sha": request["sha"], "state": state}, 0o644)


def live():
    return CURRENT.resolve(strict=True)


def select_release(path):
    require(path.parent == RELEASES and path.resolve(strict=True) == path and
            (path / "server.js").is_file(), "Unexpected release directory")
    temporary = BASE / ".switch"
    temporary.unlink(missing_ok=True)
    temporary.symlink_to(path)
    temporary.replace(CURRENT)


def check_url(base, path):
    with urlopen(base + path, timeout=5) as response:
        require(response.status == 200 and response.geturl() == base + path, "HTTP check failed")
        body = response.read()
        if path == "/api/health":
            health = json.loads(body)
            require(health["status"] == "ok" and health["checks"]["app"] == "ok"
                    and health["checks"]["database"] == "ok", "Application or DB not ready")
        elif path == "/login":
            require(b'id="username"' in body, "Missing login form")
        else:
            require(b"Demo Expo CO-5" not in body and b"<html" in body, "Unexpected Expo page")


def ready(base):
    for i in range(25):
        try:
            check_url(base, "/api/health")
            break
        except (OSError, RuntimeError, ValueError, KeyError):
            if i == 24:
                raise
            time.sleep(1)
    for path in ("/login", "/", "/arsip"):
        check_url(base, path)


def restart_and_check(path):
    select_release(path)
    command("systemctl", "reset-failed", SERVICE)
    command("systemctl", "restart", SERVICE)
    ready(ORIGIN)
    pid = int(command("systemctl", "show", SERVICE, "--property=MainPID", "--value"))
    require(Path(f"/proc/{pid}/cwd").resolve(strict=True) == path, "Unexpected active build")
    time.sleep(3)
    check_url(ORIGIN, "/api/health")


def recover():
    pending = json.loads(PENDING.read_text())
    previous = RELEASES / pending["previous"]
    try:
        restart_and_check(previous)
    except Exception:
        report(pending, "rollback_failed")
        raise
    report(pending, "rolled_back")
    PENDING.unlink()


def verify_external(request):
    report(request, "verifying")
    for delay in (7, 10, 15, 20, 25, 30):
        time.sleep(delay)
        try:
            statuses = github(f"/deployments/{int(request['id'])}/statuses?per_page=1")
        except OSError:
            continue
        if not statuses:
            continue
        status = statuses[0]
        require(status["state"] == "in_progress", "Deployment aborted by GitHub")
        if (status["creator"]["login"] == "github-actions[bot]"
                and status.get("description") == "Expo HTTPS verified"):
            check_url(ORIGIN, "/api/health")
            return
    raise RuntimeError("No HTTPS confirmation from GitHub Actions")


def activate(request, release):
    previous = live()
    require(previous.parent == RELEASES and previous != release, "Invalid previous version")
    write_atomic(PENDING, {"id": str(request["id"]), "sha": request["sha"], "previous": previous.name})
    try:
        restart_and_check(release)
        verify_external(request)
        report(request, "success")
        PENDING.unlink()
    except BaseException:
        recover()
        raise


def check_schema(directory):
    # No application credentials, migration credentials, SQL from git or seed scripts run as root.
    versions = command("runuser", "-u", "postgres", "--", "psql", "-XAt", "-v", "ON_ERROR_STOP=1",
                       "-d", "dpupkp_demo", "-c", "SELECT version, sha256 FROM schema_migrations")
    installed = dict(row.split("|") for row in versions.splitlines())
    expected = {file.name: hashlib.sha256(file.read_bytes().replace(b"\r\n", b"\n")).hexdigest()
                for file in directory.iterdir() if re.fullmatch(r"\d{3}-[a-z0-9-]+\.sql", file.name)}
    require(installed and installed == expected, "Schema mismatch. Review the Expo migration before release.")


def build(sha, target):
    require(shutil.disk_usage(BASE).free > 5 * 1024**3, "Insufficient free space")
    with tempfile.TemporaryDirectory(dir=BASE, prefix=".build-") as scratch:
        stage = Path(scratch)
        shutil.chown(stage, user=BUILDER)
        subprocess.run([
            "systemd-run", "--wait", "--collect", "--pipe", "--quiet", "--unit=capstone-expo-compile",
            "-p", "User=" + BUILDER, "-p", "NoNewPrivileges=yes", "-p", "PrivateTmp=yes",
            "-p", "PrivateDevices=yes", "-p", "ProtectSystem=strict", "-p", "ProtectHome=yes",
            "-p", "InaccessiblePaths=/etc/capstone-expo /var/lib/capstone-expo /var/log/capstone-expo",
            # Next build workers require loopback. Keep Azure instance metadata inaccessible.
            "-p", "IPAddressDeny=169.254.0.0/16 fe80::/10",
            "-p", "ReadWritePaths=" + scratch,
            "-p", "MemoryMax=4G", "-p", "TasksMax=300", "-p", "RuntimeMaxSec=480",
            "--working-directory=" + scratch, "/bin/bash", "/usr/local/lib/capstone-expo/build.sh", sha,
        ], check=True, timeout=510)
        package = stage / "package"
        migrations = stage / "source/scripts/migrations"
        for directory in (migrations, package):
            require(directory.resolve(strict=True) == directory, "Unsafe build directory")
            for entry in directory.rglob("*"):
                require(not entry.is_symlink() and not entry.name.startswith(".env")
                        and (entry.is_dir() or (entry.is_file() and entry.stat().st_nlink == 1)),
                        "Unexpected file in build output")
        check_schema(migrations)
        require(not target.exists() and (package / "server.js").is_file(), "Invalid release")
        (package / ".next/cache").mkdir(exist_ok=True)
        for entry in [package, *package.rglob("*")]:
            shutil.chown(entry, user="root", group=APP)
            entry.chmod(0o750 if entry.is_dir() else 0o640)
        shutil.chown(package / ".next/cache", user=APP)
        package.rename(target)


def preflight(release):
    name = "capstone-expo-preflight.service"
    command("systemd-run", "--quiet", "--collect", "--unit=" + name,
            "-p", "User=" + APP, "-p", "NoNewPrivileges=yes", "-p", "ProtectSystem=strict",
            "-p", "PrivateTmp=yes", "-p", "ProtectHome=yes", "-p", "RuntimeMaxSec=120",
            "-p", "EnvironmentFile=/etc/capstone-expo/app.env",
            "-p", f"ReadWritePaths=/var/log/capstone-expo {release}/.next/cache",
            "--working-directory=" + str(release), "/usr/bin/env", "HOSTNAME=127.0.0.1", "PORT=3119",
            "PGOPTIONS=-c default_transaction_read_only=on", "/usr/local/bin/node", "server.js")
    try:
        ready("http://127.0.0.1:3119")
    finally:
        subprocess.run(["systemctl", "stop", name], check=False, timeout=40)


def prune():
    # Only remove old releases produced by this controller. Manual versions are kept.
    managed = [p for p in RELEASES.iterdir() if re.fullmatch(r"expo-[0-9a-f]{40}-[0-9]+", p.name)
               and p.is_dir() and not p.is_symlink() and p != live()]
    for old in sorted(managed, key=lambda p: p.stat().st_mtime, reverse=True)[3:]:
        shutil.rmtree(old)


def deploy(request):
    # A VM that was powered off must not apply a timed-out request on boot.
    created = datetime.fromisoformat(request["created_at"].replace("Z", "+00:00")).timestamp()
    if time.time() - created > 300:
        report(request, "superseded")
        return
    sha = verified_request(request)
    if latest_sha() != sha:
        report(request, "superseded")
        return
    release = RELEASES / f"expo-{sha}-{int(request['id'])}"
    report(request, "building")
    try:
        build(sha, release)
        preflight(release)
        if latest_sha() != sha or time.time() - created > 750:
            report(request, "superseded")
            return
    except Exception:
        report(request, "failed")
        raise
    activate(request, release)
    prune()


def main():
    require(socket.gethostname().split(".")[0] == "vm-capstone-expo"
            and re.fullmatch(r"https://[a-zA-Z0-9.-]+", ORIGIN), "Not the Azure Expo host")
    with (STATE / "lock").open("w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        if PENDING.exists():
            recover()
            return
        requests = github("/deployments?environment=azure-expo&per_page=1")
        if not requests:
            return
        request = requests[0]
        if REPORT.exists():
            last = json.loads(REPORT.read_text())
            if int(last["id"]) >= int(request["id"]):
                if last["state"] == "building":
                    report(last, "failed")
                return
        deploy(request)


if __name__ == "__main__":
    main()
