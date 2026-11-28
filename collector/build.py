import json,re,collections,datetime,itertools,os
from config import assets_dir, usage_out_path
assets_dir()  # exit before reading transcripts or writing usage.json
from analyze import text_of,TS
from classify import clean,classify,ts_of
from seq import sequences
S=sequences()
AG=['The Wolf','Starlinker','Top G','Santa','JAWS LUVR','Travel Agent','Sports Bot','206 Tracker','Mechatronics']
# Routine display names. One local-news routine whose original name included a
# place is intentionally not listed; map that name to "local news watch" in a
# private copy if you rerun against the original transcripts.
RLABEL={'Memecoin trader keepalive':'trading bot keepalive','Memecoin X signals':'social signal scan','Strategy lab hourly health check':'strategy lab health check','Starlinker sprint (1 hour)':'engineering sprint runner'}
# Place-specific keywords (a travel destination, a local-news place, and
# regional place names) were removed from this public copy. data/usage.json
# was built with the private lexicon, so a rerun of this file under-counts
# travel trip planning, local news watch, and regional stats tracking.
TOPICS={
 'memecoin trading bot':r'memecoin|pumpportal|keepalive|paper trad|trading desk|trader',
 'trading strategy research':r'strategy lab|backtest|strategies',
 'engineering calculator toolkit':r'toolkit|pfmea|tolerance|\btakt\b|\boee\b|gd&t|stack-up|work library|report builder',
 'Starlink briefings':r'\bstarlink\b',
 'GitHub repo checks':r'github|\brepos?\b|repository|pull request',
 'puzzle game apps':r'crossword|strands|connections puzzle|wordle|puzzle',
 'sports news briefing':r'\bnba\b|\bnfl\b|espn|sports',
 'prediction market picks':r'kalshi|prediction market',
 'travel trip planning':r'itinerary|airline|boarding pass|hotel|\btrip\b|airbnb|travel',
 'local news watch':r'news watch',
 'gift idea research':r'\bgifts?\b|christmas',
 'regional stats tracking':r'launch stats',
 'mechatronics project ideas':r'mechatronics|arduino|blueprint|robot|microcontroller',
 'alert time standardization':r'7:20|standardiz',
 'agent coordination':r'lead of his bots|standing rule|delegat',
 'email and inbox tasks':r'\bemail\b|inbox|gmail',
 'usage dashboard project':r'usage dashboard|grok-usage|visualiz|dashboard',
 'cloud agent builds':r'cloud agent|bc-[0-9a-f]{8}',
 'calendar and reminders':r'calendar|\bmeeting|reminder',
 'web app deployment':r'netlify|vercel|github pages|deploy|hosting',
}
TRE={k:re.compile(v,re.I) for k,v in TOPICS.items()}
BP=re.compile(r'SendTo|DraftExternal|If the handoff|If it needs|hidden prompt|Pick the work back up|This is another assistant|asynchronously|user can already see|GROK_BOT_HIDDEN|background task|Your previous turn|connector',re.I)
def strip_bp(t):
    parts=re.split(r'(?<=[.!?])\s+|\n+',t)
    return ' '.join(p for p in parts if not BP.search(p))
def docs_of(entries):
    for l in entries:
        e=json.loads(l)
        if e['role']=='user':
            t=text_of(e); ty,nm=classify(t); yield ty,nm,(strip_bp(clean(t)) if ty in('background_task','bot_to_bot') else clean(t)),t
        elif e['role']=='assistant':
            m=e['message']
            if isinstance(m,dict):
                for x in m['content']:
                    if x.get('type')=='text': yield 'assistant_text',None,x['text'],None
                    elif x.get('type')=='tool_use' and x.get('name') in('SendToUser','SendToAgent'):
                        inp=x.get('input') or {}
                        if isinstance(inp,str):
                            try: inp=json.loads(inp)
                            except Exception: inp={'message':inp}
                        yield 'assistant_msg',None,str(inp.get('message','')) if isinstance(inp,dict) else str(inp),None
    return
