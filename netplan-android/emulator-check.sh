#!/usr/bin/env bash
# Run by netplan-android.yml inside the emulator step: the app must scan by itself and find the router.
set -eu
mkdir -p www && echo '<title>Test router</title>' > www/index.html
python3 -m http.server 8080 --directory www >/dev/null 2>&1 &
WEB=$!
trap 'kill $WEB' EXIT
found() { adb logcat -d -s NetPlan:I | grep "scan finished" | tail -1; }
waitscan() { for _ in $(seq 60); do R=$(found || true); [ -n "$R" ] && break; sleep 2; done; echo "RESULT $1: ${R:-none}"; }
shot() { adb exec-out screencap -p > s.png; python3 -m pip -q install pillow 2>/dev/null || true
  python3 -c "from PIL import Image;i=Image.open('s.png').convert('RGB');i.thumbnail((420,1000));i.save('s.jpg',quality=60)"
  echo "SHOT $1 $(base64 -w0 s.jpg)"; }
adb logcat -c
adb install -r NetPlan.apk
adb shell am start -W -n il.netplan.scan/.MainActivity
waitscan first
sleep 3; shot scan
echo "$R" | grep -q "10.0.2.2\[.*8080" || { adb logcat -d | grep -E "AndroidRuntime|NetPlan|chromium" | tail -40; echo "FAILED: router not found"; exit 1; }
adb logcat -c
adb shell svc wifi disable; sleep 8; shot off
adb shell svc wifi enable
waitscan reconnect
if adb logcat -d | grep -q "FATAL EXCEPTION"; then adb logcat -d | grep -A15 "FATAL EXCEPTION"; exit 1; fi
adb shell pidof il.netplan.scan
[ -n "$R" ] || { echo "FAILED: no scan after reconnect"; exit 1; }
echo "OK app"
