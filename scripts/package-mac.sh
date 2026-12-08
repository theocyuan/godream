#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

ELECTRON_APP="$ROOT/node_modules/electron/dist/Electron.app"
case "$(file -b "$ELECTRON_APP/Contents/MacOS/Electron")" in
  *arm64*) TARGET_ARCH=arm64 ;;
  *x86_64*) TARGET_ARCH=x64 ;;
  *) echo "无法读取 Electron 的 macOS 架构，请检查本机依赖。" >&2; exit 1 ;;
esac

APP_DIR="$ROOT/release/mac-$TARGET_ARCH"
APP="$APP_DIR/godream.app"
STAGE="$ROOT/.package-stage"

rm -rf "$APP_DIR" "$STAGE"
mkdir -p "$APP_DIR" "$STAGE"

ditto "$ELECTRON_APP" "$APP"
cp -R "$ROOT/dist" "$STAGE/dist"
cp -R "$ROOT/electron" "$STAGE/electron"
cp "$ROOT/package.json" "$STAGE/package.json"

rm -f "$APP/Contents/Resources/default_app.asar"
"$ROOT/node_modules/.bin/asar" pack "$STAGE" "$APP/Contents/Resources/app.asar"
cp "$ROOT/build/icon.icns" "$APP/Contents/Resources/icon.icns"

PLIST="$APP/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Set :CFBundleDisplayName godream" "$PLIST"
/usr/libexec/PlistBuddy -c "Set :CFBundleName godream" "$PLIST"
/usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier com.godream.desktop" "$PLIST"
/usr/libexec/PlistBuddy -c "Set :CFBundleExecutable godream" "$PLIST"
/usr/libexec/PlistBuddy -c "Set :CFBundleIconFile icon" "$PLIST"
/usr/libexec/PlistBuddy -c "Set :CFBundleShortVersionString 0.1.0" "$PLIST"
/usr/libexec/PlistBuddy -c "Set :CFBundleVersion 1" "$PLIST"
/usr/libexec/PlistBuddy -c "Set :LSApplicationCategoryType public.app-category.productivity" "$PLIST"

mv "$APP/Contents/MacOS/Electron" "$APP/Contents/MacOS/godream"

rm -rf "$STAGE"
codesign --force --deep --sign - "$APP" >/dev/null 2>&1

echo "Packaged: $APP"
