#!/usr/bin/env bash
# Local Android builds with Gradle. No Expo account or EAS needed.
#   scripts/android.sh start|run|apk|aab uat|prod
#   run   = build the debug app, install it and start the dev server
#   start = start the dev server and open the debug app that is already installed
set -euo pipefail

action="${1:-}"
flavor="${2:-}"
case "$action" in start | run | apk | aab) ;; *) echo "Usage: $0 start|run|apk|aab uat|prod" >&2; exit 1 ;; esac
case "$flavor" in uat) name=Uat app_id=com.chalochutti.app.uat ;;
  prod) name=Prod app_id=com.chalochutti.app ;;
  *) echo "Usage: $0 start|run|apk|aab uat|prod" >&2; exit 1 ;; esac

cd "$(dirname "$0")/.."

# Use the Node version from .nvmrc when nvm is available.
if [ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then
  set +eu
  . "${NVM_DIR:-$HOME/.nvm}/nvm.sh" --no-use
  nvm use --silent || { echo "Run 'nvm install' in this folder first." >&2; exit 1; }
  set -eu
fi

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
if [ -x /usr/libexec/java_home ]; then
  JAVA_HOME="$(/usr/libexec/java_home -v 17)"
  export JAVA_HOME
fi

if [ "$action" = run ]; then
  exec npx expo run:android --variant "${flavor}Debug" --app-id "$app_id"
fi

# Once the dev server is up, open the debug app on every connected device.
open_debug_app() {
  local tries=0 serial
  until curl -sf --max-time 2 http://localhost:8081/status >/dev/null; do
    tries=$((tries + 1))
    [ "$tries" -lt 60 ] || return 0
    sleep 1
  done
  for serial in $(adb devices | awk '$2 == "device" { print $1 }'); do
    if adb -s "$serial" shell dumpsys package "$app_id" </dev/null | grep DEBUGGABLE >/dev/null; then
      adb -s "$serial" reverse tcp:8081 tcp:8081 >/dev/null
      adb -s "$serial" shell am force-stop "$app_id" </dev/null
      adb -s "$serial" shell am start -n "$app_id/com.chalochutti.app.MainActivity" </dev/null >/dev/null
      echo "Opened $app_id on $serial"
    else
      echo "No $flavor debug app on $serial. Install it once with: npm run android$([ "$flavor" = uat ] || echo ":$flavor")"
    fi
  done
}

if [ "$action" = start ]; then
  if curl -sf --max-time 2 http://localhost:8081/status >/dev/null; then
    echo "A dev server is already running on port 8081. Stop it first (Ctrl+C in its terminal)." >&2
    exit 1
  fi
  open_debug_app &
  exec npx expo start --port 8081
fi

export NODE_ENV=production
# Real phones only need the ARM builds; this keeps the APK smaller.
gradle_args=(-PreactNativeArchitectures=armeabi-v7a,arm64-v8a)

cd android
if [ "$action" = apk ]; then
  ./gradlew ":app:assemble${name}Release" "${gradle_args[@]}"
  out="app/build/outputs/apk/$flavor/release/app-$flavor-release.apk"
else
  ./gradlew ":app:bundle${name}Release" "${gradle_args[@]}"
  out="app/build/outputs/bundle/${flavor}Release/app-$flavor-release.aab"
fi
echo "Built: $PWD/$out"
