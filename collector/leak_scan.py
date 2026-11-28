"""Scan publishable outputs for leaks. Exit 1 on any hit."""
import re,glob,os,sys
ROOT=os.environ.get('GU_OUT','/workspace/grok-usage-data/dataset/')
files=[f for f in glob.glob(ROOT+'**/*',recursive=True) if os.path.isfile(f)]+glob.glob('/workspace/grok-usage-data/collector/*.py')+glob.glob('/workspace/grok-usage-data/collector/inputs/*')+['/workspace/grok-usage-data/collect_notes.md']
PAT={
 'email':r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}',
 'phone':r'(?<![\d.])(\+?1[ -.]?)?\(?\d{3}\)?[ -.]\d{3}[ -.]\d{4}(?!\d)',
 'long_digits(account-like)':r'(?<![\w.-])\d{9,}(?![\w.-])',
 'x_handle':r'(?<![\w/])@[A-Za-z0-9_]{2,15}\b',
 'crypto_address':r'\b[1-9A-HJ-NP-Za-km-z]{32,44}\b',
 'gsheet_id':r'\b[A-Za-z0-9_-]{40,}\b',
 'quoted_sentence':r'"[^"\n]{60,}"',
 'street_address':r'\b\d{2,5} [A-Z][a-z]+ (St|Street|Ave|Avenue|Rd|Road|Blvd|Dr|Drive|Ln|Lane|Way)\b',
}
NAMES=os.environ.get('GU_PRIVATE_NAMES','')  # comma-separated private names to block, set at run time (never stored in the repo)
ALLOW={'x_handle':{'@finnmcsherry21','@every'},'email':set()}
hits=0
for f in files:
    t=open(f,errors='ignore').read()
    if f.endswith('leak_scan.py'): continue
    for k,p in PAT.items():
        for m in re.finditer(p,t):
            s=m.group(0)
            if s in ALLOW.get(k,set()): continue
            if k=='quoted_sentence' and (f.endswith('.py') or f.endswith('.json')) : continue   # code strings / formula text
            if k=='gsheet_id' and ('/' in s or s.count('-')>3): continue
            print(f'{k}: {os.path.relpath(f,"/workspace/grok-usage-data")}: {s[:80]}'); hits+=1
    for n in [x.strip() for x in NAMES.split(',') if x.strip()]:
        for m in re.finditer(r'\b'+re.escape(n)+r'\b',t,re.I):
            ctx=t[max(0,m.start()-30):m.end()+30]
            if re.search(r'melina-(connections|strands|note|countdown)',ctx,re.I) and n.lower()=='melina': continue  # public repo names
            print(f'private_name: {os.path.relpath(f,"/workspace/grok-usage-data")}: ...{ctx}...'.replace('\n',' ')); hits+=1
print('hits',hits); sys.exit(1 if hits else 0)
