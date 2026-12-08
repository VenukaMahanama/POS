#!/bin/bash
# Updates the robot's daily schedule: 4 pm, plus extra tries at 6 pm, 8 pm and when the Mac starts.
# The robot only works once a day; the extra tries close at once when today is done. Run: bash ~/pos-robot/update-schedule.sh
set -e
LABEL="lk.ceylonvolt.pos-sfa-robot"; DIR="$HOME/pos-robot"; PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
NODE="$(/usr/libexec/PlistBuddy -c 'Print :ProgramArguments:0' "$PLIST" 2>/dev/null || command -v node)"
[ -x "$NODE" ] || { echo "Could not find Node. Please run setup.sh again."; exit 1; }
cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array><string>$NODE</string><string>$DIR/sfa-robot.mjs</string></array>
  <key>WorkingDirectory</key><string>$DIR</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><false/>
  <key>StartCalendarInterval</key><array><dict><key>Hour</key><integer>16</integer><key>Minute</key><integer>0</integer></dict><dict><key>Hour</key><integer>18</integer><key>Minute</key><integer>0</integer></dict><dict><key>Hour</key><integer>20</integer><key>Minute</key><integer>0</integer></dict></array>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>$(dirname "$NODE"):/usr/bin:/bin:/usr/sbin:/sbin</string></dict>
  <key>StandardOutPath</key><string>$DIR/launchd.log</string>
  <key>StandardErrorPath</key><string>$DIR/launchd.log</string>
</dict></plist>
PL
launchctl bootout "gui/$(id -u)/$LABEL" >/dev/null 2>&1 || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "✅ Robot schedule updated: 4 pm, 6 pm, 8 pm and at start-up (works once a day, then closes)."
echo "   It is running once now to bring in today's invoices; you'll get a notification in about a minute."
