import glob,re,json,os,shutil,collections,sys
A='/cursor/stores/user/grok-bot/agents/bdd9e29c-2700-4f9d-ae7b-3bf7f34cb7db/assets/'
O=os.environ.get('GU_DUMPS','/workspace/grok-usage-data/raw_tmp/dumps/')
os.makedirs(O,exist_ok=True)
# move transcript dumps
for f in glob.glob(A+'01M*.txt'):
    t=open(f).read()
    if re.search(r'Transcript of agent',t[:600]): shutil.move(f,O+os.path.basename(f))
    elif 'matches for' in t[:600] or 'SearchTranscripts' in t[:200]: os.remove(f)
cov=collections.defaultdict(set); tot={}
for f in glob.glob(O+'*.txt'):
    t=open(f).read()
    m=re.search(r'Transcript of agent "([^"]*)" \(([^)]*)\), positions (\d+)[–-](\d+) of (\d+)',t)
    if not m: continue
    n,a,b,N=m.group(1),int(m.group(3)),int(m.group(4)),int(m.group(5))
    ls=[l for l in t.split('\n') if l.startswith('{"role"')]
    if len(ls)!=b-a+1: print('WARN',f,len(ls),b-a+1)
    cov[n]|=set(range(a,b+1)); tot[n]=max(tot.get(n,0),N)
for n in cov:
    miss=[p for p in range(tot[n]) if p not in cov[n]]
    # compress
    rs=[];
    for p in miss:
        if rs and rs[-1][1]==p-1: rs[-1][1]=p
        else: rs.append([p,p])
    print(n,tot[n],'missing',len(miss),rs[:30])
