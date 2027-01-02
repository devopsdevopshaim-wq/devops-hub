#!/usr/bin/env python3
"""Languages for Optimus: checks frame-studio/i18n/<lang>.json and writes i18n/dist/<lang>.js (what the pages load).
Also the studio bundle: i18n/studio/<lang>.json -> i18n/dist/studio-<lang>.js (the studio translates by the Hebrew
wording, see js/i18n.js "auto mode"), with a coverage count of the studio's Hebrew texts that have no key yet
(the list goes to i18n/studio/todo.txt).

  python3 frame-studio/tools/i18n-build.py          check, then build
  python3 frame-studio/tools/i18n-build.py --check  check only (exit 1 on a problem; dist must be current)

Checks:
  - every language has exactly the keys of he.json (the source), plus optional "<key>_one" singular forms. A key missing in a language is reported as a warning;
    the page then shows English (see js/i18n.js). A key that is not in he.json is an error.
  - the {placeholders} of each text are the same as in Hebrew, and HTML tags are balanced the same way.
  - the files in TRANSLATED have no Hebrew left in their code (comments are ignored), so nothing shown is hard-coded.
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import i18n_extract

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'i18n')
DIST = os.path.join(SRC, 'dist')
LANGS = ['he', 'en', 'es', 'pt', 'fr', 'de', 'ar', 'zh', 'ru', 'it', 'tr']
# the files whose texts all come from the language files (stage 1: the guests' app, live.html)
TRANSLATED = ['js/live-common.js', 'js/live-app.js', 'js/install-help.js', 'js/live-guest.js']
HEB = re.compile(r'[\u0590-\u05FF]')
PH = re.compile(r'\{(\w+)\}')
TAG = re.compile(r'<(/?)([a-z][a-z0-9]*)\b', re.I)


def load(lang, bundle=''):
    p = os.path.join(SRC, bundle, lang + '.json')
    if bundle and not os.path.exists(p):
        return {}
    with open(p, encoding='utf8') as f:
        return json.load(f)


def studio_files():
    """studio.html and the scripts it loads (not the guest app's)"""
    with open(os.path.join(ROOT, 'studio.html'), encoding='utf8') as f:
        page = f.read()
    js = [m for m in re.findall(r'src="(js/[^"?]+)', page) if m not in TRANSLATED and m != 'js/i18n.js']
    return ['studio.html'] + [m for m in js if os.path.exists(os.path.join(ROOT, m))]


# the auto-mode bundles (js/i18n.js): <html data-i18n-auto="<name>"> loads i18n/dist/<name>-<lang>.js. Each lists its pages.
SCREEN_FILES = ['tv.html', 'wall.html', 'js/tv-pair.js', 'js/wall.js', 'js/mosaic.js', 'js/host-wall.js']


def screen_files():
    """the hall's screens: the TV pairing page and the event / hosts' screen (tv-remote.js only sends data)"""
    return list(SCREEN_FILES)


def page_files(page):
    """a page and the scripts it loads (the site, the download page)"""
    def listing():
        with open(os.path.join(ROOT, page), encoding='utf8') as f:
            src = f.read()
        js = [m for m in re.findall(r'src="(js/[^"?]+)', src) if m != 'js/i18n.js']
        return [page] + [m for m in js if os.path.exists(os.path.join(ROOT, m))]
    return listing


# site: the business's website (index.html), download: the download page of Optimus (download.html), each small and its own
BUNDLES = {'studio': studio_files, 'screen': screen_files, 'site': page_files('index.html'), 'download': page_files('download.html')}


def tags(s):
    out = {}
    for close, name in TAG.findall(s):
        if name.lower() == 'br':
            continue
        out[name.lower()] = out.get(name.lower(), 0) + (-1 if close else 1)
    return {k: v for k, v in out.items() if v}


def strip_comments(js):
    js = re.sub(r'/\*.*?\*/', '', js, flags=re.S)
    return re.sub(r'(^|[^:\'"\\])//[^\n]*', r'\1', js)


def main():
    check_only = '--check' in sys.argv
    errors, warnings = [], []
    out, files = {}, {}
    he, data = check('', errors, warnings)
    for lang in LANGS:
        files[lang + '.js'] = render(lang, data[lang], 'i18n/%s.json' % lang, '')
    she = {}
    for name, listing in BUNDLES.items():
        bhe, bdata = check(name, errors, warnings)
        she.update(bhe)
        for lang in LANGS:
            files['%s-%s.js' % (name, lang)] = render(lang, bdata[lang], 'i18n/%s/%s.json' % (name, lang), name + '-' + lang)
        # coverage: the bundle's Hebrew texts with no key yet
        have = set(re.sub(r'\s+', ' ', v).strip() for v in bhe.values()) | set(re.sub(r'\s+', ' ', v).strip() for v in he.values())
        cwd = os.getcwd(); os.chdir(ROOT)
        try:
            found = i18n_extract.run(listing())
        finally:
            os.chdir(cwd)
        todo = sorted(t for t in found if t not in have)
        if not check_only:
            with open(os.path.join(SRC, name, 'todo.txt'), 'w', encoding='utf8') as f:
                f.write(''.join('%s\t%s\n' % (found[t], t) for t in sorted(todo, key=lambda t: (found[t], t))))
        print('%s: %d keys, %d of %d Hebrew texts covered (%d%%), %d still Hebrew (i18n/%s/todo.txt)' % (
            name, len(bhe), len(found) - len(todo), len(found), round(100 * (len(found) - len(todo)) / max(1, len(found))), len(todo), name))
        for lang in LANGS[1:]:
            miss = [k for k in bhe if k not in bdata[lang]]
            if miss:
                print('%s: %s is missing %d keys (English is shown)' % (name, lang, len(miss)))
    return finish(check_only, errors, warnings, files, he, she)


def render(lang, d, srcname, marker):
    body = json.dumps(d, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    if not marker:
        return '/* generated by tools/i18n-build.py from %s; do not edit */\n(window.FS_I18N = window.FS_I18N || {})[%s] = %s;\n' % (srcname, json.dumps(lang), body)
    return ('/* generated by tools/i18n-build.py from %s; do not edit */\n(function (D) { var d = D[%s] = D[%s] || {}, s = %s, k;'
            ' for (k in s) d[k] = s[k]; (D.__b = D.__b || {})[%s] = 1; if (window.FS && FS.i18n && FS.i18n._more) FS.i18n._more(); })(window.FS_I18N = window.FS_I18N || {});\n'
            % (srcname, json.dumps(lang), json.dumps(lang), body, json.dumps(marker)))


def check(bundle, errors, warnings):
    he = load('he', bundle)
    data = {'he': he}
    pre = (bundle + '/') if bundle else ''
    for lang in LANGS[1:]:
        d = load(lang, bundle)
        data[lang] = d
        for key in he:
            if key not in d:
                if not bundle:
                    warnings.append('%s: missing %s (English is shown)' % (lang, key))
                continue
            if sorted(set(PH.findall(he[key]))) != sorted(set(PH.findall(d[key]))):
                errors.append('%s%s:%s placeholders %s, Hebrew has %s' % (pre, lang, key, sorted(set(PH.findall(d[key]))), sorted(set(PH.findall(he[key])))))
            if tags(d[key]) != tags(he[key]):
                errors.append('%s%s:%s HTML tags differ from Hebrew' % (pre, lang, key))
            if not str(d[key]).strip():
                errors.append('%s%s:%s is empty' % (pre, lang, key))
            if lang != 'he' and HEB.search(d[key]):
                errors.append('%s%s:%s still has Hebrew' % (pre, lang, key))
        for key in d:
            if key.endswith('_one') and key[:-4] in he:   # a singular form (js/i18n.js plural); same placeholders, count may go
                if not set(PH.findall(d[key])) <= set(PH.findall(he[key[:-4]])):
                    errors.append('%s:%s placeholders not in %s' % (lang, key, key[:-4]))
                continue
            if key not in he:
                errors.append('%s%s: %s is not in he.json' % (pre, lang, key))
    if bundle:
        return he, data
    for rel in TRANSLATED:
        with open(os.path.join(ROOT, rel), encoding='utf8') as f:
            code = strip_comments(f.read())
        for n, line in enumerate(code.split('\n'), 1):
            if HEB.search(line):
                errors.append('%s: Hebrew in the code (line ~%d): %s' % (rel, n, line.strip()[:90]))
    return he, data


def finish(check_only, errors, warnings, files, he, she):
    stale = []
    for name, body in files.items():
        p = os.path.join(DIST, name)
        try:
            with open(p, encoding='utf8') as f:
                if f.read() != body:
                    stale.append(name)
        except FileNotFoundError:
            stale.append(name)
    # the site and the desktop app serve dist/ straight from git: a .gitignore rule over it ships pages with raw keys (v264)
    try:
        import subprocess
        if subprocess.run(['git', 'check-ignore', '-q', os.path.join(DIST, 'en.js')], cwd=ROOT).returncode == 0:
            errors.append('i18n/dist is ignored by git: add "!frame-studio/i18n/dist/" to .gitignore')
    except OSError:
        pass

    for w in warnings:
        print('warning:', w)
    for e in errors:
        print('error:', e)
    if check_only:
        if stale:
            print('error: i18n/dist is not current for %s (run tools/i18n-build.py)' % ', '.join(stale))
        ok = not errors and not stale
    else:
        if not errors:
            os.makedirs(DIST, exist_ok=True)
            for name, body in files.items():
                with open(os.path.join(DIST, name), 'w', encoding='utf8') as f:
                    f.write(body)
        ok = not errors
    print('%s: %d keys + %d bundle keys, %d languages, %d warnings, %d errors' % ('ok' if ok else 'FAILED', len(he), len(she), len(LANGS), len(warnings), len(errors)))
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
