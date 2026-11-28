import re
from analyze import *
STRIP=[r'<memory_context>.*?</memory_context>',r'<agent_profile_update>.*?</agent_profile_update>',r'<teammates>.*?</teammates>',r'Teammates you can message right now:.*?</teammates>',r'<available_subagent_models>.*?</available_subagent_models>',r'<timestamp>[^<]*</timestamp>']
def clean(t):
    for p in STRIP: t=re.sub(p,' ',t,flags=re.S)
    return t.strip()
def classify(t):
    c=clean(t)
    c=re.sub(r'^<user_query>\s*','',c)
    if c.startswith("Automation '"):
        m=re.match(r"Automation '([^']*)' completed",c)
        return 'routine_run',(m.group(1) if m else None)
    h=c[:160]
    if '[agent]' in h: return 'bot_to_bot',None
    if '[A background task just completed]' in h: return 'background_task',None
    if re.search(r'\[t\d+u\]',h) or h.startswith('[Answering your question') or h.startswith('[Image]') or 'The user securely provided' in h: return 'user_direct',None
    if h.startswith('[GROK_BOT_HIDDEN_PROMPT]') or h.startswith('[first run]') or h.startswith('Since your last turn') or h.startswith('You asked the user') or h.startswith('Your previous turn'): return 'system',None
    if not c: return 'system',None
    return 'other',None
def ts_of(t):
    m=TS.search(t)
    if not m: return None
    mon,d,y,h,mi,ap,off=m.groups()
    import datetime
    h=int(h)%12+(12 if ap=='PM' else 0)
    months={'Jan':1,'Feb':2,'Mar':3,'Apr':4,'May':5,'Jun':6,'Jul':7,'Aug':8,'Sep':9,'Oct':10,'Nov':11,'Dec':12}
    return datetime.datetime(int(y),months[mon[:3]],int(d),h,int(mi)),int(off)
if __name__=='__main__':
    import collections
    E_=entries()
    tc=collections.defaultdict(collections.Counter); rn=collections.defaultdict(collections.Counter); oth=collections.Counter(); offs=collections.Counter()
    for k,v in E_.items():
        for e in v:
            if e['role']!='user': continue
            t=text_of(e); ty,nm=classify(t); tc[k][ty]+=1
            if nm: rn[k][nm]+=1
            if ty=='other': oth[re.sub(r'\s+',' ',clean(t)[:50])]+=1
            x=ts_of(t)
            if x: offs[x[1]]+=1
    for k in tc: print(k,dict(tc[k]))
    for k in rn: print(k,dict(rn[k]))
    print(offs); print('other', sum(oth.values()))
