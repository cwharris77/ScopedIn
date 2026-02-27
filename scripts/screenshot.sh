#!/bin/bash
# Play Store screenshot capture script
# Usage: bash scripts/screenshot.sh (from repo root)

set -e

OUT_DIR="$(pwd)/store-screenshots"
SCREENS=("tasks" "calendar" "analytics" "projects" "add-task")

BOLD="\033[1m"
GREEN="\033[32m"
YELLOW="\033[33m"
CYAN="\033[36m"
RESET="\033[0m"

echo ""
echo -e "${BOLD}ScopedIn — Play Store Screenshot Capture${RESET}"
echo "──────────────────────────────────────────"
echo ""

mapfile -t DEVICES < <(adb devices | grep "emulator" | awk '{print $1}' | tr -d '\r')

if [ ${#DEVICES[@]} -eq 0 ]; then
  echo "No emulators detected. Boot your AVDs in Android Studio first."
  exit 1
fi

echo -e "${CYAN}Detected emulators:${RESET}"
for i in "${!DEVICES[@]}"; do
  echo "  [$i] ${DEVICES[$i]}"
done
echo ""

# Ask which device type this session is for
echo -e "${YELLOW}Which device type are you capturing?${RESET}"
echo "  [1] phone"
echo "  [2] tablet-7"
echo "  [3] tablet-10"
echo -n "Enter choice [1]: "
read type_choice
type_choice="${type_choice:-1}"

case $type_choice in
  1) DEVICE_TYPE="phone" ;;
  2) DEVICE_TYPE="tablet-7" ;;
  3) DEVICE_TYPE="tablet-10" ;;
  *) echo "Invalid choice."; exit 1 ;;
esac

# If multiple emulators, ask which one to use
if [ ${#DEVICES[@]} -gt 1 ]; then
  echo ""
  echo -n "Enter emulator index to use [0]: "
  read dev_idx
  dev_idx="${dev_idx:-0}"
  DEVICE="${DEVICES[$dev_idx]}"
else
  DEVICE="${DEVICES[0]}"
fi

mkdir -p "$OUT_DIR/$DEVICE_TYPE"

echo ""
echo -e "${GREEN}Device:${RESET} $DEVICE"
echo -e "${GREEN}Type:${RESET}   $DEVICE_TYPE"
echo -e "${GREEN}Output:${RESET} $OUT_DIR/$DEVICE_TYPE/"
echo ""

capture() {
  local device=$1
  local dest=$2
  adb -s "$device" shell screencap -p /sdcard/_shot.png
  adb -s "$device" pull /sdcard/_shot.png "$dest" > /dev/null 2>&1
  adb -s "$device" shell rm /sdcard/_shot.png
  echo -e "  ${GREEN}✓${RESET} $dest"
}

for screen in "${SCREENS[@]}"; do
  echo ""
  echo -e "${BOLD}Screen: $screen${RESET}"
  echo -e "${YELLOW}Navigate to the ${BOLD}$screen${RESET}${YELLOW} screen, then press Enter...${RESET}"
  read -r

  capture "$DEVICE" "$OUT_DIR/$DEVICE_TYPE/$screen.png"
done

echo ""
echo "──────────────────────────────────────────"
echo -e "${BOLD}Done!${RESET} Screenshots saved to: $OUT_DIR/$DEVICE_TYPE/"
echo ""
echo "Files captured:"
find "$OUT_DIR/$DEVICE_TYPE" -name "*.png" | sort | sed 's|^|  |'
echo ""
