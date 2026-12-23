"""Checks NetPlan.exe on a real Windows machine (run by netplan-exe.yml).

Only this computer's own address is scanned: the runner's network is not ours to scan.
"""
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.request

sys.path.insert(0, os.path.abspath("netplan/agent"))
sys.stdout.reconfigure(encoding="utf-8")
from netplan_core import monitor, sysinfo, util  # noqa: E402
from netplan_core.store import Store  # noqa: E402

BASE = "http://127.0.0.1:8765"
QUIET = {"auto_scan_on_connect": False, "rescan_minutes": 0, "public_ip_lookup": False}


def get(path):
    with urllib.request.urlopen(BASE + path, timeout=10) as r:
        return r.read()


def wait(fn, secs, what):
    end = time.time() + secs
    while time.time() < end:
        try:
            v = fn()
            if v:
                return v
        except OSError:
            pass
        time.sleep(1)
    raise SystemExit("FAILED: " + what)


def check_exe(exe):
    ip = util.local_source_ip()
    s = Store()  # the same database the program will open
    s.save_settings(dict(QUIET, custom_range=f"{ip}/32"))
    s.db.close()
    p = subprocess.Popen([exe, "--no-browser"])
    try:
        st = wait(lambda: (lambda x: x if x["lan"] else None)(json.loads(get("/api/state"))), 90, "agent did not start")
        assert st["lan"]["ip"] == ip, st["lan"]
        assert st["app"]["psutil"] and st["app"]["ping"], st["app"]
        assert b"NetPlan" in get("/"), "dashboard is missing from the exe"
        assert len(get("/app.js")) > 10000
        req = urllib.request.Request(BASE + "/api/scan/devices", data=b"{}", headers={"X-NetPlan": "1"})
        urllib.request.urlopen(req, timeout=10).read()
        st = wait(lambda: (lambda x: x if x["scan"] and not x["progress"]["running"] else None)(json.loads(get("/api/state"))),
                  90, "scan did not finish")
        assert any(d["ip"] == ip and d["online"] for d in st["devices"]), st["devices"]
        print("OK exe", st["app"]["version"], "scan found", len(st["devices"]), "device(s)")
        second = subprocess.run([exe, "--no-browser"], timeout=60)
        assert second.returncode == 0
        print("OK second start exits and leaves the first one running:", json.loads(get("/api/ping"))["ok"])
    finally:
        subprocess.run(["taskkill", "/F", "/T", "/PID", str(p.pid)], capture_output=True)


def check_link():
    """Disable and enable a spare virtual adapter; the watcher must notice both quickly."""
    names = util.powershell("Get-NetAdapter | Where-Object {$_.Name -like 'vEthernet*' -and $_.Status -eq 'Up'} | "
                            "ForEach-Object {$_.Name}").split("\n")
    name = next((n.strip() for n in names if n.strip()), "")
    if not name:
        print("::warning::link check SKIPPED: no spare adapter on this runner")
        return
    real = sysinfo.classify_iface
    sysinfo.classify_iface = lambda n, *a: "ethernet" if n == name else real(n, *a)
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d:
        store = Store(os.path.join(d, "t.db"))
        store.save_settings(QUIET)
        e = monitor.Engine(store)
        import threading
        threading.Thread(target=e._link_watch, daemon=True).start()
        assert e.ready.wait(60)
        time.sleep(3)
        kinds = lambda: [x["kind"] for x in store.events()]  # noqa: E731
        try:
            util.powershell(f"Disable-NetAdapter -Name '{name}' -Confirm:$false")
            print("after disable:", util.powershell(f"(Get-NetAdapter -Name '{name}').Status").strip(),
                  "| psutil sees it:", name in sysinfo.psutil.net_if_stats())
            wait(lambda: {"link_down", "iface_gone"} & set(kinds()), 20, "unplug not noticed")
            util.powershell(f"Enable-NetAdapter -Name '{name}' -Confirm:$false")
            t = time.time()
            for _ in range(5):
                st = sysinfo.psutil.net_if_stats().get(name)
                print(f"+{time.time() - t:.0f}s", util.powershell(f"(Get-NetAdapter -Name '{name}').Status").strip(), "| psutil:",
                      st and st.isup, [a.address for a in sysinfo.psutil.net_if_addrs().get(name, [])], "| watcher:", e.link_state)
                time.sleep(3)
            wait(lambda: "connected" in kinds(), 30, "reconnect not noticed: " + str(kinds()))
            print(f"OK reconnect of '{name}' noticed after {time.time() - t:.0f}s")
        finally:
            e.stop.set()


check_exe(os.path.abspath(sys.argv[1]))
check_link()
