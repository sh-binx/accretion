#!/bin/bash
# scripts/capture-stills.mjs --film 으로 찍은 프레임을 이어 소개 영상을 만든다. 30fps, 정상 속도, 음성 트랙 없음.
#   preview.sh <프레임 폴더> <저장할 mp4> <가로x세로> [첫 프레임에 넣을 커버 그림]
# 장면마다 쓰는 구간은 아래 표다(첫 프레임, 끝 프레임). 길이를 바꾸려면 이 숫자를 고친다. 채널 규격은 15~20초다.
set -eu; [ $# -ge 3 ] || { sed -n 2,4p "$0"; exit 2; }
src=$1; out=$2; w=${3%x*}; h=${3#*x}; cover=${4:-}; t=$(mktemp -d); n=0
while read -r scene a b; do for ((i=a; i<b; i++)); do ln "$src/$scene/$(printf %04d "$i").jpg" "$t/$(printf %04d "$n").jpg"; n=$((n+1)); done; done <<'T'
star 0 96
collapse 4 114
feast 8 108
hunt 6 78
quasar 0 111
T
size="scale=$w:$h:flags=lanczos:in_range=full:out_range=tv:out_color_matrix=bt709,setsar=1,format=yuv420p"
color=(-colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart)
if [ -n "$cover" ]; then ffmpeg -v error -y -loop 1 -framerate 30 -t 0.034 -i "$cover" -framerate 30 -i "$t/%04d.jpg" -filter_complex "[0]$size[a];[1]$size[b];[a][b]concat=n=2:v=1" -c:v libx264 -preset slow -crf 17 "${color[@]}" "$out"
else ffmpeg -v error -y -framerate 30 -i "$t/%04d.jpg" -vf "$size" -c:v libx264 -preset slow -crf 17 "${color[@]}" "$out"; fi
rm -f "$t"/*.jpg; rmdir "$t"; ffprobe -v error -show_entries stream=codec_name,width,height,nb_frames,duration -of csv=p=0 "$out"
