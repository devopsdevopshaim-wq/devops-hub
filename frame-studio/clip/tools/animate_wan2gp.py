"""Animates the photos of a Prime Clip kit with WanGP (Wan2GP), through its Python API.
Usage: python animate.py WAN2GP_FOLDER [--model MODEL_TYPE]
Finished clips go to clips/. A clip that exists is skipped, so delete one to make it again.
This program uses WanGP: https://github.com/deepbeepmeep/Wan2GP"""
import json, os, random, re, shutil, subprocess, sys, time, traceback
from pathlib import Path

HERE = Path(__file__).resolve().parent
# Light image-to-video models, best choice first. The first one this WanGP version knows is used.
MODELS = ['ti2v_2_2_fastwan', 'minimax_h3_fl2va_pruned_pi_dwd_4step', 'minimax_h3_fl2va_pruned', 'ti2v_2_2']

def same_colours(src, dst):
    """The fast Wan model drifts to stronger colours. Pull every frame back to the colours of the first one, which is the photo.
    Only the two thirds of the picture that changed least are measured, so an animal that joins does not tint the people."""
    import cv2, imageio, numpy as np
    rd = cv2.VideoCapture(str(src)); fps = rd.get(cv2.CAP_PROP_FPS) or 24; stats = []
    def frames():
        rd.set(cv2.CAP_PROP_POS_FRAMES, 0)
        while True:
            ok, f = rd.read()
            if not ok: return
            yield cv2.cvtColor(f.astype(np.float32) / 255, cv2.COLOR_BGR2LAB)
    first = None
    for lab in frames():
        q = cv2.GaussianBlur(lab, (0, 0), 6)[::4, ::4]; first = q if first is None else first; d = np.linalg.norm(q - first, axis=2); keep = d <= np.percentile(d, 65)
        stats.append((q[keep].mean(0), q[keep].std(0), first[keep].mean(0), first[keep].std(0)))
    if not stats: raise ValueError('empty video')
    m, d, m0, d0 = (np.array([x[c] for x in stats]) for c in range(4)); d, d0 = d + 1, d0 + 1; i = np.arange(len(m))
    w = np.exp(-.5 * ((i[:, None] - i[None]) / 4.) ** 2); w /= w.sum(1, keepdims=True); ms, ds, m0, d0 = w @ m, w @ d, w @ m0, w @ d0      # smooth over time: no flicker
    out = imageio.get_writer(str(dst), fps=fps, codec='libx264', quality=None, macro_block_size=8, output_params=['-crf', '15', '-preset', 'slow', '-maxrate', '8M', '-bufsize', '8M', '-pix_fmt', 'yuv420p'])      # at most about 5 MB: it must also fit through the server to a phone
    try:
        for n, lab in enumerate(frames()):
            k = .85 * min(1, n / 5); fixed = (lab - ms[n]) * np.clip(d0[n] / ds[n], .55, 1.15) + m0[n]
            rgb = cv2.cvtColor((lab * (1 - k) + fixed * k).astype(np.float32), cv2.COLOR_LAB2RGB); out.append_data((np.clip(rgb, 0, 1) * 255).round().astype(np.uint8))
    finally: out.close(); rd.release()

# The model learned at 704 points on the short side. Smaller than that an eye or a finger is two or three cells, and comes out wrong.
SHARP = {'480x832': '704x1216', '832x480': '1216x704'}
MEMORY = r'out of memory|OutOfMemory|paging file|MemoryError|Unable to allocate'

class Both:
    """Everything on the screen also goes to a file, so there is something to read after a failure."""
    def __init__(self, a, b): self.a, self.b = a, b
    def write(self, t):
        try: self.a.write(t)
        except UnicodeError: self.a.write(t.encode('ascii', 'replace').decode())
        if not self.b.closed: self.b.write(t)      # libraries still write here when Python closes, after the report is done
        return len(t)
    def flush(self):
        self.a.flush()
        if not self.b.closed: self.b.flush()
    def __getattr__(self, k): return getattr(self.a, k)

# what the log says -> what happened and what to do, in Hebrew. The first match is shown.
REASONS = [
    (r'NVIDIA driver on your system is too old|does not see the NVIDIA|no CUDA|CUDA is not available|not compiled with CUDA', 'כרטיס המסך לא זמין לתוכנה. ברוב המקרים מנהל ההתקן של NVIDIA ישן: צריך גרסה 580 ומעלה.\nמה עושים: מורידים את הגרסה החדשה מ־nvidia.com/drivers, מתקינים, מפעילים את המחשב מחדש ומריצים שוב את START.bat.'),
    (r'out of memory|OutOfMemory|paging file|WinError 1455|MemoryError|Unable to allocate', 'נגמר הזיכרון.\nמה עושים: סוגרים דפדפן, משחקים ואת Wan2GP עצמו, ומריצים שוב. קובץ ההחלפה של Windows צריך להיות "מנוהל על ידי המערכת".'),
    (r'No space left|not enough (free )?(disk )?space|Errno 28', 'אין מספיק מקום בדיסק להורדת המודל.\nמה עושים: מפנים מקום ומריצים שוב. ההורדה ממשיכה.'),
    (r'no API \(shared|None of these models|has no attribute|unexpected keyword', 'גרסת Wan2GP במחשב לא מתאימה לחבילה.\nמה עושים: מעדכנים את Wan2GP עם update.bat שבתיקייה scripts שלו, ומריצים שוב.'),
    (r'ModuleNotFoundError|ImportError|PyTorch is missing|DLL load failed', 'ההתקנה של Wan2GP לא שלמה.\nמה עושים: פותחים את Wan2GP לבד ובודקים שהוא עולה. אם לא, מריצים את install.bat או update.bat שלו.'),
    (r'ConnectionError|Max retries|getaddrinfo|ReadTimeout|ConnectTimeout|LocalEntryNotFound', 'ההורדה של המודל נקטעה.\nמה עושים: בודקים את החיבור לאינטרנט ומריצים שוב. ההורדה ממשיכה מאיפה שנעצרה.'),
]

