#!/usr/bin/env bash
set -u

basecdn="https://cdn.jsdelivr.net/gh/freedoom/freedoom@v0.13.0"
baseraw="https://raw.githubusercontent.com/freedoom/freedoom/v0.13.0"

mkdir -p assets/walls assets/flats

fetchone() {
  local dest="$1"
  shift
  for rel in "$@"; do
    for base in "$basecdn" "$baseraw"; do
      if curl -fsSL "$base/$rel" -o "$dest"; then
        echo "[OK] $dest"
        return 0
      fi
    done
  done
  echo "[FAIL] $dest"
  return 1
}

fetchone "assets/walls/wallmetal.png" "patches/wall47_1.png" "patches/ag128_1.png" "flats/floor4_8.png"
fetchone "assets/walls/walltech.png" "patches/wall42_3.png" "patches/ag128_2.png" "flats/flat20.png"
fetchone "assets/walls/wallhell.png" "patches/w111_3.png" "patches/arock2.png" "flats/rrock03.png"
fetchone "assets/walls/walldoor.png" "patches/door2_4.png" "patches/door2_1.png" "patches/door9_2.png"
fetchone "assets/walls/wallexit.png" "patches/sw1s0.png" "patches/door9_1.png" "flats/gate1.png"
fetchone "assets/walls/wallcracked.png" "patches/wall52_1.png" "patches/arock1.png" "flats/rrock01.png"

fetchone "assets/flats/floorhangar.png" "flats/floor4_8.png" "flats/floor0_1.png"
fetchone "assets/flats/ceilhangar.png" "flats/ceil3_5.png" "flats/ceil5_1.png"
fetchone "assets/flats/floortoxic.png" "flats/flat14.png" "flats/nukage1.png"
fetchone "assets/flats/ceiltoxic.png" "flats/ceil5_1.png" "flats/flat20.png"
fetchone "assets/flats/floorhell.png" "flats/rrock01.png" "flats/lava1.png"
fetchone "assets/flats/ceilhell.png" "flats/rrock03.png" "flats/dem1_5.png"
fetchone "assets/FREEDOOM_LICENSE.txt" "COPYING.txt" "COPYING"
