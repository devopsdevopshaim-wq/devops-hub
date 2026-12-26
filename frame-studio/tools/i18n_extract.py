import re, sys, json, os
from html.parser import HTMLParser
HE = re.compile(r'[\u0590-\u05FF]')
ATTRS = {'placeholder','title','aria-label','alt','data-tip','label','data-lbl'}
def norm(s): return re.sub(r'\s+', ' ', s).strip()
class P(HTMLParser):
    def __init__(s): super().__init__(convert_charrefs=True); s.out=[]; s.skip=0
    def handle_starttag(s, tag, attrs):
        if tag in ('script','style'): s.skip+=1
        for k,v in attrs:
            if k in ATTRS and v and HE.search(v): s.out.append(norm(v))
    def handle_endtag(s, tag):
        if tag in ('script','style') and s.skip: s.skip-=1
    def handle_data(s, d):
        if not s.skip and HE.search(d): s.out.append(norm(d))
def frag(text):
    p=P();
    try: p.feed(text); p.close()
    except Exception: return [norm(text)] if HE.search(text) else []
    return p.out
def strip_comments(src):
    """the source without comments, and with regex literals blanked (a quote inside /'/g must not open a string)"""
    out=[];i=0;n=len(src);q=None
    def prev():
        for c in reversed(out):
            if not c.isspace(): return c
        return ''
    while i<n:
        c=src[i]
        if q:
            out.append(c)
            if c=='\\': out.append(src[i+1:i+2]); i+=2; continue
            if c==q: q=None
            i+=1; continue
        if c in '\'"`': q=c; out.append(c); i+=1; continue
        if src.startswith('//',i):
            j=src.find('\n',i); i=n if j<0 else j; continue
        if src.startswith('/*',i):
            j=src.find('*/',i+2); i=n if j<0 else j+2; continue
        if c=='/' and (prev() in '(,=:[!&|?{};+-*%<>~^' or re.search(r'(?:return|typeof|case|in|of)\s*$', ''.join(out[-12:]))):
            j=i+1; cls=False
            while j<n and src[j]!='\n':
                if src[j]=='\\': j+=2; continue
                if src[j]=='[': cls=True
                elif src[j]==']': cls=False
                elif src[j]=='/' and not cls: break
                j+=1
            if j<n and src[j]=='/':
                out.append('/x/'); i=j+1; continue
        out.append(c); i+=1
    return ''.join(out)
LIT = re.compile(r"'((?:\\.|[^'\\\n])*)'|\"((?:\\.|[^\"\\\n])*)\"|`((?:\\.|[^`\\])*)`", re.S)
def js_strings(src):
    src=strip_comments(src); res=[]
    for m in LIT.finditer(src):
        s = m.group(1) if m.group(1) is not None else m.group(2) if m.group(2) is not None else m.group(3)
        if not HE.search(s): continue
        s = s.replace("\\'", "'").replace('\\"','"').replace('\\n','\n')
        parts = re.split(r'\$\{(?:[^{}]|\{[^{}]*\})*\}', s) if m.group(3) is not None else [s]
        for p in parts:
            res += frag(p)
    return res
def run(files):
    seen={}
    for f in files:
        src=open(f,encoding='utf-8').read()
        items = frag(re.sub(r'<script\b[^>]*>.*?</script>','',src,flags=re.S)) if f.endswith('.html') else js_strings(src)
        if f.endswith('.html'):
            for m in re.finditer(r'<script\b[^>]*>(.*?)</script>', src, re.S): items += js_strings(m.group(1))
        for t in items:
            if t and HE.search(t): seen.setdefault(t, f)
    return seen
if __name__=='__main__':
    files=sys.argv[2:]; seen=run(files)
    json.dump(seen, open(sys.argv[1],'w'), ensure_ascii=False, indent=0)
    from collections import Counter
    c=Counter(seen.values()); print(len(seen), 'unique;', sum(len(k) for k in seen), 'chars'); print(c.most_common(12))