WD=['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
turn_types=collections.defaultdict(collections.Counter)
per_day=collections.defaultdict(lambda:collections.defaultdict(collections.Counter))
hw_all=[[0]*24 for _ in range(7)]; hw_dir=[[0]*24 for _ in range(7)]
hour_by_agent={a:[0]*24 for a in AG}
routine_runs=collections.defaultdict(collections.Counter)
tcount=collections.Counter(); trout=collections.Counter(); tag=collections.defaultdict(collections.Counter); tdays=collections.defaultdict(set)
co=collections.Counter(); agent_topics=collections.defaultdict(set)
ts_all=[]
for a in AG:
    for ty,nm,c,raw in docs_of(S[a]):
        if ty in('assistant_text','assistant_msg'): pass
        else:
            turn_types[a][ty]+=1
            if ty=='routine_run': routine_runs[a][RLABEL.get(nm,'other routine')]+=1
            x=ts_of(raw) if raw else None
            if x:
                dt,off=x; et=dt+datetime.timedelta(hours=(-5-off)); ts_all.append(et)
                d=et.date().isoformat()
                per_day[a][d][ty]+=1
                hw_all[et.weekday()][et.hour]+=1; hour_by_agent[a][et.hour]+=1
                if ty=='user_direct': hw_dir[et.weekday()][et.hour]+=1
        if ty=='system': continue
        hits=[k for k,r in TRE.items() if r.search(c)]
        for k in hits:
            if ty=='routine_run': trout[k]+=1
            else: tcount[k]+=1; tag[k][a]+=1; agent_topics[a].add(k)
        if ty!='routine_run':
            for p,q in itertools.combinations(sorted(hits),2): co[(p,q)]+=1
res=dict(turn_types=turn_types,per_day=per_day,hw_all=hw_all,hw_dir=hw_dir,hour_by_agent=hour_by_agent,routine_runs=routine_runs,tcount=tcount,trout=trout,tag=tag,co=co,ts_all=ts_all,agent_topics=agent_topics)

print({a:dict(turn_types[a]) for a in AG})
print(min(ts_all),max(ts_all),len(ts_all))
print(tcount.most_common(30))
print(trout)
print({a:dict(routine_runs[a]) for a in routine_runs})
print(sum(sum(r) for r in hw_all),sum(sum(r) for r in hw_dir))

# ---------- output ----------
now=datetime.datetime.now().strftime('%Y-%m-%dT%H:%M:%S-05:00')
search_daily={ # SearchTranscripts-derived message counts per ET day (user+assistant text messages visible to search)
 'The Wolf':{'2026-11-17':22,'2026-11-18':49,'2026-11-19':46,'2026-11-20':4,'2026-11-21':6,'2026-11-22':36,'2026-11-23':6,'2026-11-24':22,'2026-11-25':11,'2026-11-26':7,'2026-11-27':14,'2026-11-28':13},
 'Starlinker':{'2026-11-24':62,'2026-11-25':11,'2026-11-26':44,'2026-11-27':49,'2026-11-28':5},
 'Top G':{'2026-11-24':55,'2026-11-25':6,'2026-11-26':14,'2026-11-28':90},
 'Santa':{'2026-11-24':11,'2026-11-25':2,'2026-11-26':103,'2026-11-28':8},
 'JAWS LUVR':{'2026-11-26':66,'2026-11-27':2,'2026-11-28':20},
 'Travel Agent':{'2026-11-24':24,'2026-11-26':12,'2026-11-27':22,'2026-11-28':10},
 'Sports Bot':{'2026-11-24':5,'2026-11-25':1,'2026-11-26':14,'2026-11-27':2,'2026-11-28':6},
 '206 Tracker':{'2026-11-28':18},
 'Mechatronics':{'2026-11-28':17}}
bins6={ # [00-06,06-12,12-18,18-24) ET) message counts from SearchTranscripts windows
 'The Wolf':{'2026-11-17':[0,0,7,15],'2026-11-18':[0,0,30,19],'2026-11-19':[25,11,9,1],'2026-11-20':[0,1,2,1],'2026-11-21':[0,4,1,1],'2026-11-22':[1,20,5,10],'2026-11-23':[1,4,0,1],'2026-11-24':[0,0,19,3],'2026-11-25':[0,5,2,4],'2026-11-26':[0,3,2,2],'2026-11-27':[0,1,9,4],'2026-11-28':[0,0,13,0]},
 'Starlinker':{'2026-11-24':[0,0,59,3],'2026-11-25':[0,3,5,3],'2026-11-26':[0,10,30,4],'2026-11-27':[0,3,30,16],'2026-11-28':[0,1,4,0]},
 'Top G':{'2026-11-24':[0,0,55,0],'2026-11-25':[0,3,3,0],'2026-11-26':[0,3,11,0],'2026-11-28':[4,2,84,0]},
 'Santa':{'2026-11-24':[0,0,11,0],'2026-11-25':[0,2,0,0],'2026-11-26':[0,0,56,47],'2026-11-28':[0,0,8,0]},
 'JAWS LUVR':{'2026-11-26':[0,0,27,39],'2026-11-27':[0,2,0,0],'2026-11-28':[0,0,20,0]},
 'Travel Agent':{'2026-11-24':[0,0,24,0],'2026-11-26':[0,0,12,0],'2026-11-27':[0,10,10,2],'2026-11-28':[6,0,4,0]},
 'Sports Bot':{'2026-11-24':[0,0,5,0],'2026-11-25':[0,1,0,0],'2026-11-26':[0,4,4,6],'2026-11-27':[0,1,0,1],'2026-11-28':[0,1,5,0]},
 '206 Tracker':{'2026-11-28':[0,0,18,0]},
 'Mechatronics':{'2026-11-28':[0,0,17,0]}}
search_tot={a:sum(v.values()) for a,v in search_daily.items()}
turns_total={a:sum(turn_types[a].values()) for a in AG}
all_days=sorted({d for a in AG for d in per_day[a]}|{d for a in AG for d in search_daily[a]})
topics=[]
for k in sorted(TOPICS,key=lambda k:-tcount[k]):
    if tcount[k]+trout[k]==0: continue
    topics.append({'label':k,'count':tcount[k],'routine_run_count':trout[k],'agents':sorted(tag[k],key=lambda a:-tag[k][a]),'per_agent':{a:tag[k][a] for a in sorted(tag[k],key=lambda a:-tag[k][a])}})
edges=[{'source':p,'target':q,'weight':w} for (p,q),w in sorted(co.items(),key=lambda x:-x[1]) if w>=2]
ae=[]
labs=[t['label'] for t in topics if t['count']>0]
for p,q in itertools.combinations(sorted(labs),2):
    sh=[a for a in AG if p in agent_topics[a] and q in agent_topics[a]]
    if sh: ae.append({'source':p,'target':q,'weight':len(sh),'agents':sh})
ae.sort(key=lambda e:-e['weight'])
def pct(s): return s
sub={
 'source':'CheckSubscriptionUsage, called 2026-11-28 ~16:15-16:20 ET; figures as reported (shares of all Grok Bot usage), personal info and links omitted; some routine names generalized',
 'plan':'Super',
 'weekly_usage_limit':{'percent_used':83.6,'note':'limit is shared with the other apps on the plan, so it is not only Grok Bot','resets':'Sunday, Nov 29 at 19:31 local time (reported as in 1d 3h)'},
 'additional_usage_credits_left':'$0',
 'breakdown_window':'last 30 days (Oct 29 - Nov 28, UTC); report says shares only, not amounts, for earlier periods',
 'share_by_bot':{'The Wolf':'76%','Santa':'6%','Starlinker':'5%','Top G':'3%','Travel Agent':'3%','JAWS LUVR':'3%','Deleted bots, group chats and other people\'s bots':'2%','4chan':'1%','Sports Bot':'1%','206 Tracker':'<1%','Mechatronics':'<1%'},
 'share_by_day_utc':{'2026-11-17':'<1%','2026-11-18':'3%','2026-11-19':'26%','2026-11-20':'19%','2026-11-21':'1%','2026-11-22':'4%','2026-11-23':'4%','2026-11-24':'16%','2026-11-25':'3%','2026-11-26':'9%','2026-11-27':'7%','2026-11-28':'8%'},
 'share_by_activity':{'Routines':'40%','Chats with the user':'38%','Bot-to-Bot':'22%'},
 'share_by_routine':[
  {'routine':'trading bot keepalive','share':'28%','state':'paused'},
  {'routine':'social signal scan','share':'6%','state':'paused'},
  {'routine':'trading dashboard refresh','share':'1%','state':'paused'},
  {'routine':'bot improvement loop','share':'1%','state':'about 10 runs a week'},
  {'routine':'deleted routines','share':'<1%','state':None},
  {'routine':'strategy lab nightly report','share':'<1%','state':'about 7 runs a week'},
  {'routine':'Starlink morning briefing','share':'<1%','state':'about 7 runs a week'},
  {'routine':'engineering sprint runner','share':'<1%','state':'paused'},
  {'routine':'strategy lab health check','share':'<1%','state':'about 105 runs a week'},
  {'routine':'sports daily briefing','share':'<1%','state':'about 7 runs a week'},
  {'routine':'prediction market pick','share':'<1%','state':'paused'},
  {'routine':'gift ideas digest','share':'<1%','state':'about 2 runs a week'},
  {'routine':'strategy lab morning brief','share':'<1%','state':'about 7 runs a week'},
  {'routine':'local news watch','share':'<1%','state':'about 7 runs a week'},
  {'routine':'built-in check-ins','share':'<1%','state':None},
  {'routine':'not from a routine','share':'64%','state':None}]}
tt_all=collections.Counter()
for a in AG: tt_all.update(turn_types[a])
out={
 'generated_at':now,
 'timezone':'America/New_York',
 'coverage':{'first_timestamped_turn_et':min(ts_all).isoformat(),'last_timestamped_turn_et':max(ts_all).isoformat(),'days_with_activity':all_days,
   'agents_counted':AG,'agents_counted_n':len(AG),
   'agents_unavailable':[{'agent':'4chan','reason':'the collector runs inside 4chan, so its own transcript is not readable from the collector (reported by transcript tool as no record); only its subscription usage share is available'},
                         {'agent':'deleted bots / group chats / other people\'s bots','reason':'not listed as teammates and not readable; reported only as a 2% share of 30-day usage'}],
   'unit_definitions':{'message':'a user or assistant text message visible to SearchTranscripts (tool calls and reasoning excluded)',
                       'turn':'one wake-up of an agent = one user-role entry in its transcript (user message, bot-to-bot message, routine-run notice, background-task completion, or system prompt)',
                       'session':'not exposed by the available tools; an agent has one continuous transcript, so agents are counted instead of sessions'}},
 'per_agent_totals':{a:{'messages_searchtranscripts':search_tot[a],'turns_readtranscript':turns_total[a],'turns_by_type':dict(turn_types[a]),'routine_runs_by_routine':dict(routine_runs[a])} for a in AG},
 'totals':{'messages_searchtranscripts':sum(search_tot.values()),'turns_readtranscript':sum(turns_total.values()),'turns_by_type':dict(tt_all)},
 'routine_vs_direct':{'definition':'turn_type counts from ReadTranscript user-role entries; routine_run = Automation completion notices delivered to the agent; user_direct = turns typed or answered by the user; bot_to_bot = messages from other agents; background_task = completion of work the agent started; system = platform prompts',
   'user_direct':tt_all['user_direct'],'routine_triggered':tt_all['routine_run'],'bot_to_bot':tt_all['bot_to_bot'],'background_task':tt_all['background_task'],'system':tt_all['system'],
   'by_agent':{a:{'user_direct':turn_types[a]['user_direct'],'routine_triggered':turn_types[a]['routine_run'],'bot_to_bot':turn_types[a]['bot_to_bot'],'background_task':turn_types[a]['background_task'],'system':turn_types[a]['system']} for a in AG},
   'usage_share_by_activity_30d':sub['share_by_activity']},
 'per_day':{'messages_searchtranscripts':{a:search_daily[a] for a in AG},
            'turns_with_timestamp_by_type':{a:{d:dict(c) for d,c in sorted(per_day[a].items())} for a in AG},
            'note':'routine_run notices carry no timestamp so they are absent from turns_with_timestamp_by_type and from hour/weekday grids; their totals are in per_agent_totals'},
 'hour_weekday_et':{'weekday_order':WD,'hours':list(range(24)),'all_timestamped_turns':hw_all,'user_direct_turns':hw_dir,
   'per_agent_hour_all_turns':hour_by_agent,
   'message_6h_bins_by_agent_day':{'bins':['00-06','06-12','12-18','18-24'],'data':bins6,'note':'SearchTranscripts-based message counts; windows after the collection time on 2026-11-28 are empty'}},
 'topics':topics,
 'topic_edges_same_message':edges,
 'topic_edges_same_agent':ae,
 'topic_method':'keyword lexicon matched against message text locally; only counts and generic labels are stored. count excludes routine-run notices (reported separately as routine_run_count).',
 'subscription_usage':sub,
 'unavailable':['sessions as a distinct unit','4chan own transcript','deleted bots/group chats/other people\'s bots','timestamps for routine-run notices (hour/weekday for routines)','usage amounts for earlier periods (only shares)','per-message topic labels from the platform (topics are derived by keyword matching)']
}
out_path=usage_out_path()
os.makedirs(os.path.dirname(out_path) or '.', exist_ok=True)
json.dump(out,open(out_path,'w'),indent=1)
print(len(json.dumps(out)))
print(out['totals'],out['routine_vs_direct']['user_direct'])
print([ (t['label'],t['count'],t['routine_run_count']) for t in topics])
print(len(edges),len(ae))
