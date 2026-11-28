"""Merge overlapping ReadTranscript page dumps into one ordered entry list per agent.
Input : DUMPS dir with ReadTranscript write_to_file outputs (any order, overlapping OK).
Output: PRIVATE/<agent>.jsonl  (raw entries; PRIVATE stays on the box, never published).
Coverage of every position 0..N-1 is verified; exits non-zero on gaps."""
import glob,re,json,os,sys,collections
DUMPS=os.environ.get('GU_DUMPS','/workspace/grok-usage-data/raw_tmp/dumps/')
PRIVATE=os.environ.get('GU_PRIVATE','/workspace/grok-usage-data/private_scratch/')
HDR=re.compile(r'Transcript of agent "([^"]*)" \(([^)]*)\), positions (\d+)[–-](\d+) of (\d+)')
def pages():
    P=collections.defaultdict(list); ids={}; tot={}
    for f in glob.glob(DUMPS+'*.txt'):
        t=open(f).read(); m=HDR.search(t)
        if not m: continue
        n,aid,a,b,N=m.group(1),m.group(2),int(m.group(3)),int(m.group(4)),int(m.group(5))
        ls=[l for l in t.split('\n') if l.startswith('{"role"')]
        P[n].append((a,b,ls)); ids[n]=aid; tot[n]=max(tot.get(n,0),N)
    return P,ids,tot
def key(l):
    ids=re.findall(r'"(?:id|tool_use_id)":"(toolu_[A-Za-z0-9]+)"',l)
    if ids: return l[:12]+'|'.join(ids)
    return l[:400]
def merge(ps):
    ps=sorted(ps,key=lambda x:(x[0],-x[1]))
    M=[]; E=-1
    for a,b,ls in ps:
        if b<=E: continue
        if a>E+1: raise SystemExit(f'gap {E+1}..{a-1}')
        bound=min(len(ls),E-a+1,len(M))
        kk=0
        for k in range(bound,0,-1):
            if [key(x) for x in M[-k:]]==[key(x) for x in ls[:k]]: kk=k;break
        M.extend(ls[kk:]); E=b
    return M,E
if __name__=='__main__':
    os.makedirs(PRIVATE,exist_ok=True)
    P,ids,tot=pages(); meta={}
    for n,ps in P.items():
        M,E=merge(ps)
        if E!=tot[n]-1: print('INCOMPLETE',n,E,tot[n]); sys.exit(1)
        with open(PRIVATE+re.sub(r'\W+','_',n)+'.jsonl','w') as f:
            for l in M: f.write(l+'\n')
        meta[n]={'id':ids[n],'positions':tot[n],'entries':len(M)}
        print(n,tot[n],'positions ->',len(M),'entries')
    json.dump(meta,open(PRIVATE+'_meta.json','w'),indent=1)
