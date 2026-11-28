"""Aggregate private feature records into the PUBLIC dataset (counts, shares, labels only).
Idempotent: recomputes everything from PRIVATE inputs; week-keyed tables keep rows for weeks
that are no longer recomputable (append-only history) and replace weeks that are."""
import json,csv,os,re,glob,datetime,collections,statistics,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from config import *
PRIVATE=os.environ.get('GU_PRIVATE','/workspace/grok-usage-data/private_scratch/')
OUT=os.environ.get('GU_OUT','/workspace/grok-usage-data/dataset/')
COLL=os.path.dirname(os.path.abspath(__file__))
os.makedirs(OUT+'budget',exist_ok=True)
E=[json.loads(l) for l in open(PRIVATE+'events.jsonl')]
META=json.load(open(PRIVATE+'_meta.json'))
ROUT=json.load(open(PRIVATE+'routines.json')); TASKS=json.load(open(PRIVATE+'tasks.json')); CLOUD=json.load(open(PRIVATE+'cloud.json'))
GH=json.load(open(PRIVATE+'github.json'))
SUBS=sorted(glob.glob(COLL+'/inputs/subscription_*.json')); SUB=json.load(open(SUBS[-1]))
AG=list(META)
def dt(s): return datetime.datetime.fromisoformat(s) if s else None
def week(d): y,w,_=d.isocalendar(); return f'{y}-W{w:02d}'
def pct(s):
    s=str(s).strip(); return 0.5 if s.startswith('<') else float(s.rstrip('%') or 0)
def wcsv(name,rows,cols):
    with open(OUT+name,'w',newline='') as f:
        w=csv.DictWriter(f,fieldnames=cols); w.writeheader(); [w.writerow({c:r.get(c,'') for c in cols}) for r in rows]
def merge_weekly(name,rows,cols,key=('iso_week',)):
    """keep old rows whose week is not recomputed now"""
    p=OUT+name; new_weeks={r[key[0]] for r in rows}
    if os.path.exists(p):
        old=[r for r in csv.DictReader(open(p)) if r[key[0]] not in new_weeks]; rows=old+rows
    rows.sort(key=lambda r:tuple(str(r.get(k,'')) for k in key)+tuple(str(r.get(c,'')) for c in cols[1:2]))
    wcsv(name,rows,cols)
NOW=datetime.datetime.now()
# ---------- messages_daily / messages_weekly ----------
COLS=['finn_messages','bot_messages_to_finn','bot_to_bot_in','bot_to_bot_out','routine_runs','background_completions','delegations_started','system_prompts']
KMAP={'user_direct':'finn_messages','send_to_user':'bot_messages_to_finn','bot_to_bot':'bot_to_bot_in','send_to_agent':'bot_to_bot_out','routine_run':'routine_runs','background_task':'background_completions','delegation':'delegations_started','system':'system_prompts'}
daily=collections.defaultdict(collections.Counter); weekly=collections.defaultdict(collections.Counter)
for e in E:
    t=dt(e.get('ts'))
    if not t: continue
    daily[(t.date().isoformat(),e['agent'])][KMAP[e['kind']]]+=1
    weekly[(week(t),e['agent'])][KMAP[e['kind']]]+=1
