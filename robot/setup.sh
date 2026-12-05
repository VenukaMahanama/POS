#!/bin/bash
# POS · robot/setup.sh — installs the SFA invoice robot on this Mac. Run it in Terminal with:
#   bash <(curl -fsSL https://raw.githubusercontent.com/VenukaMahanama/POS/main/robot/setup.sh)
# Safe to run again (for example to change the SFA password or the time).
set -euo pipefail
REPO="https://raw.githubusercontent.com/VenukaMahanama/POS/main"
DIR="$HOME/pos-robot"; SVC="POS SFA robot"; LABEL="lk.ceylonvolt.pos-sfa-robot"; HOUR="${POS_ROBOT_HOUR:-16}"
say() { printf '\n\033[1m%s\033[0m\n' "$1"; }

say "1/6  Checking Node.js"
NODE="$(command -v node || true)"
[ -n "$NODE" ] || { echo "Node.js is not installed. Install the LTS version from https://nodejs.org and run this again."; exit 1; }
echo "Node $($NODE -v) at $NODE"

say "2/6  Downloading the robot into $DIR"
mkdir -p "$DIR"; cd "$DIR"
curl -fsSL "$REPO/robot/sfa-robot.mjs" -o sfa-robot.mjs
curl -fsSL "$REPO/robot/package.json" -o package.json
POS_URL="$(curl -fsSL "$REPO/js/config.js" | grep -oE 'https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec' | head -1)"
[ -n "$POS_URL" ] || { echo "Could not find the POS Web App URL in js/config.js."; exit 1; }
printf '{\n  "sfaUrl": "http://kclsfa.acl.lk:8796",\n  "posUrl": "%s",\n  "days": 7\n}\n' "$POS_URL" > config.json

say "3/6  Installing the robot's browser (about 150 MB, a few minutes the first time)"
npm install --silent --no-audit --no-fund
npx --yes playwright install chromium

say "4/6  Saving your KCL SFA login in this Mac's Keychain (never in a file)"
read -r -p "SFA username / email: " SFA_USER </dev/tty
security add-generic-password -U -s "$SVC" -a sfa-username -w "$SFA_USER"
echo "SFA password (you will be asked twice; typing is hidden):"
security delete-generic-password -s "$SVC" -a sfa-password >/dev/null 2>&1 || true
security add-generic-password -s "$SVC" -a sfa-password -w </dev/tty

say "5/6  Robot key (lets the robot add invoices to the POS without your POS password)"
if ! security find-generic-password -s "$SVC" -a robot-key -w >/dev/null 2>&1; then
  security add-generic-password -U -s "$SVC" -a robot-key -w "$(openssl rand -hex 24)"
fi
security find-generic-password -s "$SVC" -a robot-key -w | tr -d '\n' | pbcopy
echo "The robot key is now COPIED to your clipboard. Paste it into Google Apps Script:"
echo "  script.google.com > Ceylon Volt POS Database > Project Settings (gear) > Script properties"
echo "  > Add script property:   Property = ROBOT_KEY    Value = (Cmd+V)   > Save script properties"
read -r -p "Press Enter when you have saved ROBOT_KEY in Apps Script... " _ </dev/tty
printf 'x' | pbcopy   # clear the clipboard

say "6/6  Running it every day at ${HOUR}:00"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"; mkdir -p "$HOME/Library/LaunchAgents"
cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array><string>$NODE</string><string>$DIR/sfa-robot.mjs</string></array>
  <key>WorkingDirectory</key><string>$DIR</string>
  <key>RunAtLoad</key><false/>
  <key>KeepAlive</key><false/>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>$HOUR</integer><key>Minute</key><integer>0</integer></dict>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>$(dirname "$NODE"):/usr/bin:/bin:/usr/sbin:/sbin</string></dict>
  <key>StandardOutPath</key><string>$DIR/launchd.log</string>
  <key>StandardErrorPath</key><string>$DIR/launchd.log</string>
</dict></plist>
PL
launchctl bootout "gui/$(id -u)/$LABEL" >/dev/null 2>&1 || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "Scheduled: every day at ${HOUR}:00 (if the Mac is asleep then, it runs when it wakes up)."

say "First run now"
"$NODE" "$DIR/sfa-robot.mjs" || true
echo
echo "Done. Log: $DIR/robot.log   ·   Run by hand: node $DIR/sfa-robot.mjs   ·   Try without sending: node $DIR/sfa-robot.mjs --dry-run"
