#!/usr/bin/env bash
set -euo pipefail

# Core CLI, keyring, PDF/OCR (Poppler + Tesseract Arabic/English), and search tools.
sudo apt-get update
sudo apt-get install -y --no-install-recommends \
  ca-certificates \
  curl \
  git \
  tmux \
  ripgrep \
  jq \
  dbus \
  dbus-x11 \
  gnome-keyring \
  libsecret-tools \
  poppler-utils \
  tesseract-ocr \
  tesseract-ocr-ara \
  tesseract-ocr-eng

export PATH="$HOME/.local/bin:$PATH"
mkdir -p "$HOME/.local/bin"

# M-I03: Antigravity CLI installer verification & trust boundary.
# Upstream URL is owner-trusted; set ANTIGRAVITY_INSTALLER_SHA256 to enforce
# strict SHA-256 verification before executing the downloaded script.
ANTIGRAVITY_INSTALLER_URL="${ANTIGRAVITY_INSTALLER_URL:-https://antigravity.google/cli/install.sh}"
ANTIGRAVITY_INSTALLER_SHA256="${ANTIGRAVITY_INSTALLER_SHA256:-}"

if ! command -v agy >/dev/null 2>&1; then
  installer=$(mktemp)
  trap 'rm -f "$installer"' EXIT
  curl --proto '=https' --tlsv1.2 --fail --silent --show-error --location \
    "$ANTIGRAVITY_INSTALLER_URL" -o "$installer"
  actual_sha256=$(sha256sum "$installer" | awk '{print $1}')
  printf 'Downloaded %s (sha256: %s)\n' "$ANTIGRAVITY_INSTALLER_URL" "$actual_sha256"
  if [[ -n "$ANTIGRAVITY_INSTALLER_SHA256" ]]; then
    printf '%s  %s\n' "$ANTIGRAVITY_INSTALLER_SHA256" "$installer" | sha256sum -c -
  else
    printf 'Note (M-I03): ANTIGRAVITY_INSTALLER_SHA256 not set; proceeding with owner-trusted HTTPS installer.\n' >&2
  fi
  bash "$installer"
fi

cat > "$HOME/.local/bin/agy-session" <<'WRAPPER'
#!/usr/bin/env bash
set -euo pipefail
# Isolate the D-Bus session, then unlock the local encrypted keyring.
# No keyring password or Google credential is saved in this script.
exec dbus-run-session -- bash -c '
  set -euo pipefail
  read -r -s -p "Local keyring password (choose one on first use): " password
  printf "\n"
  if [[ -z "$password" ]]; then
    echo "Use a non-empty keyring password." >&2
    exit 1
  fi
  printf "%s" "$password" | gnome-keyring-daemon --unlock --components=secrets >/dev/null
  unset password
  exec "$HOME/.local/bin/agy" "$@"
' agy-session "$@"
WRAPPER
chmod 700 "$HOME/.local/bin/agy-session"

# Optional Playwright + pypdfium2 bootstrap when Node/Python are available.
if command -v node >/dev/null 2>&1 && command -v python3 >/dev/null 2>&1 && [[ -f "tools/setup-skills.sh" ]]; then
  bash -c 'set -euo pipefail; source tools/setup-skills.sh' || \
    printf 'Warning: tools/setup-skills.sh did not complete cleanly; run "source tools/setup-skills.sh" manually if Playwright/Chromium is needed.\n' >&2
fi

agy --version
printf '%s\n' 'Antigravity CLI installed. Run: tmux new -As antigravity' 'Then: agy-session'
