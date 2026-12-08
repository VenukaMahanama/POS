#!/bin/bash
# POS · robot/setup.sh — installs the SFA invoice robot on this Mac. Run it in Terminal with:
#   bash <(curl -fsSL https://raw.githubusercontent.com/VenukaMahanama/POS/main/robot/setup.sh)
# Safe to run again at any time (for example after changing the SFA password).
set -uo pipefail
REPO="https://raw.githubusercontent.com/VenukaMahanama/POS/main"
DIR="$HOME/pos-robot"; SVC="POS SFA robot"; LABEL="lk.ceylonvolt.pos-sfa-robot"; HOUR="${POS_ROBOT_HOUR:-16}"
say()  { printf '\n\033[1;34m%s\033[0m\n' "$1"; }
ok()   { printf '\033[32m✔ %s\033[0m\n' "$1"; }
bad()  { printf '\033[31m✘ %s\033[0m\n' "$1"; }
stop() { bad "$1"; echo "Nothing else was changed. Fix that and run the same command again."; exit 1; }

say "Step 1 of 6 · Node.js"
NODE="$(command -v node || true)"
[ -n "$NODE" ] || stop "Node.js is not installed. Install the LTS version from https://nodejs.org, then run this again."
ok "Node $($NODE -v)"

say "Step 2 of 6 · Downloading the robot into $DIR"
mkdir -p "$DIR" && cd "$DIR" || stop "Cannot create $DIR"
curl -fsSL "$REPO/robot/sfa-robot.mjs" -o sfa-robot.mjs && curl -fsSL "$REPO/robot/package.json" -o package.json || stop "Download failed. Check the internet."
POS_URL="$(curl -fsSL "$REPO/js/config.js" | grep -oE 'https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec' | head -1)"
[ -n "$POS_URL" ] || stop "Could not find the POS Web App URL."
printf '{\n  "sfaUrl": "http://kclsfa.acl.lk:8796",\n  "posUrl": "%s",\n  "days": 7\n}\n' "$POS_URL" > config.json
ok "Downloaded"

say "Step 3 of 6 · The robot's own browser (about 150 MB the first time)"
npm install --silent --no-audit --no-fund >/dev/null 2>&1 || stop "npm install failed."
npx --yes playwright install chromium >/dev/null 2>&1 || stop "Could not download the robot's browser."
ok "Installed"

say "Step 4 of 6 · Your KCL SFA login (saved only in this Mac's Keychain)"
echo "Type it exactly as you type it on the SFA login page."
for try in 1 2 3; do
  read -r -p "SFA username: " SFA_USER </dev/tty
  read -r -s -p "SFA password (hidden): " SFA_PASS </dev/tty; echo
  security add-generic-password -U -s "$SVC" -a sfa-username -w "$SFA_USER" >/dev/null 2>&1
  security add-generic-password -U -s "$SVC" -a sfa-password -w "$SFA_PASS" >/dev/null 2>&1
  unset SFA_PASS
  echo "Checking the login on the SFA site..."
  if "$NODE" sfa-robot.mjs --test-login; then ok "SFA login works"; break; fi
  [ "$try" = 3 ] && stop "The SFA login did not work 3 times. Check the username/password on the SFA site itself (and look at $DIR/login-error.png)."
  bad "That did not work, please type them again."
done

say "Step 5 of 6 · Connecting the robot to your POS"
security find-generic-password -s "$SVC" -a robot-key -w >/dev/null 2>&1 || \
  security add-generic-password -U -s "$SVC" -a robot-key -w "$(openssl rand -hex 24)" >/dev/null 2>&1
echo "Log in with a POS **Admin** account once. The robot then registers its own key with the POS."
echo "(Nothing to copy or paste. Your POS password is not saved.)"
for try in 1 2 3; do
  read -r -p "POS admin username: " POS_USER </dev/tty
  read -r -s -p "POS admin password (hidden): " POS_PASS </dev/tty; echo
  if POS_USER="$POS_USER" POS_PASS="$POS_PASS" "$NODE" sfa-robot.mjs --register; then unset POS_PASS; ok "Connected to the POS"; break; fi
  unset POS_PASS
  [ "$try" = 3 ] && stop "Could not connect to the POS."
  bad "Please try again."
done

say "Step 6 of 6 · Every day at ${HOUR}:00"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"; mkdir -p "$HOME/Library/LaunchAgents"
cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array><string>$NODE</string><string>$DIR/sfa-robot.mjs</string></array>
  <key>WorkingDirectory</key><string>$DIR</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><false/>
  <key>StartCalendarInterval</key><array><dict><key>Hour</key><integer>$HOUR</integer><key>Minute</key><integer>0</integer></dict><dict><key>Hour</key><integer>$((HOUR+2))</integer><key>Minute</key><integer>0</integer></dict><dict><key>Hour</key><integer>$((HOUR+4))</integer><key>Minute</key><integer>0</integer></dict></array>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>$(dirname "$NODE"):/usr/bin:/bin:/usr/sbin:/sbin</string></dict>
  <key>StandardOutPath</key><string>$DIR/launchd.log</string>
  <key>StandardErrorPath</key><string>$DIR/launchd.log</string>
</dict></plist>
PL
launchctl bootout "gui/$(id -u)/$LABEL" >/dev/null 2>&1 || true
launchctl bootstrap "gui/$(id -u)" "$PLIST" || stop "Could not set the daily schedule."
ok "Scheduled: every day at ${HOUR}:00, with extra tries 2 and 4 hours later and when the Mac starts (it only works once a day). It closes itself after each run."

say "First run now"
"$NODE" sfa-robot.mjs && ok "All done." || bad "The first run had a problem: see the message above and $DIR/robot.log"
echo
echo "Log: $DIR/robot.log  ·  Run by hand: node $DIR/sfa-robot.mjs  ·  Preview only: node $DIR/sfa-robot.mjs --dry-run"