rows=[dict(date=d,agent=a,**{c:daily[(d,a)][c] for c in COLS}) for d,a in sorted(daily)]
wcsv('messages_daily.csv',rows,['date','agent']+COLS)
rows=[dict(iso_week=w,agent=a,**{c:weekly[(w,a)][c] for c in COLS}) for w,a in sorted(weekly)]
merge_weekly('messages_weekly.csv',rows,['iso_week','agent']+COLS)
# ---------- hour x weekday ----------
WD=['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
hw=collections.Counter(); hwa=collections.Counter()
for e in E:
    if e.get('tsq')!='exact': continue
    t=dt(e['ts']); hwa[(t.weekday(),t.hour)]+=1
    if e['kind']=='user_direct': hw[(t.weekday(),t.hour)]+=1
wcsv('hour_weekday.csv',[{'weekday':WD[d],'hour_et':h,'finn_messages':hw[(d,h)],'all_timestamped_turns':hwa[(d,h)]} for d in range(7) for h in range(24)],['weekday','hour_et','finn_messages','all_timestamped_turns'])
# ---------- turn types ----------
tt=collections.Counter((e['agent'],e['kind']) for e in E if e['kind'] in('user_direct','routine_run','bot_to_bot','background_task','system'))
wcsv('turn_types.csv',[{'agent':a,'turn_type':k,'count':tt[(a,k)]} for a in AG for k in ('user_direct','routine_run','bot_to_bot','background_task','system')],['agent','turn_type','count'])
# ---------- topic_trends ----------
tw=collections.defaultdict(collections.Counter); twa=collections.defaultdict(lambda:collections.defaultdict(set)); tot_w=collections.Counter()
for e in E:
    if e['kind'] in('system','routine_run') or not e.get('ts'): continue
    w=week(dt(e['ts']))
    for k in e.get('topics',[]): tw[w][k]+=1; twa[w][k].add(e['agent']); tot_w[w]+=1
rows=[]; weeks=sorted(tw); prev=None
for w in weeks:
    for k,c in tw[w].most_common():
        sh=round(100*c/tot_w[w],1); p=round(100*tw[prev][k]/tot_w[prev],1) if prev else ''
        rows.append({'iso_week':w,'topic':k,'mentions':c,'share_pct':sh,'agents':len(twa[w][k]),'change_vs_prev_week_pp':(round(sh-p,1) if prev else '')})
    prev=w
merge_weekly('topic_trends.csv',rows,['iso_week','topic','mentions','share_pct','agents','change_vs_prev_week_pp'])
shift={}
for i,w in enumerate(weeks):
    top=[k for k,_ in tw[w].most_common(5)]
    d={'top5':top}
    if i:
        p=weeks[i-1]; d['new_topics']=sorted(set(tw[w])-set(tw[p])); d['dropped_topics']=sorted(set(tw[p])-set(tw[w]))
        ch={k:100*tw[w][k]/tot_w[w]-100*tw[p][k]/tot_w[p] for k in set(tw[w])|set(tw[p])}
        d['risers']=[k for k,v in sorted(ch.items(),key=lambda x:-x[1])[:3]]; d['fallers']=[k for k,v in sorted(ch.items(),key=lambda x:x[1])[:3]]
    shift[w]=d
json.dump(shift,open(OUT+'topic_shift.json','w'),indent=1)
# ---------- request_types ----------
U=[e for e in E if e['kind']=='user_direct' and not e.get('widget_answer')]
rp=collections.Counter((e['agent'],e['req_primary']) for e in U); ra=collections.Counter((e['agent'],t) for e in U for t in e['req_types'])
RT=sorted({t for _,t in ra})
wcsv('request_types.csv',[{'agent':a,'request_type':t,'primary_count':rp[(a,t)],'any_count':ra[(a,t)]} for a in AG for t in RT if ra[(a,t)]],['agent','request_type','primary_count','any_count'])
# ---------- routines ----------
runs=collections.Counter((e['agent'],e['routine']) for e in E if e['kind']=='routine_run')
sh30={(a,l):s for a,l,s,_ in SUB['last_30_days']['by_bot_routine']}; st30={(a,l):x for a,l,_,x in SUB['last_30_days']['by_bot_routine']}
rows=[]; seen=set()
from extract import cron_freq
for a,v in ROUT.items():
    for rid,r in v.items():
        if not r.get('schedule') and all(x['action']=='get' for x in r['events']): continue
        l=r['label']; seen.add((a,l))
        status='deleted' if r['deleted'] else ('paused' if r['paused'] else 'active')
        tz=(re.match(r'CRON_TZ=(\S+)',r['schedule'] or '') or [None,'UTC/default'])[1]
        rows.append({'agent':a,'routine':l,'frequency':cron_freq(r['schedule']) if not str(r['schedule']).startswith('@every') else 'every '+r['schedule'][7:],'schedule_tz':tz,'timing':r.get('timing') or '','status':status,'config_changes':sum(1 for x in r['events'] if x['action'] not in('get',)),'runs_observed_in_transcript':runs[(a,l)],'usage_share_30d':sh30.get((a,l),''),'reported_cadence':st30.get((a,l),''),'source':'transcript'})
for (a,l),n in runs.items():
    if (a,l) not in seen: rows.append({'agent':a,'routine':l,'runs_observed_in_transcript':n,'status':'unknown','source':'transcript (runs only)'})
for r in FOURCHAN_KNOWN['routines_known']: rows.append(dict(agent='4chan',routine=r['label'],frequency=r['frequency'],status=r['status'],source='4chan chat (manual)'))
wcsv('routines.csv',rows,['agent','routine','frequency','schedule_tz','timing','status','config_changes','runs_observed_in_transcript','usage_share_30d','reported_cadence','source'])
# ---------- usage_shares ----------
rows=[]
for b,d in SUB['last_30_days']['by_bot_activity'].items():
    for k,v in d.items(): rows.append({'snapshot':SUB['snapshot_et'][:10],'period':'last_30_days','bot':b,'activity':k,'share':v,'share_num':pct(v)})
for b,v in SUB['this_week']['by_bot'].items(): rows.append({'snapshot':SUB['snapshot_et'][:10],'period':'this_week','bot':b,'activity':'total','share':v,'share_num':pct(v)})
for k,v in SUB['this_week']['by_activity'].items(): rows.append({'snapshot':SUB['snapshot_et'][:10],'period':'this_week','bot':'ALL','activity':k,'share':v,'share_num':pct(v)})
wcsv('usage_shares.csv',rows,['snapshot','period','bot','activity','share','share_num'])
sub_pub={k:SUB[k] for k in SUB if k not in('last_30_days','this_week')}; sub_pub['by_day_activity_utc_30d']=SUB['last_30_days']['by_day_activity_utc']; sub_pub['this_week_by_routine']=SUB['this_week']['by_routine']
json.dump(sub_pub,open(OUT+'subscription_snapshot.json','w'),indent=1)
# ---------- outcomes ----------
def med(x): return round(statistics.median(x),1) if x else ''
deleg_lat=collections.defaultdict(list)
byag=collections.defaultdict(list)
for e in E: byag[e['agent']].append(e)
for a,L in byag.items():
    for j,e in enumerate(L):
        if e['kind']=='delegation' and e.get('ts'):
            for f in L[j+1:]:
                if f['kind']=='background_task' and f.get('tsq')=='exact':
                    m=(dt(f['ts'])-dt(e['ts'])).total_seconds()/60
                    if m>=0: deleg_lat[a].append(m)
                    break
task_lat=collections.defaultdict(list)
for t in TASKS:
    if t.get('created') and t.get('done_ts') and not t.get('created_unseen'):
        m=(dt(t['done_ts'])-dt(t['created'])).total_seconds()/60
        if m>=0: task_lat[t['agent']].append(m)
def reopened(h):
    seen=False
    for x in h:
        if x in('done','for-review'): seen=True
        elif x=='queued' and seen: return True
    return False
dism=collections.Counter(e['agent'] for e in E if e.get('dismissed_question'))
rows=[]
for a in AG:
    u=[e for e in U if e['agent']==a]; ts=[t for t in TASKS if t['agent']==a]
    rows.append({'agent':a,'finn_requests':len(u),'corrections':sum(e['correction'] for e in u),'thats_wrong':sum(e['thats_wrong'] for e in u),
     'retry_after_connection_fix':sum(e.get('retry_friction',False) for e in u),'re_asks':sum(e['re_ask'] for e in u),'status_checks':sum(e['status_check'] for e in u),
     'bot_questions_dismissed':dism[a],'tasks_tracked':len(ts),'tasks_done':sum(t['status']=='done' for t in ts),'tasks_for_review':sum(t['status']=='for-review' for t in ts),
     'tasks_open':sum(t['status']=='queued' for t in ts),'tasks_canceled':sum(t['status']=='canceled' for t in ts),
     'tasks_reopened':sum(1 for t in ts if reopened(t['history'])),
     'median_minutes_task_to_done':med(task_lat[a]),'median_minutes_delegation_to_result':med(deleg_lat[a]),'delegations_measured':len(deleg_lat[a])})
alld=[m for v in deleg_lat.values() for m in v]; allt=[m for v in task_lat.values() for m in v]
tot={'agent':'ALL'}
for k in rows[0]:
    if k!='agent' and not k.startswith('median'): tot[k]=sum(r[k] for r in rows)
tot['median_minutes_task_to_done']=med(allt); tot['median_minutes_delegation_to_result']=med(alld)
rows.append(tot)
wcsv('outcomes.csv',rows,list(rows[0].keys()))
# ---------- projects / cloud_runs / PRs ----------
rows=[]
for r in GH['repos']:
    pre=r['name'] in PRE_BOT_REPOS
    status='pre-Grok-Bot coursework' if pre else ('shipped (GitHub Pages live)' if r['has_pages'] else ('in progress' if r['commits']<=1 else 'shipped (code published)'))
    rows.append({'project':r['name'],'kind':'public GitHub repo','created':r['created_at'][:10],'last_push':r['pushed_at'][:10],'commits':r['commits'],'pages_live':r['has_pages'],'prs_total':len(r['prs']),'prs_merged':sum(p['merged'] for p in r['prs']),'prs_open':sum(p['state']=='open' for p in r['prs']),'prs_closed_unmerged':sum(p['state']=='closed' and not p['merged'] for p in r['prs']),'status':status})
for d,(lab,owner,st) in BOX_PROJECTS.items():
    if lab and os.path.isdir('/workspace/'+d): rows.append({'project':lab,'kind':'box-only project ('+owner+')','status':st})
for d in sorted(os.listdir('/workspace')):
    if os.path.isdir('/workspace/'+d) and d not in BOX_PROJECTS and not d.startswith('.') and d not in('uploads','screenshots','browser-cdp','agent-tools'): rows.append({'project':'unlabeled box project','kind':'box-only project','status':'unknown (add to config.BOX_PROJECTS)'})
wcsv('projects.csv',rows,['project','kind','created','last_push','commits','pages_live','prs_total','prs_merged','prs_open','prs_closed_unmerged','status'])
cr=collections.defaultdict(collections.Counter)
for c in CLOUD:
    k=c['action'] if c['action']!='launch' else ('launch_ok' if c['ok'] else 'launch_failed'); cr[c['agent']][k]+=1
rows=[{'agent':a,'launches_ok':v['launch_ok'],'launches_failed':v['launch_failed'],'follow_up_replies':v['reply'],'status_checks':v['get']+v['list'],'cancels':v['cancel'],'source':'transcript'} for a,v in cr.items()]
rows.append({'agent':'4chan','launches_ok':len(FOURCHAN_KNOWN['cloud_agent_launches_known']),'source':'4chan chat (manual, lower bound)'})
prs=[p for r in GH['repos'] for p in r['prs']]
wcsv('cloud_runs.csv',rows,['agent','launches_ok','launches_failed','follow_up_replies','status_checks','cancels','source'])
json.dump({'snapshot':NOW.isoformat(timespec='minutes'),'prs_total':len(prs),'merged':sum(p['merged'] for p in prs),'open':sum(p['state']=='open' for p in prs),'closed_unmerged':sum(p['state']=='closed' and not p['merged'] for p in prs)},open(OUT+'pull_requests.json','w'),indent=1)
# ---------- misroutes / overlap ----------
rows=[]
for a in AG:
    u=[e for e in U if e['agent']==a]; sp=SPECIALTY.get(a)
    out=[e['req_primary'] for e in u if sp is not None and e['req_primary'] not in sp and e['req_primary'] not in ALWAYS_OK]
    rows.append({'agent':a,'record_type':'out_of_specialty_asks','finn_requests':len(u),'count':len(out),'share_pct':round(100*len(out)/len(u),1) if u else 0,'detail':';'.join(f'{k}:{v}' for k,v in collections.Counter(out).most_common())})
pair=collections.Counter(); rel=collections.Counter()
for e in E:
    if e['kind']=='bot_to_bot': pair[(e['sender'],e['agent'])]+=1; rel[(e['sender'],e['agent'])]+=e.get('relays_finn',False)
for (s,r),n in pair.most_common(): rows.append({'agent':r,'record_type':'bot_to_bot_received','from_agent':s,'count':n,'relayed_finn_requests':rel[(s,r)]})
outp=collections.Counter((e['agent'],e['target']) for e in E if e['kind']=='send_to_agent')
for (s,r),n in outp.most_common():
    if r in('4chan','other/unreadable bot','deleted bot'): rows.append({'agent':r,'record_type':'bot_to_bot_sent_to_unreadable','from_agent':s,'count':n})
wcsv('misroutes.csv',rows,['agent','record_type','from_agent','finn_requests','count','share_pct','relayed_finn_requests','detail'])
# ---------- budget ----------
BUDGET={'The Wolf':25,'Starlinker':15,'Top G':15,'4chan':15,'Travel Agent':8,'Santa':7,'JAWS LUVR':5,'Mechatronics':4,'Basketballer':3,'206 Tracker':2,'reserve':1}
bp=OUT+'budget/budget.csv'
if not os.path.exists(bp):
    wcsv('budget/budget.csv',[{'agent':a,'budget_share_pct':v,'note':'seasonal' if a=='Santa' else ''} for a,v in BUDGET.items()],['agent','budget_share_pct','note'])
BUD={r['agent']:float(r['budget_share_pct']) for r in csv.DictReader(open(bp))}
act=[]
tw_=SUB['this_week']; wk=week(dt(SUB['snapshot_et']).replace(tzinfo=None))
for b,v in tw_['by_bot'].items(): act.append({'iso_week':wk,'agent':b,'actual_share_pct':pct(v),'reported':v,'source':'CheckSubscriptionUsage this_week (snapshot '+SUB['snapshot_et'][:10]+')'})
# transcript proxy: share of non-system events per week (excludes 4chan)
for w in sorted({k[0] for k in weekly}):
    tot_e=sum(sum(weekly[(w,a)].values())-weekly[(w,a)]['system_prompts'] for a in AG)
    for a in AG:
        n=sum(weekly[(w,a)].values())-weekly[(w,a)]['system_prompts']
        if n: act.append({'iso_week':w,'agent':a,'actual_share_pct':round(100*n/tot_e,1),'reported':'','source':'transcript event share (proxy; 4chan excluded)'})
p=OUT+'budget/actuals.csv'
keys={(r['iso_week'],r['source'][:20]) for r in act}
if os.path.exists(p): act=[r for r in csv.DictReader(open(p)) if (r['iso_week'],r['source'][:20]) not in keys]+act
act.sort(key=lambda r:(r['iso_week'],r['source'],r['agent']))
wcsv('budget/actuals.csv',act,['iso_week','agent','actual_share_pct','reported','source'])
# ---------- importance ----------
days=collections.defaultdict(set)
for e in E:
    if e.get('ts') and e['kind'] in('user_direct','send_to_user','routine_run'): days[e['agent']].add(e['ts'][:10])
acted=collections.Counter()
for a,L in byag.items():
    last_bot=False
    for e in L:
        if e['kind']=='send_to_user': last_bot=True
        elif e['kind']=='user_direct':
            if last_bot and not e['correction']: acted[a]+=1
            last_bot=False
direct=collections.Counter(e['agent'] for e in U)
def norm(c,a): m=max(c.values()) if c else 0; return c.get(a,0)/m if m else 0
dcount={a:len(days[a]) for a in AG}
imp={}
for a in AG:
    s=100*(0.3*norm(dcount,a)+0.4*norm(direct,a)+0.3*norm(acted,a))
    imp[a]={'score':round(s,1),'active_days':dcount[a],'finn_direct_asks':direct[a],'outputs_acted_on':acted[a]}
json.dump({'formula':'score = 100 * (0.3 * active_days/max_active_days + 0.4 * finn_direct_asks/max_finn_direct_asks + 0.3 * outputs_acted_on/max_outputs_acted_on). active_days = distinct ET days with a Finn message, bot message to Finn, or routine run. finn_direct_asks = Finn-typed turns (widget answers excluded). outputs_acted_on = Finn turns that directly follow a bot message to Finn and are not corrections (he engaged with the output). 4chan not scored (transcript unreadable).',
 'computed':NOW.isoformat(timespec='minutes'),'agents':dict(sorted(imp.items(),key=lambda x:-x[1]['score']))},open(OUT+'importance.json','w'),indent=1)
# ---------- budget vs actual SVG ----------
names=list(BUDGET); W=760; rowh=26; H=70+rowh*len(names)
actmap={r['agent']:float(r['actual_share_pct']) for r in act if r['iso_week']==wk and r['source'].startswith('CheckSub')}
mx=max(max(BUDGET.values()),max(actmap.values() or [0]))
sx=lambda v:v/mx*(W-260)
svg=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" font-family="sans-serif" font-size="12"><rect width="100%" height="100%" fill="#0d1117"/>',
     f'<text x="10" y="22" fill="#e6edf3" font-size="15">Grok Bot usage: budget vs actual share, {wk}</text>',
     '<rect x="10" y="34" width="12" height="10" fill="#30363d" stroke="#8b949e"/><text x="26" y="43" fill="#c9d1d9">budget %</text><rect x="100" y="34" width="12" height="10" fill="#58a6ff"/><text x="116" y="43" fill="#c9d1d9">actual % (CheckSubscriptionUsage this week)</text>']
