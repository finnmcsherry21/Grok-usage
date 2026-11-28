"""Turn merged private transcripts into per-event FEATURE records (no raw text).
Input : PRIVATE/<agent>.jsonl from merge.py
Output: PRIVATE/events.jsonl, PRIVATE/routines.json, PRIVATE/tasks.json, PRIVATE/cloud.json
Only labels, counts, timestamps and flags leave this script; text never does."""
import json,glob,re,os,datetime,collections,itertools
PRIVATE=os.environ.get('GU_PRIVATE','/workspace/grok-usage-data/private_scratch/')
ALIASES={'Basketballer':'Basketballer'}  # formerly "Sports Bot"
TS=re.compile(r'<timestamp>\w+, (\w+) (\d+), (\d+), (\d+):(\d+) (AM|PM) \(UTC([+-]\d+)\)</timestamp>')
MON={m:i+1 for i,m in enumerate('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split())}
def ts_of(t):
    m=TS.search(t or '')
    if not m: return None
    mon,d,y,h,mi,ap,off=m.groups(); h=int(h)%12+(12 if ap=='PM' else 0)
    dt=datetime.datetime(int(y),MON[mon],int(d),h,int(mi))
    return dt+datetime.timedelta(hours=(-5-int(off)))   # -> ET (EST, UTC-5)
def text_of(e):
    m=e['message']
    if isinstance(m,str): return m
    c=m.get('content') if isinstance(m,dict) else ''
    if isinstance(c,str): return c
    return ' '.join(x.get('text','') for x in c if isinstance(x,dict) and x.get('type')=='text')
def inp(x):
    i=x.get('input') or {}
    if isinstance(i,str):
        try: i=json.loads(i,strict=False)
        except Exception: i={'message':i}
    if isinstance(i,dict) and isinstance(i.get('arguments'),str):
        try: i['arguments']=json.loads(i['arguments'],strict=False)
        except Exception: pass
    return i if isinstance(i,dict) else {}
STRIP=[r'<memory_context>.*?</memory_context>',r'<agent_profile_update>.*?</agent_profile_update>',r'<teammates>.*?</teammates>',r'Teammates you can message right now:.*?</teammates>',r'<available_subagent_models>.*?</available_subagent_models>',r'<timestamp>[^<]*</timestamp>',r'</?user_query>']
def clean(t):
    for p in STRIP: t=re.sub(p,' ',t,flags=re.S)
    return t.strip()
def classify(t):
    c=clean(t)
    if c.startswith("Automation '"):
        m=re.match(r"Automation '([^']*)' completed",c); return 'routine_run',(m.group(1) if m else None)
    h=c[:200]
    if '[agent]' in h: return 'bot_to_bot',None
    if '[A background task just completed]' in h: return 'background_task',None
    if re.search(r'\[t\d+u\]',h) or h.startswith('[Answering your question') or h.startswith('[Image]') or 'The user securely provided' in h: return 'user_direct',None
    return 'system',None
def user_body(t):
    c=clean(t)
    c=re.sub(r'\[t\d+u\]','',c); c=re.sub(r'\[Sent from machine [^\]]*\]','',c)
    return c.strip()
# ---------------- lexicons (labels only are published) ----------------
REQ=[ # (label, regex) priority order = primary type
 ('bot_admin',r'\b(bots?|agents?)\b.*\b(rename|delete|standardi[sz]e|lead|usage|routine|profile|forget)|\byour (name|profile)\b|\bstandardi[sz]e\b|\busage\b|\bforget about\b'),
 ('build_code',r'\b(build|make|create|code|coding|script|repo|github|deploy|website|web ?site|web ?app|\bapp\b|pages|html|bug|fix the|dashboard|tool|game|crossword|strands|connections)\b'),
 ('finance_trading',r'\b(trad(e|es|ing|er)|memecoin|coin|crypto|solana|stock|portfolio|strateg(y|ies)|backtest|paper|equity|pnl|profit|money|business)\b'),
 ('travel',r'\b(flights?|trip|hotel|itinerary|airport|travel|fly|flying|plane|airbnb|vacation|fares?)\b'),
 ('shopping_gifts',r'\b(buy|order|price|gifts?|amazon|shop|shopping|cart|deal|christmas|present)\b'),
 ('sports',r'\b(nba|nfl|sports?|basketball|football|kalshi|picks?|bets?)\b'),
 ('scheduling_reminders',r'\b(schedule|calendar|meeting|remind|reminder|alerts?|every (day|morning|week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|daily|weekly|each morning|at \d{1,2}(:\d\d)? ?(am|pm))\b'),
 ('email_messaging',r'\b(email|gmail|inbox|send (it|this|her|him|them)|text (her|him)|message (her|him))\b'),
 ('data_stats',r'\b(stats|statistics|plots?|charts?|data|numbers|graphs?)\b'),
 ('research_question',r'\b(research|find|look up|what|how|why|which|compare|explain|tell me|ideas?|recommend|best)\b'),
]
REQ=[(k,re.compile(v,re.I)) for k,v in REQ]
TOPICS={ # generic labels only
 'memecoin trading bot':r'memecoin|pumpportal|keepalive|paper trad|trading desk|trader\b',
 'trading strategy research':r'strategy lab|backtest|strategies',
 'engineering calculator toolkit':r'toolkit|pfmea|tolerance|\btakt\b|\boee\b|gd&t|stack-up|work library|report builder',
 'Starlink work and briefings':r'\bstarlink\b|spacex',
 'GitHub repos and health checks':r'github|\brepos?\b|repository|pull request',
 'puzzle and word games':r'crossword|strands|connections|wordle|puzzle',
 'sports news and picks':r'\bnba\b|\bnfl\b|espn|sports|kalshi',
 'travel trip planning':r'itinerary|airline|boarding pass|hotel|\btrip\b|airbnb|travel|\bflights?\b|fares?',
 'local news watch':r'news watch',
 'gift ideas and shopping':r'\bgifts?\b|christmas|shopping',
 'regional stats drops':r'morning drop|plots|\bstats\b',
 'mechatronics and robotics projects':r'mechatronics|arduino|robot|microcontroller',
 'alert time standardization':r'7:20|standardi[sz]',
 'bot coordination and rules':r'lead of his bots|standing rule|delegat|teammate',
 'email tasks':r'\bemail\b|inbox|gmail',
 'usage dashboard and analytics':r'usage dashboard|grok-usage|\busage\b',
 'cloud agent builds':r'cloud agent|bc-[0-9a-f]{8}',
 'calendar and reminders':r'calendar|\bmeeting|reminder',
 'web deployment':r'netlify|vercel|github pages|deploy|hosting',
 'flight window viewer':r'plane-window|window view|adsb|ads-b',
 'privacy and data brokers':r'people.?search|data broker|opt.?out',
}
TRE={k:re.compile(v,re.I) for k,v in TOPICS.items()}
CORR=re.compile(r"(^|[\s,.!])(no|nope|nah)[,.! ]|that'?s (wrong|not|incorrect)|not what i|\bi (said|meant|asked|told you)\b|\bwrong\b|\bincorrect\b|did(n'?t| not) work|does(n'?t| not) work|not working|\bstill (not|broken|doesn|isn|hasn)|you (forgot|missed)|\bactually\b|\binstead\b|\bfix (it|this|that)\b|\bbroken\b|\bredo\b|\bdon'?t miss\b|you don'?t need to|i (now )?only want|i want you to actually",re.I)
RETRY=re.compile(r"\btry again\b|should be connected|it'?s connected|i (changed|put in|added|connected)|no (green )?.{0,20}button",re.I)
WRONG=re.compile(r"that'?s (wrong|not right|incorrect)|(?<!could be )\bwrong\b|\bincorrect\b|not what i (asked|wanted|meant)|did(n'?t| not) work|does(n'?t| not) work|not working|\bbroken\b",re.I)
STATUS=re.compile(r"\b(are you still|any update|status|did you (do|finish|send)|is it (done|live|ready)|still working|where('?s| is) (it|the)|how('?s| is) (it|the) (going|coming))\b",re.I)
STOP=set('the a an and or to of for in on at is it me my i you your that this with be can do please just want like get make so it\'s im i\'m are was will would could should about from what how'.split())
def toks(t): return {w for w in re.findall(r"[a-z0-9']+",t.lower()) if w not in STOP and len(w)>2}
def rlabel(n):
    n=(n or '').lower()
    for pat,lab in [('sprint','engineering sprint runner'),('weekly-review|weekly review','trading weekly review'),('monday-summary|monday summary','trading weekly summary'),('cad','tool news watch'),('events-tab|events tab','trip events refresh'),('style-review|style review','monthly style review'),('keepalive','trading bot keepalive'),(r'x signals|signal','social signal scan'),('dashboard','trading dashboard refresh'),('nightly','strategy lab nightly report'),('health check','strategy lab health check' if 'strategy' in n else 'repo health check'),('strategy lab morning','strategy lab morning brief'),('gift','gift ideas digest'),('starlink','Starlink morning briefing'),('improvement','bot improvement loop'),('sprint','engineering sprint runner'),(r'nba|nfl','sports daily briefing'),('kalshi','prediction market pick'),('news watch','local news watch'),(r'stats','regional stats morning drop'),('mechatronics','mechatronics project digest'),(r'strands|connections|puzzle','puzzle email digest'),('repo','repo health check'),(r'review|cleanup','agent review and cleanup'),('usage','usage data refresh')]:
        if re.search(pat,n): return lab
    return 'other routine'
def cron_freq(s):
    if not s: return 'event or unspecified'
    s=re.sub(r'CRON_TZ=\S+\s*','',s).strip(); f=s.split()
    if len(f)<5: return 'other'
    mi,h,dom,mon,dow=f[:5]
    if mi.startswith('*/') or (',' in mi and h=='*'): return 'sub-hourly'
    if h=='*' : return 'hourly'
    if h.startswith('*/'): return f'every {h[2:]}h'
    if dom!='*' and dow=='*': return 'monthly or semi-monthly' if ',' in dom else 'monthly'
    if dow!='*': return 'weekly' if (',' not in dow and '-' not in dow) else 'several days a week'
    if ',' in h or '-' in h or ',' in mi: return 'multiple times daily'
    return 'daily'
def main():
    meta=json.load(open(PRIVATE+'_meta.json'))
    events=[]; routines=collections.defaultdict(dict); tasks={}; cloud=[]; dismissed=collections.Counter()
    for agent in meta:
        L=[json.loads(l) for l in open(PRIVATE+re.sub(r'\W+','_',agent)+'.jsonl')]
        results={}
        for e in L:
            m=e['message']
            if e['role']=='tool' and isinstance(m,dict):
                for x in m.get('content',[]):
                    if x.get('type')=='tool_result': results[x.get('tool_use_id')]=str(x.get('result',''))[:3000]
        # pass 1: exact timestamps per index
        exact={}
        for i,e in enumerate(L):
            if e['role']=='user':
                t=ts_of(text_of(e))
                if t: exact[i]=t
        idxs=sorted(exact)
        def ffill(i):
            import bisect
            k=bisect.bisect_right(idxs,i)-1
            return exact[idxs[k]] if k>=0 else (exact[idxs[0]] if idxs else None)
        def interp(i):
            import bisect
            k=bisect.bisect_right(idxs,i)
            a=idxs[k-1] if k>0 else None; b=idxs[k] if k<len(idxs) else None
            if a is None: return exact[b]
            if b is None: return exact[a]
            fr=(i-a)/(b-a); return exact[a]+(exact[b]-exact[a])*fr
        cur_turn=None; prev_users=[]
        for i,e in enumerate(L):
            m=e['message']
            if e['role']=='user':
                t=text_of(e); ty,nm=classify(t)
                ev={'agent':agent,'i':i,'kind':ty}
                if i in exact: ev['ts']=exact[i].isoformat(); ev['tsq']='exact'
                else:
                    x=interp(i); ev['ts']=x.isoformat() if x else None; ev['tsq']='interpolated'
                    if ty=='routine_run' and x:
                        mm=re.search(r'\b(\d{1,2}):(\d\d) ?(AM|PM) (PT|PST|ET|EST)\b',clean(t))
                        if mm:
                            hh=int(mm.group(1))%12+(12 if mm.group(3)=='PM' else 0); hh+=3 if mm.group(4).startswith('P') else 0
                            cand=x.replace(hour=hh%24,minute=int(mm.group(2)),second=0,microsecond=0)
                            for d in (0,-1,1):
                                c2=cand+datetime.timedelta(days=d)
                                if abs((c2-x).total_seconds())<12*3600: ev['ts']=c2.isoformat(); ev['tsq']='parsed_from_notice'; break
                body=clean(t)
                if ty=='routine_run': ev['routine']=rlabel(nm)
                if ty=='bot_to_bot':
                    sm=re.search(r"agents?(?:, |: )([^()\n]{1,40}?) \(id: ([0-9a-fA-F-]{36})\)",body)
                    ev['sender']=sm.group(1).strip() if sm else 'unknown'
                    ev['relays_finn']=bool(re.search(r"\bFinn('s)? (request|instruction|wants|asked|said|would like)|relayed from Finn|on Finn's behalf|Finn \(.*?\) asked",body))
                    ev['urgent']=not body.startswith('[agent] A non-urgent')
                if ty=='system' and 'dismissed your question' in body: ev['dismissed_question']=True; dismissed[agent]+=1
                if ty=='user_direct':
                    ub=user_body(t); ev['widget_answer']=ub.startswith('[Answering your question')
                    rts=[k for k,r in REQ if r.search(ub)] or ['other']
                    ev['req_types']=rts; ev['req_primary']=rts[0]
                    ub=re.sub(r'https?://\S+','',ub)
                    ev['retry_friction']=bool(RETRY.search(ub))
                    ev['correction']=bool(CORR.search(ub)) and not ev['widget_answer'] and not ev['retry_friction']
                    ev['thats_wrong']=bool(WRONG.search(ub)) and not ev['widget_answer']
                    ev['status_check']=bool(STATUS.search(ub))
                    tk=toks(ub); re_ask=False
                    if len(tk)>=4 and ev.get('ts') and not ub.startswith('[GROK_BOT') and 'attached a file' not in ub:
                        now=datetime.datetime.fromisoformat(ev['ts'])
                        for (pt,ptk) in prev_users[-15:]:
                            if pt and (now-pt).total_seconds()<48*3600 and len(tk&ptk)/max(1,len(tk|ptk))>=0.5: re_ask=True;break
                    ev['re_ask']=re_ask
                    prev_users.append((datetime.datetime.fromisoformat(ev['ts']) if ev.get('ts') else None,tk))
                    ev['words']=len(ub.split())
                if ty!='system':
                    src=body if ty!='user_direct' else user_body(t)
                    ev['topics']=[k for k,r in TRE.items() if r.search(src)]
                ev['replies']=0; ev['delegations']=0; ev['answered']=False
                events.append(ev); cur_turn=ev
            elif e['role']=='assistant' and isinstance(m,dict):
                for x in m.get('content',[]):
                    if x.get('type')=='text' and cur_turn is not None and x.get('text','').strip():
                        pass
                    if x.get('type')!='tool_use': continue
                    n=x['name']; I=inp(x); A=I.get('arguments') if isinstance(I.get('arguments'),dict) else {}
                    tn=I.get('toolName') if n=='CallDynamicTool' else n
                    ts=ffill(i); tsv=ts.isoformat() if ts else None
                    if tn=='SendToUser':
                        events.append({'agent':agent,'i':i,'kind':'send_to_user','ts':tsv,'tsq':'turn_start','topics':[k for k,r in TRE.items() if r.search(str(I.get('content') or I.get('message') or ''))]})
                        if cur_turn is not None: cur_turn['replies']+=1; cur_turn['answered']=True
                    elif tn=='SendToAgent':
                        tgt=(A or I).get('target_id') or (A or I).get('agentId') or ''
                        if not tgt and isinstance(I.get('arguments'),str):
                            mm=re.search(r'"target_id":\s*"([0-9a-fA-F-]{36})',I['arguments']); tgt=mm.group(1) if mm else ''
                        events.append({'agent':agent,'i':i,'kind':'send_to_agent','ts':tsv,'tsq':'turn_start','target_id':tgt.lower()})
                    elif tn in('Subagent','Task','CloudAgent','MessageSubagent'):
                        act=(A or {}).get('action')
                        if tn=='CloudAgent':
                            r=results.get(x['id'],'')
                            ok='Launched cloud agent' in r
                            cloud.append({'agent':agent,'action':act,'ts':tsv,'ok':ok if act=='launch' else None,'repo':(A or {}).get('repo','').replace('https://github.com/','') or None})
                            if act!='launch': continue
                        events.append({'agent':agent,'i':i,'kind':'delegation','tool':tn,'ts':tsv,'tsq':'turn_start'})
                        if cur_turn is not None: cur_turn['delegations']+=1
                    elif tn=='UpdateRoutine':
                        act=I.get('action'); rid=I.get('id') or re.sub(r'\W+','-',(I.get('name') or '').lower()).strip('-')
                        r=routines[agent].setdefault(rid,{'label':rlabel(I.get('name') or rid),'events':[],'schedule':None,'timing':None,'deleted':False,'paused':False})
                        if I.get('schedule'): r['schedule']=I['schedule']
                        if I.get('timing'): r['timing']=I['timing']
                        if I.get('trigger'): r['trigger']=True
                        if act=='delete': r['deleted']=True
                        if act=='pause': r['paused']=True; r['deleted']=False
                        if act in('resume','unpause'): r['paused']=False; r['deleted']=False
                        r['events'].append({'action':act,'ts':tsv})
                    elif tn in('CreateTrackedTasks','UpdateTrackedTasks'):
                        res=results.get(x['id'],'')
                        if tn=='CreateTrackedTasks':
                            keys=re.findall(r'\b([A-Z0-9]{2,6}-\d+)\b',res)
                            for k,tt in zip(keys,I.get('tasks',[]) or []):
                                tasks[(agent,k)]={'agent':agent,'created':tsv,'status':'queued','history':['queued'],'done_ts':None,'topics':[t for t,r in TRE.items() if r.search(json.dumps(tt))]}
                        else:
                            for u in I.get('updates',[]) or []:
                                if not isinstance(u,dict): continue
                                k=u.get('key'); st=u.get('status')
                                T=tasks.setdefault((agent,k),{'agent':agent,'created':tsv,'status':'queued','history':['queued'],'done_ts':None,'topics':[],'created_unseen':True})
                                if st:
                                    T['status']=st; T['history'].append(st)
                                    if st in('done','for-review') and not T['done_ts']: T['done_ts']=tsv
    # id -> name map for SendToAgent targets
    idmap={v['id'].lower():k for k,v in meta.items()}
    idmap['bdd9e29c-2700-4f9d-ae7b-3bf7f34cb7db']='4chan'; idmap['5d7eb1da-9ac1-4a15-a670-5325bdeaf328']='deleted bot'
    ALIAS={'General':'Top G','Trader Bot':'The Wolf','Sports Bot':'Basketballer','CAD BOT':'deleted bot'}
    for ev in events:
        if ev['kind']=='bot_to_bot': ev['sender']=ALIAS.get(ev['sender'],ev['sender'])
    for ev in events:
        if ev['kind']=='send_to_agent': ev['target']=idmap.get(ev.pop('target_id',''),'other/unreadable bot')
    with open(PRIVATE+'events.jsonl','w') as f:
        for ev in events: f.write(json.dumps(ev)+'\n')
    json.dump({a:v for a,v in routines.items()},open(PRIVATE+'routines.json','w'),indent=1)
    json.dump([dict(v,key=k[1]) for k,v in tasks.items()],open(PRIVATE+'tasks.json','w'),indent=1)
    json.dump(cloud,open(PRIVATE+'cloud.json','w'),indent=1)
    print(len(events),'events',sum(len(v) for v in routines.values()),'routines',len(tasks),'tasks',len(cloud),'cloud calls')
if __name__=='__main__': main()
