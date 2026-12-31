"""Animates the photos of a Prime Clip kit with WanGP (Wan2GP), through its Python API.
Usage: python animate.py WAN2GP_FOLDER [--model MODEL_TYPE]
Finished clips go to clips/. A clip that exists is skipped, so delete one to make it again.
This program uses WanGP: https://github.com/deepbeepmeep/Wan2GP"""
import json, os, random, shutil, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
# Light image-to-video models, best choice first. The first one this WanGP version knows is used.
MODELS = ['ti2v_2_2_fastwan', 'minimax_h3_fl2va_pruned_pi_dwd_4step', 'minimax_h3_fl2va_pruned', 'ti2v_2_2']

def same_colours(src, dst):
    """The fast Wan model drifts to stronger colours. Pull every frame back to the colours of the first one, which is the photo."""
    import cv2, imageio, numpy as np
    rd = cv2.VideoCapture(str(src)); fps = rd.get(cv2.CAP_PROP_FPS) or 24; stats = []
    def frames():
        rd.set(cv2.CAP_PROP_POS_FRAMES, 0)
        while True:
            ok, f = rd.read()
            if not ok: return
            yield cv2.cvtColor(f.astype(np.float32) / 255, cv2.COLOR_BGR2LAB)
    for lab in frames(): stats.append((lab[::4, ::4].mean((0, 1)), lab[::4, ::4].std((0, 1))))
    if not stats: raise ValueError('empty video')
    m, d = np.array([a for a, _ in stats]), np.array([b for _, b in stats]) + 1e-3; i = np.arange(len(m))
    w = np.exp(-.5 * ((i[:, None] - i[None]) / 4.) ** 2); w /= w.sum(1, keepdims=True); ms, ds = w @ m, w @ d      # smooth over time: no flicker
    out = imageio.get_writer(str(dst), fps=fps, codec='libx264', quality=9, macro_block_size=8)
    try:
        for n, lab in enumerate(frames()):
            k = .85 * min(1, n / 5); fixed = (lab - ms[n]) * np.clip(d[0] / ds[n], .55, 1.15) + m[0]
            rgb = cv2.cvtColor((lab * (1 - k) + fixed * k).astype(np.float32), cv2.COLOR_LAB2RGB); out.append_data((np.clip(rgb, 0, 1) * 255).round().astype(np.uint8))
    finally: out.close(); rd.release()

def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    root = Path(sys.argv[1]).resolve()
    if not (root / 'shared' / 'api.py').exists(): sys.exit('This Wan2GP version has no API (shared/api.py). Update Wan2GP and run again.')
    kit = json.loads((HERE / 'jobs.json').read_text(encoding='utf-8')); clips = HERE / 'clips'; clips.mkdir(exist_ok=True)
    todo = [j for j in kit['jobs'] if not (clips / (j['name'] + '.mp4')).exists()]
    if not todo: print('All clips are ready in', clips); return
    try:
        import torch
        if not torch.cuda.is_available(): sys.exit('Python does not see the NVIDIA card. Update the NVIDIA driver (580 or newer), restart the computer and run again.')
        print('Graphics card:', torch.cuda.get_device_name(0))
    except ImportError: sys.exit('PyTorch is missing from this Wan2GP environment. Open Wan2GP once to check that it works.')
    os.chdir(root); sys.path.insert(0, str(root))
    from shared.api import init
    s = init(root=root, output_dir=HERE / 'work', cli_args=['--attention', 'sdpa', '--profile', '4'])     # profile 4: lowest video memory
    known = {d.get('model_type') for d in s.list_model_defs()}
    want = [sys.argv[sys.argv.index('--model') + 1]] if '--model' in sys.argv else MODELS
    model = next((m for m in want if m in known or s.get_model_def(m)), None)
    if not model: sys.exit('None of these models is in this Wan2GP version: ' + ', '.join(want))
    print('Model:', model); bad = []
    for n, j in enumerate(todo, 1):
        print(f'\n=== {n}/{len(todo)}  {j["name"]}'); t = time.time(); c = s.get_default_settings(model)
        c.update(model_type=model, prompt=j['prompt'], image_start=str(HERE / 'photos' / (j['name'] + '.jpg')), image_prompt_type='S',
                 resolution=kit['size'], video_length=f'{kit["seconds"]}s', seed=random.randrange(1, 2 ** 31))
        r = s.submit_task(c).result(); files = [f for f in r.generated_files if str(f).lower().endswith('.mp4')]
        if r.success and files:
            out = clips / (j['name'] + '.mp4'); part = HERE / 'work' / 'colours.mp4'
            try:
                if not model.startswith('ti2v'): raise LookupError
                same_colours(files[-1], part); shutil.move(part, out)
            except LookupError: shutil.copy(files[-1], out)
            except Exception as e: print('Colours were left as they are:', e); shutil.copy(files[-1], out)
            print(f'Ready after {(time.time() - t) / 60:.1f} minutes')
        else: bad.append(j['name']); print('FAILED:', '; '.join(map(str, r.errors)) or 'no video file')
    print('\nClips are in', clips)
    if bad: sys.exit('Not made: ' + ', '.join(bad))

if __name__ == '__main__': main()
