#!/usr/bin/env python3
"""🎬 סרטון לאירוע (frame-studio/clip/): copy the video maker from its own repository
(devopsdevopshaim-wq/project-2026-01-19, event-video/). Edit it there, never here, then run:
    python3 frame-studio/tools/sync-clip.py ../project-2026-01-19
It lives here as well because the installed program is cross-origin isolated: a page framed from outside devops-hub/ is
blocked there. The page is called studio.html because the program sends the isolation headers to pages of that name."""
import glob, os, re, shutil, sys
src = os.path.join(os.path.abspath(sys.argv[1]), 'event-video')
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
assert os.path.exists(os.path.join(src, 'js', 'host.js')), 'no event-video/js/host.js in ' + src
# v308 was made here first (living photos from the phone): a source without it would take the feature away
assert 'wanRemote' in open(os.path.join(src, 'js', 'host.js'), encoding='utf-8').read(), 'event-video/ lacks the phone part of v308: bring clip/js/host.js and the program?.remote parts of clip/js/main.js there first'
assert 'clipBusy' in open(os.path.join(src, 'js', 'main.js'), encoding='utf-8').read(), 'event-video/ lacks v311 (clipBusy in clip/js/main.js, the !innerWidth line in clip/js/export.js): bring them there first'
assert os.path.exists(os.path.join(src, 'js', 'people.js')), 'event-video/ lacks v312 (the commercial camera, people.js, the clip check, the 704 size in tools/animate_wan2gp.py): bring clip/ of v312 there first'
assert 'early' in open(os.path.join(src, 'js', 'main.js'), encoding='utf-8').read(), 'event-video/ lacks v313 (photos chosen before main.js came: early and opening in clip/js/main.js and the small script in clip/studio.html): bring them there first'
shutil.rmtree('clip', ignore_errors=True)
shutil.copytree(src, 'clip', ignore=shutil.ignore_patterns('README.md', 'index.html', 'face-paint-512-v2.onnx', '__pycache__', '*.blend*'))
shutil.copy(os.path.join(src, 'index.html'), 'clip/studio.html')
shutil.copy(os.path.join(src, '..', 'studio', 'js', 'ai.js'), 'clip/js/ai.js')
shutil.copy(os.path.join(src, '..', 'studio', 'hdri', 'apartment.exr'), 'clip/blender/apartment.exr')
def sub(path, pairs):
    s = open(path, encoding='utf-8').read()
    for a, b in pairs:
        assert a in s, (path, a)
        s = s.replace(a, b)
    open(path, 'w', encoding='utf-8').write(s)
sub('clip/js/main.js', [("'../../studio/js/ai.js'", "'./ai.js'"), ("'../studio/hdri/apartment.exr'", "'blender/apartment.exr'")])
sub('clip/js/live.js', [("'../../studio/js/ai.js'", "'./ai.js'")])
# the picture-to-painting model is already in the studio
sub('clip/js/ml-worker.js', [("'face-paint-512-v2.onnx'", "'../../models/face-paint-512-v2.onnx'")])
sub('clip/studio.html', [('<head>', '<head>\n<!-- copied by tools/sync-clip.py: edit it in project-2026-01-19/event-video -->\n<meta name="robots" content="noindex">')])
left = [p for p in glob.glob('clip/**/*.*', recursive=True) if re.search(r'\.(js|html|css)$', p) and re.search(r"['\"(]\.\./studio/|\.\./\.\./studio/", open(p, encoding='utf-8').read())]
print('files', sum(len(f) for _, _, f in os.walk('clip')), '· still pointing outside:', left or 'none')
