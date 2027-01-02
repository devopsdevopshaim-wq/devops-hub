#!/bin/bash
# Packs rendered plates for the website: picture and mask in one video. Usage: encode_plates.sh DIR
# DIR holds one folder per plate (wedding_9x16, ...) as written by event_scenes.py --mode plate.
O=$(cd "$(dirname "$0")/../assets/plates" && pwd); cd "${1:?folder}"
for d in */; do d=${d%/}; [ -s $O/$d.webm ] && continue; [ $(ls $d/m_*.png 2>/dev/null | wc -l) = 100 ] && [ $(ls $d/b_*.png | wc -l) = 100 ] || continue; 
 case $d in *9x16) st=hstack;; *) st=vstack;; esac
 X=$(python3 -c "from PIL import Image;print(max(Image.open('$d/m_%04d.png'%i).convert('L').getextrema()[1] for i in (20,50,80)))"); echo $d max $X
 F="[0]format=gbrp[a];[1]format=gray,lut=y=clip(val*255/$X\,0\,255),format=gbrp[b];[a][b]$st,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"; C="-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv"
 ffmpeg -v error -y -framerate 25 -i $d/b_%04d.png -framerate 25 -i $d/m_%04d.png -filter_complex "$F" $C -c:v libx264 -preset slow -crf 20 -g 25 -bf 2 -movflags +faststart $O/$d.mp4
 ffmpeg -v error -y -framerate 25 -i $d/b_%04d.png -framerate 25 -i $d/m_%04d.png -filter_complex "$F" $C -c:v libvpx-vp9 -crf 31 -b:v 0 -g 25 -row-mt 1 -cpu-used 3 $O/$d.webm
 cp $d/meta.json $O/$d.json; ls -s $O/$d.*
done
