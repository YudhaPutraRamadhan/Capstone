#!/bin/bash
# Installed outside the checkout. Runs only as the dedicated Expo build user.
set -euo pipefail
[[ "$(id -un)" == capstone-expo-build && "$1" =~ ^[0-9a-f]{40}$ ]]
export HOME="$PWD" NEXT_TELEMETRY_DISABLED=1 EXPO_BUILD=1 GIT_TERMINAL_PROMPT=0
git clone --quiet --depth=1 --branch master --no-tags --single-branch \
  https://github.com/YudhaPutraRamadhan/Capstone.git source
cd source
[[ "$(git rev-parse HEAD)" == "$1" ]]
python3 deploy/azure-expo/prepare.py
npm ci --no-audit --no-fund --prefer-offline
npm run build
test -s .next/standalone/server.js
test -s .next/standalone/.next/BUILD_ID
test -d .next/standalone/.next/static
test -d .next/standalone/public
mv .next/standalone ../package
