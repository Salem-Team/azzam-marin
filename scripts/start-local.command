#!/bin/bash
set -u
export PATH="/usr/bin:/bin:/usr/sbin:/sbin:/opt/homebrew/bin:/opt/homebrew/opt/node@22/bin:$PATH"
export AZZAM_LIVE=1
cd "$(dirname "$0")/.."
echo "=============================================="
echo " AZZAM MARINE — local server (auto-refresh)"
echo " http://127.0.0.1:3456/dashboard"
echo " Keep this Terminal window OPEN."
echo " Save any file under src/ → rebuild → browser reloads."
echo "=============================================="
echo

# If a healthy instance is already up, do not kill it / start a second fighter.
pidfile=".next/live-server.pid"
if [ -f "$pidfile" ]; then
  oldpid="$(tr -d '[:space:]' < "$pidfile" 2>/dev/null || true)"
  if [ -n "${oldpid:-}" ] && kill -0 "$oldpid" 2>/dev/null; then
    code="$(curl -s -o /dev/null -w "%{http_code}" --connect-timeout 2 --max-time 3 http://127.0.0.1:3456/dashboard 2>/dev/null || echo 000)"
    if [ "$code" = "200" ]; then
      echo "[azzam] already running (pid $oldpid) — http://127.0.0.1:3456/dashboard"
      echo "Close this window. Do not open start-local twice."
      open "http://127.0.0.1:3456/dashboard" 2>/dev/null || true
      # Keep the window from exiting instantly so the user can read the message.
      sleep 5
      exit 0
    fi
  fi
fi

while true; do
  # Only free the port when we are about to become the owner (lock stale / down).
  if lsof -tiTCP:3456 -sTCP:LISTEN >/dev/null 2>&1; then
    if [ -f "$pidfile" ]; then
      oldpid="$(tr -d '[:space:]' < "$pidfile" 2>/dev/null || true)"
      if [ -n "${oldpid:-}" ] && kill -0 "$oldpid" 2>/dev/null; then
        code="$(curl -s -o /dev/null -w "%{http_code}" --connect-timeout 1 --max-time 2 http://127.0.0.1:3456/dashboard 2>/dev/null || echo 000)"
        if [ "$code" = "200" ]; then
          echo "[azzam] another live-server is healthy — standing down"
          sleep 5
          exit 0
        fi
      fi
    fi
    lsof -tiTCP:3456 -sTCP:LISTEN | xargs kill -9 2>/dev/null || true
    sleep 0.3
  fi
  node scripts/live-server.mjs
  status=$?
  # live-server exits 0 when another instance already holds the lock
  if [ "$status" -eq 0 ] && [ -f "$pidfile" ]; then
    oldpid="$(tr -d '[:space:]' < "$pidfile" 2>/dev/null || true)"
    if [ -n "${oldpid:-}" ] && kill -0 "$oldpid" 2>/dev/null && [ "$oldpid" != "$$" ]; then
      echo "[azzam] live-server already owned by pid $oldpid — not restarting"
      sleep 5
      exit 0
    fi
  fi
  echo "[azzam] live-server exited — restarting in 1s…"
  sleep 1
done
