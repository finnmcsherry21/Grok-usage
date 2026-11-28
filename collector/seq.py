import glob,re,json,collections
from load import assets_dir
def sequences():
    pages=collections.defaultdict(list)
    for f in glob.glob(assets_dir()+'01M8J*.txt'):
        t=open(f).read()
        m=re.search(r'Transcript of agent "([^"]*)" \([^)]*\), positions (\d+)[–-](\d+) of (\d+)',t)
        if not m: continue
        ls=[l for l in t.split('\n') if l.startswith('{"role"')]
        pages[m.group(1)].append((int(m.group(2)),int(m.group(3)),ls))
    out={}
    for k,ps in pages.items():
        ps.sort(key=lambda x:(x[0],x[1]),reverse=True)  # newest first
        # drop exact duplicate page ranges
        seq=[]  # newest->oldest list of pages' line lists (after trimming)
        newer=None
        merged=[]
        for a,b,ls in ps:
            ls=list(ls)
            if newer is not None:
                kmax=min(len(ls),len(newer))
                cut=0
                for kk in range(kmax,0,-1):
                    if ls[-kk:]==newer[:kk]:
                        cut=kk;break
                if cut: ls=ls[:-cut]
            merged.append(ls)
            newer=ps[ps.index((a,b,[x for x in ps if x[0]==a and x[1]==b][0][2]))][2] if False else None
            newer=None
            # keep original (untrimmed) page as 'newer' for next comparison
            newer=[x for x in ps if x[0]==a and x[1]==b][0][2]
        out[k]=[l for ls in reversed(merged) for l in ls]  # oldest->newest
    return out
if __name__=='__main__':
    s=sequences()
    for k,v in s.items(): print(k,len(v))
