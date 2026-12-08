#!/usr/bin/env bash
set -euo pipefail

APP_NAME="godream.app"
SOURCE="${1:-}"
if [[ "$(basename "$SOURCE")" != "$APP_NAME" || ! -d "$SOURCE" ]]; then
  echo "用法：bash scripts/install-mac.sh <本次打包输出的 godream.app 路径>" >&2
  exit 1
fi
USER_APPS="$HOME/Applications"
INSTALL_DIR=/Applications

if [[ ! -e "$INSTALL_DIR/$APP_NAME" ]]; then
  if [[ -e "$USER_APPS/$APP_NAME" || ! -w "$INSTALL_DIR" ]]; then
    INSTALL_DIR="$USER_APPS"
    mkdir -p "$INSTALL_DIR"
  fi
fi
TARGET="$INSTALL_DIR/$APP_NAME"

if pgrep -f '[/]godream\.app/Contents/MacOS/godream( |$)' >/dev/null; then
  echo "请先退出 godream，再安装新版本。" >&2
  exit 1
fi

codesign --verify --deep --strict "$SOURCE"
STAGE="$(mktemp -d "$INSTALL_DIR/.godream-install.XXXXXX")"
trap 'rm -rf "$STAGE"' EXIT
ditto "$SOURCE" "$STAGE/$APP_NAME"
codesign --verify --deep --strict "$STAGE/$APP_NAME"
cmp "$SOURCE/Contents/Resources/app.asar" "$STAGE/$APP_NAME/Contents/Resources/app.asar"

BACKUP="$STAGE/previous.app"
if [[ -e "$TARGET" ]]; then
  mv "$TARGET" "$BACKUP"
fi
if ! mv "$STAGE/$APP_NAME" "$TARGET"; then
  if [[ -e "$BACKUP" ]] && ! mv "$BACKUP" "$TARGET"; then
    trap - EXIT
    echo "旧版应用备份位于 $BACKUP" >&2
  fi
  exit 1
fi

echo "Installed: $TARGET"
