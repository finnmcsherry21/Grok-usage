"""Fetch public repo + PR + commit counts for finnmcsherry21 from the public GitHub REST API (no auth).
Output: PRIVATE/github.json (public metadata only)."""
import json,os,urllib.request
PRIVATE=os.environ.get('GU_PRIVATE','/workspace/grok-usage-data/private_scratch/')
U='finnmcsherry21'
def get(url):
    req=urllib.request.Request(url,headers={'Accept':'application/vnd.github+json','User-Agent':'grok-usage-collector'})
    return json.load(urllib.request.urlopen(req,timeout=30))
repos=get(f'https://api.github.com/users/{U}/repos?per_page=100&type=owner')
out=[]
for r in repos:
    if r.get('private'): continue
    n=r['name']
    prs=get(f'https://api.github.com/repos/{U}/{n}/pulls?state=all&per_page=100')
    try: commits=get(f'https://api.github.com/repos/{U}/{n}/commits?per_page=100')
    except Exception: commits=[]
    out.append({'name':n,'created_at':r['created_at'],'pushed_at':r['pushed_at'],'has_pages':r['has_pages'],'fork':r['fork'],
      'size_kb':r['size'],'commits':len(commits) if isinstance(commits,list) else 0,'commits_capped_at_100':isinstance(commits,list) and len(commits)==100,
      'prs':[{'state':p['state'],'merged':bool(p.get('merged_at')),'created_at':p['created_at'],'closed_at':p.get('closed_at'),'merged_at':p.get('merged_at'),'author':p['user']['login']} for p in prs]})
json.dump({'user':U,'repos':out},open(PRIVATE+'github.json','w'),indent=1)
print(len(out),'repos',sum(len(r['prs']) for r in out),'PRs')
