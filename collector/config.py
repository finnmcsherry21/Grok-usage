"""Hand-maintained config for build_dataset.py. Labels here are generic on purpose (public repo)."""
# Request types each bot is meant for (misrouting heuristic). Top G is the generalist lead.
ALWAYS_OK={'bot_admin','scheduling_reminders','other'}
SPECIALTY={
 'The Wolf':{'finance_trading','build_code','research_question','data_stats'},
 'Starlinker':{'build_code','research_question','data_stats'},
 'Top G':None,   # None = anything
 'Santa':{'shopping_gifts','build_code','research_question'},
 'JAWS LUVR':{'build_code','email_messaging','research_question'},
 'Travel Agent':{'travel','research_question'},
 'Basketballer':{'sports','finance_trading','research_question'},
 '206 Tracker':{'data_stats','research_question'},
 'Mechatronics':{'build_code','research_question'},
}
ALIASES={'Top G':['General'],'The Wolf':['Trader Bot'],'Basketballer':['Sports Bot']}
# Box-only projects (folder on the shared box -> generic public label, owning bot, status rule)
# Box folder -> (generic public label, owning bot, status). Folder names can be personal, so the
# mapping lives in PRIVATE/box_projects.json on the box, not in the repo. Format: {"folder": [label|null, bot, status]}
import json as _j, os as _o
_p=_o.environ.get('GU_PRIVATE','/workspace/grok-usage-data/private_scratch/')+'box_projects.json'
BOX_PROJECTS={k:tuple(v) for k,v in _j.load(open(_p)).items()} if _o.path.exists(_p) else {}
# Public repos created before Grok Bot existed for this user (not bot projects)
PRE_BOT_REPOS={'Machine-Learning-Machine-Vision---ME-4452-Cal-Poly-SLO','Mechatronics-II-Romi-Code'}
# Facts about 4chan (its own transcript is not readable from any bot; these come from the
# 4chan chat itself and must be updated by hand by whoever runs the refresh from 4chan).
FOURCHAN_KNOWN={
 'finn_messages_lower_bound':143,  # message ids t0u..t142u seen as of 2026-12-26
 'cloud_agent_launches_known':['finnmcsherry21/Grok-usage','finnmcsherry21/plane-window-view','finnmcsherry21/starlinker','finnmcsherry21/fraternity-family-tree','finnmcsherry21/family-tree','(private repo)'],
 'routines_known':[{'label':'usage data refresh','frequency':'weekly','status':'active'},
                   {'label':'agent web playbook refresh','frequency':'monthly','status':'active'},
                   {'label':'family tree yearly deep dive','frequency':'yearly','status':'active'},
                   {'label':'family tree prompt draft','frequency':'once','status':'paused'},
                   {'label':'privacy opt-out scan','frequency':'unknown','status':'deleted'}],
}