for i,a in enumerate(names):
    y=60+i*rowh; b=BUDGET[a]; v=actmap.get(a,0)
    col='#f85149' if v>b*1.2 else '#58a6ff'
    svg+= [f'<text x="10" y="{y+14}" fill="#c9d1d9">{a}</text>',f'<rect x="130" y="{y}" width="{sx(b):.1f}" height="18" fill="#30363d" stroke="#8b949e"/>',
           f'<rect x="130" y="{y+5}" width="{sx(v):.1f}" height="8" fill="{col}"/>',f'<text x="{140+sx(max(b,v)):.1f}" y="{y+14}" fill="#8b949e">{v:g} / {b:g}</text>']
svg.append('</svg>'); open(OUT+'budget/budget_vs_actual.svg','w').write('\n'.join(svg))
# ---------- coverage ----------
tss=[dt(e['ts']) for e in E if e.get('ts')]
json.dump({'generated_et':NOW.isoformat(timespec='minutes'),'first_event_et':min(tss).isoformat(),'last_event_et':max(tss).isoformat(),
 'agents_read':{a:{'transcript_entries':META[a]['entries'],'aliases':ALIASES.get(a,[])} for a in AG},
 'not_readable':['4chan (the collecting bot; its own transcript is not readable from any bot)','deleted bots, group chats, other people\'s bots'],
 'timestamp_quality':dict(collections.Counter(e.get('tsq') for e in E)),'events':len(E)},open(OUT+'coverage.json','w'),indent=1)
print('ok',len(E))
