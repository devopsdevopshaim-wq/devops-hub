#!/usr/bin/env python3
"""Speaks a film's narration with Microsoft's free Edge voices (no key, no daily quota), one native voice per language.

  python3 videos/promo-src/voice_edge.py optimus-guide-3 es pt fr de ar zh ru it tr

Reads videos/promo-src/<film>/script.json (scene text: say.<lang>, else <lang>) and writes
<film>/voice/<lang>-edge/<id>.m4a and <film>/voice/report-edge.json ({"langs": {lang: {"voice", "scenes": [{id, seconds}]}}}).
guide3.py uses these clips for a language that has no complete Gemini voice (voice/<lang>/, from frame-tts.yml).
Clips that exist are kept; delete one to speak it again. Needs `pip install edge-tts` and ffmpeg.
"""
import asyncio, json, os, ssl, subprocess, sys

import edge_tts
import edge_tts.communicate as C

if os.path.exists('/root/.ccr/ca-bundle.crt'):   # a TLS-inspecting proxy: trust its bundle as well
    C.SSL_CTX = ssl.create_default_context(cafile='/root/.ccr/ca-bundle.crt')

ROOT = os.path.dirname(os.path.abspath(__file__))
VOICE = {'he': 'he-IL-HilaNeural', 'en': 'en-US-AvaMultilingualNeural', 'es': 'es-ES-ElviraNeural', 'pt': 'pt-BR-FranciscaNeural',
         'fr': 'fr-FR-YvetteNeural', 'de': 'de-DE-TanjaNeural', 'ar': 'ar-SA-ZariyahNeural', 'zh': 'zh-CN-XiaoxiaoNeural',
         'ru': 'ru-RU-SvetlanaNeural', 'it': 'it-IT-IsabellaNeural', 'tr': 'tr-TR-EmelNeural'}
RATE = {'zh': '-8%', 'ar': '-6%'}


def secs(f):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f],
                                capture_output=True, text=True, check=True).stdout)


async def speak(text, voice, rate, mp3):
    for attempt in range(6):
        try:
            await edge_tts.Communicate(text, voice, rate=rate).save(mp3)
            return
        except Exception as e:   # the service drops a connection now and then
            if attempt == 5:
                raise
            print('  retry', type(e).__name__)
            await asyncio.sleep(5 * (attempt + 1))


async def main(film, langs):
    g = os.path.join(ROOT, film)
    script = json.load(open(os.path.join(g, 'script.json'), encoding='utf-8'))
    rep_f = os.path.join(g, 'voice', 'report-edge.json')
    for lang in langs:
        out = os.path.join(g, 'voice', lang + '-edge'); os.makedirs(out, exist_ok=True)
        scenes = []
        for s in script['scenes']:
            text = (s.get('say') or {}).get(lang) or s[lang]
            m4a = os.path.join(out, s['id'] + '.m4a')
            if not os.path.exists(m4a):
                mp3 = m4a[:-4] + '.mp3'
                await speak(text, VOICE[lang], RATE.get(lang, '-4%'), mp3)
                # the same loudness as the Gemini clips
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', mp3, '-af', 'loudnorm=I=-16:TP=-1.5', '-ar', '48000',
                                '-c:a', 'aac', '-b:a', '160k', m4a], check=True)
                os.remove(mp3)
            scenes.append({'id': s['id'], 'seconds': round(secs(m4a), 2)})
        rep = json.load(open(rep_f, encoding='utf-8')) if os.path.exists(rep_f) else {'langs': {}}   # another language may have run meanwhile
        rep['langs'][lang] = {'voice': VOICE[lang], 'scenes': scenes}
        json.dump(rep, open(rep_f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        print(lang, VOICE[lang], f'{sum(x["seconds"] for x in scenes):.0f}s', len(scenes), 'clips')


if __name__ == '__main__':
    asyncio.run(main(sys.argv[1], sys.argv[2:]))
