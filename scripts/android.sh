#!/usr/bin/env bash
# Local Android builds with Gradle. No Expo account or EAS needed.
#   scripts/android.sh run|apk|aab uat|prod
set -euo pipefail

action="${1:-}"
flavor="${2:-}"
case "$action" in run | apk | aab) ;; *) echo "Usage: $0 run|apk|aab uat|prod" >&2; exit 1 ;; esac
case "$flavor" in uat) name=Uat app_id=com.chalochutti.app.uat ;;
  prod) name=Prod app_id=com.chalochutti.app ;;
  *) echo "Usage: $0 run|apk|aab uat|prod" >&2; exit 1 ;; esac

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
