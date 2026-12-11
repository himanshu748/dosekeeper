#!/bin/bash
# Builds docs/media/dosekeeper-qnx-demo.mp4 (about 2:00, silent, captioned) from the
# live QNX 8.0 screen recording in evidence/2026-12-08/. Needs ffmpeg, bc, Python 3 with Pillow,
# and the Inter + DejaVu fonts. Every number on screen comes from evidence/2026-12-08/capture/*.json.
# Usage (from anywhere): scripts/demo-video/build.sh
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
SRC=$ROOT/evidence/2026-12-08/screen-recording.mp4
WORK=$(mktemp -d); O=$WORK/cards; S=$WORK/seg; mkdir -p "$O" "$S"
trap 'rm -rf "$WORK"' EXIT
python3 -I "$ROOT/scripts/demo-video/make_cards.py" "$O" >/dev/null
ENC=(-c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -r 30 -an)
card(){ ffmpeg -v error -y -loop 1 -t "$2" -i "$O/$1" -vf "fade=in:0:12,fade=out:st=$(echo "$2-0.4"|bc):d=0.4" "${ENC[@]}" "$S/$3.mp4"; }
# rec START END SLOWDOWN FREEZE_SECONDS CAPTION NAME (START/END are seconds into the raw recording)
rec(){ ffmpeg -v error -y -ss "$1" -to "$2" -i "$SRC" -i "$O/$5.png" -filter_complex "[0:v]setpts=$3*(PTS-STARTPTS),fps=30,tpad=stop_mode=clone:stop_duration=$4[v];[v][1:v]overlay=0:0" "${ENC[@]}" "$S/$6.mp4"; }
card 01-title.png 6 s01
card 02-arch.png 12 s02
rec 0 13 1 0 c-boot s03
rec 13 17 1 3 c-status s04
rec 17 19 2 1 c-start s05
rec 19 21 2 2 c-kill s06
rec 21 23 2 2 c-hang s07
rec 23 27 1.5 1 c-rogue s08
rec 27 44 1 0 c-budget s09
rec 44 50 1 4 c-done s10
card 11-results.png 14 s11
card 12-codelab.png 8 s12
card 13-end.png 7 s13
for f in "$S"/s*.mp4; do echo "file '$f'"; done > "$S/list.txt"
mkdir -p "$ROOT/docs/media"
ffmpeg -v error -y -f concat -safe 0 -i "$S/list.txt" -f lavfi -t 300 -i anullsrc=r=48000:cl=stereo -shortest \
  -c:v copy -c:a aac -b:a 64k -movflags +faststart "$ROOT/docs/media/dosekeeper-qnx-demo.mp4"
ffprobe -v error -show_entries format=duration -of csv=p=0 "$ROOT/docs/media/dosekeeper-qnx-demo.mp4"
