#!/usr/bin/env sh
# Source this file from the repository root in sh, bash, or Git Bash.
begoodboy_setup_skills() {
  if ! node -e "require('playwright')" 2>/dev/null; then
    local_root=$(npm root -g) || return 1
    NODE_PATH="$local_root${NODE_PATH:+:$NODE_PATH}"
    export NODE_PATH
    node -e "require('playwright')" || return 1
  fi
  browser_path=${CHROMIUM:-${PW_EXECUTABLE_PATH:-}}
  if [ -z "$browser_path" ]; then
    for browser_name in chromium chromium-browser google-chrome chrome.exe; do
      browser_path=$(command -v "$browser_name") && break
    done
    if [ -z "$browser_path" ]; then
      browser_path=$(node -p "require('playwright').chromium.executablePath()") || return 1
    fi
  fi
  if [ ! -x "$browser_path" ]; then
    echo "Set CHROMIUM to your Chromium executable." >&2
    return 1
  fi
  export CHROMIUM="$browser_path" PW_EXECUTABLE_PATH="$browser_path" PW_HEADLESS="${PW_HEADLESS:-true}"
}
begoodboy_setup_skills