def about():
    """The facts that explain most failures."""
    try: print('Card, driver, memory:', subprocess.run(['nvidia-smi', '--query-gpu=name,driver_version,memory.total', '--format=csv,noheader'], capture_output=True, text=True, timeout=20).stdout.strip() or 'nvidia-smi gave no answer')
    except Exception as e: print('nvidia-smi did not run:', e)
    try: print('Free disk space:', shutil.disk_usage(sys.argv[1] if len(sys.argv) > 1 else HERE).free // 2 ** 30, 'GB')
    except OSError: pass
    print('Python:', sys.version.split()[0])

def run():
    log, out, err = HERE / 'report.log', sys.stdout, sys.stderr; bad = None
    with open(log, 'w', encoding='utf-8', buffering=1) as f:
        sys.stdout, sys.stderr = Both(out, f), Both(err, f)
        try: about(); main()
        except SystemExit as e:
            if e.code: bad = str(e.code); print(bad)
        except KeyboardInterrupt: bad = 'Stopped'; print(bad)
        except BaseException: bad = 'error'; traceback.print_exc()
        finally: sys.stdout, sys.stderr = out, err
    text = log.read_text(encoding='utf-8', errors='replace'); log.unlink()
    if not bad: (HERE / 'report.txt').unlink(missing_ok=True); return
    why = 'עצרתם את הריצה. הפעלה חוזרת תמשיך מהקטע הבא.' if bad == 'Stopped' else next((h for r, h in REASONS if re.search(r, text, re.I)), 'קרתה שגיאה שהחבילה לא מכירה. הפרטים למטה: שלחו את הקובץ הזה למי שעוזר לכם.')
    (HERE / 'report.txt').write_text('\ufeff' + why + '\n\n' + '-' * 60 + '\n' + text[-20000:], encoding='utf-8'); print('\nIt did not finish. The reason is in report.txt'); sys.exit(1)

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
    print('Model:', model); bad = []; spent = []; size = kit['size'] if kit.get('fast') else SHARP.get(kit['size'], kit['size'])
    for n, j in enumerate(todo, 1):
        print(f'\n=== {n}/{len(todo)}  {j["name"]}'); t = time.time(); c = s.get_default_settings(model)
        c.update(model_type=model, prompt=j['prompt'], image_start=str(HERE / 'photos' / (j['name'] + '.jpg')), image_prompt_type='S',
                 resolution=size, video_length=f'{kit["seconds"]}s', seed=random.randrange(1, 2 ** 31))
        def make():
            try: r = s.submit_task(c).result(); return r.success, [f for f in r.generated_files if str(f).lower().endswith('.mp4')], '; '.join(map(str, r.errors))
            except Exception as e: traceback.print_exc(); return False, [], f'{type(e).__name__}: {e}'
        ok, files, errors = make()
        if not (ok and files) and size != kit['size'] and re.search(MEMORY, errors, re.I):      # the card is too small for the sharp size: this one and the rest in the small one
            print('Not enough memory for', size, '- going on with', kit['size']); size = c['resolution'] = kit['size']
            try: torch.cuda.empty_cache()
            except Exception: pass
            ok, files, errors = make()
        if ok and files:
            out = clips / (j['name'] + '.mp4'); part = HERE / 'work' / 'colours.mp4'
            try:
                if not model.startswith('ti2v'): raise LookupError
                same_colours(files[-1], part); shutil.move(part, out)
            except LookupError: shutil.copy(files[-1], out)
            except Exception as e: print('Colours were left as they are:', e); shutil.copy(files[-1], out)
            spent.append(time.time() - t); left = (len(todo) - n) * sum(spent) / len(spent)
            print(f'Ready after {spent[-1] / 60:.1f} minutes.' + (f' {len(todo) - n} left, about {left / 60:.0f} minutes, until {time.strftime("%H:%M", time.localtime(time.time() + left))}' if n < len(todo) else ''))
        else: bad.append(j['name']); print('FAILED:', errors or 'no video file')
    if spent: print(f'\nAll done in {sum(spent) / 60:.0f} minutes, {sum(spent) / len(spent) / 60:.1f} for one clip on average')
    print('\nClips are in', clips)
    if bad: sys.exit('Not made: ' + ', '.join(bad))

if __name__ == '__main__': run()
