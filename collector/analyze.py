import json,re,glob,collections
from load import assets_dir
def entries():
    seen=set(); out=collections.defaultdict(list)
    for f in sorted(glob.glob(assets_dir()+'01M8J*.txt')):
        t=open(f).read()
        m=re.search(r'Transcript of agent "([^"]*)"',t)
        if not m: continue
        for l in t.split('\n'):
            if l.startswith('{"role"'):
                if l in seen: continue
                seen.add(l)
                out[m.group(1)].append(json.loads(l))
    return out
def text_of(e):
    m=e['message']
    if isinstance(m,str): return m
    if isinstance(m,dict):
        c=m.get('content')
        if isinstance(c,str): return c
        return ' '.join(x.get('text','') for x in c if isinstance(x,dict) and x.get('type')=='text')
    return ''
TS=re.compile(r'<timestamp>\w+, (\w+) (\d+), (\d+), (\d+):(\d+) (AM|PM) \(UTC([+-]\d+)\)</timestamp>')
if __name__=='__main__':
    E=entries()
    for k,v in E.items():
        c=collections.Counter(e['role'] for e in v)
        us=[e for e in v if e['role']=='user']
        nots=sum(1 for e in us if TS.search(text_of(e)))
        print(k,dict(c),'user w/ ts',nots,'of',len(us))
