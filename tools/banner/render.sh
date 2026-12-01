#!/bin/sh
# usage: render.sh <frame index> <outdir>   (96 frames, 12 per second, 8 second loop)
i=$1; out=$2; t=$(python3 -c "print(round($i/12,4))")
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$out/profile$i" --window-size=1640,624 --screenshot="$out/f$(printf %03d $i).png" "file://$(cd "$(dirname "$0")" && pwd)/banner.html?w=1640&h=624&t=$t" >/dev/null 2>&1
rm -rf "$out/profile$i"
