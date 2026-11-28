import json,re,glob,os,collections
from config import assets_dir
def load():
    ag=collections.defaultdict(dict)  # agent -> pos -> entry
    cov=collections.defaultdict(list)
    for f in glob.glob(assets_dir()+'01M8J*.txt'):
        t=open(f).read()
        m=re.search(r'Transcript of agent "([^"]*)" \(([^)]*)\), positions (\d+)[–-](\d+) of (\d+)',t)
        if not m: continue
        name,aid,a,b,n=m.group(1),m.group(2),int(m.group(3)),int(m.group(4)),int(m.group(5))
        lines=[l for l in t.split('\n') if l.startswith('{"role"')]

        for i,l in enumerate(lines):
            ag[name][a+i]=json.loads(l)
        cov[name].append((a,b,n))
    return ag,cov
if __name__=='__main__':
    ag,cov=load()
    for k,v in ag.items():
        ps=sorted(v); n=max(c[2] for c in cov[k])
        missing=[p for p in range(min(n,max(ps)+1)) if p not in v]
        print(k,len(v),'of',n,'missing',len(missing),missing[:10])
