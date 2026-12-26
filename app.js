'use strict';
// RetireEarly site V4. Public status and tool metadata are plaintext; research data is
// AES-256-GCM ciphertext of gzip-compressed JSON, decrypted only in this page.
const $=id=>document.getElementById(id);
const num=x=>typeof x==='number'&&Number.isFinite(x);
const fmt=x=>num(x)?x.toLocaleString('en-US',{maximumFractionDigits:2}):'—';
const pct=x=>num(x)?(x*100).toFixed(2)+'%':'—';
const dt=x=>num(x)?new Date(x*1000).toLocaleString('he-IL'):'—';
const iso=x=>{const t=typeof x==='string'?Date.parse(x):NaN;return Number.isFinite(t)?new Date(t).toLocaleString('he-IL'):'—';};
const minutesAgo=x=>{const t=typeof x==='string'?Date.parse(x):NaN;return Number.isFinite(t)?Math.max(0,Math.round((Date.now()-t)/60000)):null;};
const MAX_CIPHERTEXT=3000000,MAX_PLAINTEXT=20000000,MAX_FILE=5000000,STALE_MINUTES=45;

// Null-safe so a cached older index.html (Pages caches ~10 minutes) cannot break a newer app.js.
function setText(id,value){const e=$(id);if(e)e.textContent=value??'—';}
function span(text,className){const s=document.createElement('span');s.textContent=text;if(className)s.className=className;return s;}
function link(href,label){const a=document.createElement('a');a.href=href;a.textContent=label;a.target='_blank';a.rel='noopener noreferrer';return a;}
function table(id,rows,mapper){
 const root=$(id);if(!root)return;root.replaceChildren();
 for(const row of rows){const tr=document.createElement('tr');for(const value of mapper(row)){const td=document.createElement('td');if(value instanceof Node)td.append(value);else td.textContent=value??'—';tr.append(td);}root.append(tr);}
 if(!rows.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=root.closest('table').querySelectorAll('thead th').length||1;td.textContent='אין רשומות זמינות';tr.append(td);root.append(tr);}
}

const ENGINES={recommendation_tracking:'מעקב המלצות',charts:'גרפי מניות',advanced:'מחקר מתקדם',upstream:'כלי המקור',free:'כלים חינמיים',offline:'סקירה לא מקוונת',
 risk_guards:'בקרת סיכון',skills:'מצב 74 הכלים',performance_reports:'דוחות ביצועים',seal:'הצפנה',website:'פרסום האתר'};
const BOT_ENGINES={daily_research:'מחקר יומי',forward:'תצפיות צל',automatic_scan:'סריקה אוטומטית',manual_scan:'סריקה לפי דרישה',news:'חדשות',
 penny:'Penny',virtual:'תיק מדומה',tracking:'מעקב המלצות',market_gate:'שער שוק'};
const BOT_STATES={complete:['הושלם','good'],partial:['חלקי','sev-warning'],failed:['נכשל','bad'],never:['טרם רץ','muted'],unavailable:['מסד הנתונים לא זמין','bad'],
 open:['פתוח','good'],closed:['סגור',''],shadow_only:['תצפית צל בלבד',''],proposed:['נשלחה הצעה',''],daily_notice:['נשלחה תזכורת יומית',''],
 approved:['הצעה אושרה','good'],declined:['הצעה נדחתה',''],expired:['הצעה פגה',''],filled:['הצעה מולאה','good'],unfilled:['הצעה לא מולאה','']};
function engineState(v){
 if(typeof v!=='string')return ['—',''];
 if(v==='completed')return ['הושלם','good'];
 if(v==='failed')return ['נכשל','bad'];
 if(v==='timeout')return ['חרג מזמן הריצה','bad'];
 if(v.startsWith('published_verified_'))return ['פורסם ואומת ב־GitHub Pages ('+v.slice(19,26)+')','good'];
 if(v.startsWith('pushed_pages_pending_'))return ['נדחף; GitHub Pages טרם התעדכן ('+v.slice(21,28)+')',''];
 if(v==='publication_conflict')return ['התנגשות: עדכון זר בענף האתר, נדרשת בדיקה','bad'];
 if(v==='publication_failed')return ['הפרסום נכשל','bad'];
 if(v==='blocked_missing_website_token')return ['חסום: שיטת הפרסום הישנה','bad'];
 if(v==='skipped')return ['דולג','muted'];
 return BOT_STATES[v]||[v,''];
}
function scanText(s,kind){
 if(!s||typeof s!=='object')return 'אין נתונים';
 const parts=[iso(s.last_at)];
 if(kind==='automatic')parts.push('כיסוי '+fmt(s.coverage),'מועמדות '+fmt(s.candidates));
 else parts.push('כיסוי '+fmt(s.coverage)+' / '+fmt(s.universe),'התאמות '+fmt(s.matched));
 return parts.join(' | ');
}
function renderStatus(s){
 if(!s||s.schema!==1||typeof s.site_version!=='string')throw Error('status schema');
 const age=minutesAgo(s.published_at),late=age===null||age>STALE_MINUTES;
 setText('sync-published',iso(s.published_at)+(age===null?'':' (לפני '+age+' דק׳)'));
 $('sync-published').className='metric '+(late?'bad':'good');
 setText('sync-meta',late?'הפרסום האחרון ישן מ־'+STALE_MINUTES+' דקות. ייתכן שה־Pi אינו מעדכן; בדקו בבוט.':'האתר מתעדכן מה־Pi כל 30 דקות. מצב זה ציבורי ואינו כולל מניות, מחירים או מפתחות.');
 setText('sync-snapshot',iso(s.snapshot_created_at));
 setText('sync-automatic',scanText(s.scans?.automatic,'automatic'));
 setText('sync-manual',scanText(s.scans?.manual,'manual'));
 const engines=Object.entries(s.pipeline?.engines||{}).map(([k,v])=>[ENGINES[k]||k,v,'ריצה '+iso(s.pipeline?.started_at)+' – '+iso(s.pipeline?.finished_at)]);
 engines.push(['פרסום קודם',s.publication?.previous_result,iso(s.publication?.previous_at)]);
 for(const [k,v] of Object.entries(s.bot_engines&&typeof s.bot_engines==='object'?s.bot_engines:{}))
  engines.push(['בוט: '+(BOT_ENGINES[k]||k),v?.state,[v?.last_at?'אחרון '+iso(v.last_at):'',v?.session?'יום מסחר '+v.session:''].filter(Boolean).join(' | ')||'—']);
 table('sync-engines',engines,([name,v,note])=>{const [label,cls]=engineState(v);return [name,span(label,cls),note];});
 const gaps=s.data_gaps||{};
 setText('sync-release','גרסה מותקנת: '+(s.release||'לא ידועה')+(typeof s.commit==='string'?' | '+s.commit.slice(0,7):'')+' | אתר '+s.site_version+' | פערי נתונים: '+fmt(gaps.total)+' (שגיאות: '+fmt(gaps.errors)+')');
 const list=$('sync-schedule');list.replaceChildren();
 for(const line of Object.values(s.schedule||{})){const li=document.createElement('li');li.textContent=line;list.append(li);}
}

let tools=null;
function renderTools(){
 if(!tools)return;
 const filter=$('tool-filter').value,query=$('tool-search').value.trim().toLowerCase();
 for(const card of $('tool-categories').children)card.setAttribute('aria-pressed',String(card.dataset.category===filter));
 const rows=tools.skills.filter(v=>(!filter||v.category===filter)&&(!query||v.id.includes(query)));
 table('tool-rows',rows,v=>{
  const source=typeof tools.source==='string'&&tools.source.startsWith('https://github.com/tradermonty/claude-trading-skills/')?link(tools.source+'/'+v.source_path,v.id):v.id;
  const notes=[v.reason,v.service&&'שירות: '+v.service,v.unlocks&&'יאפשר: '+v.unlocks,v.free_path&&'מסלול חינמי: '+v.free_path,v.selection_rule].filter(Boolean).join(' | ');
  return [source,span(tools.categories[v.category]?.label||v.category,'chip cat-'+v.category),tools.roles[v.role]||'—',
   tools.states[v.runtime_state]||v.runtime_state,iso(v.evidence_at),notes||'—',(v.required_env||[]).join(', ')||'—'];
 });
}
function setupTools(d){
 if(!d||d.schema!==2||!Array.isArray(d.skills)||d.skills.length!==74||!d.categories)throw Error('skills schema');
 const first=!tools;tools=d;
 setText('tools-meta','מצב ריצה נבדק: '+iso(d.evidence_created_at)+' | נוצר: '+iso(d.generated_at)+(d.evidence_verified?'':' | אין ראיות ריצה תקפות: אף כלי אינו מסומן פעיל')+' | מקור מקובע '+String(d.commit).slice(0,7));
 const cards=$('tool-categories');cards.replaceChildren();
 for(const [key,c] of Object.entries(d.categories)){
  const b=document.createElement('button');b.type='button';b.className='panel card';b.dataset.category=key;
  const label=span(c.label,'chip cat-'+key),count=document.createElement('div');count.className='metric';count.textContent=fmt(c.count);
  const text=document.createElement('div');text.className='label';text.textContent=c.description;
  b.append(label,count,text);b.addEventListener('click',()=>{$('tool-filter').value=$('tool-filter').value===key?'':key;renderTools();});
  cards.append(b);
 }
 const rules=$('tool-rules');rules.replaceChildren();
 for(const r of d.rules||[]){const li=document.createElement('li');li.textContent=r;rules.append(li);}
 if(first){const select=$('tool-filter');for(const [key,c] of Object.entries(d.categories)){const o=document.createElement('option');o.value=key;o.textContent=c.label;select.append(o);}}
 renderTools();
}
async function getJSON(name){
 const res=await fetch(name+'?t='+Date.now(),{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
 if(!res.ok)throw Error(name+' '+res.status);
 return res.json();
}
async function loadPublic(){
 try{renderStatus(await getJSON('status.json'));}catch{setText('sync-meta','מצב הפרסום אינו זמין כרגע.');}
 try{setupTools(await getJSON('skills.json'));}catch{setText('tools-meta','מצב הכלים אינו זמין כרגע.');}
}

const GAP_AREAS={pipeline:'ריצת עדכון',advanced:'מחקר מתקדם',upstream_runtime:'כלי המקור',free_runtime:'כלים חינמיים',skills_status:'מצב הכלים',
 offline_review:'סקירה לא מקוונת',risk_guards:'בקרת סיכון',daily:'מחקר יומי',manual:'סריקה לפי דרישה',automatic:'סריקה אוטומטית',portfolio:'תיק מדומה',
 selection_gate:'שער בחירה',provider:'ספק נתונים',fundamentals:'דוחות כספיים',tracking:'מעקב המלצות',recommendation_tracking:'מעקב המלצות',
 charts:'גרפי מניות',news:'חדשות',macro:'לוח מאקרו',penny:'Penny'};
const SEVERITY={error:['שגיאה','sev-error'],warning:['אזהרה','sev-warning'],info:['מגבלה ידועה','sev-info']};
function gaps(d){
 const p=d.pipeline||{};
 setText('gaps-meta','ריצת עדכון: '+dt(p.started)+' – '+dt(p.finished||p.created)+' | נתונים ממקורות חינמיים; כל פער מוצג כאן במקום להשלים נתונים.');
 const rows=(Array.isArray(d.data_gaps)?d.data_gaps:[]).filter(g=>g&&typeof g==='object');
 table('gaps',rows,g=>{const [label,cls]=SEVERITY[g.severity]||[g.severity,''];return [GAP_AREAS[g.area]||g.area,g.detail,span(label,cls)];});
}
function advanced(a){
 if(!a||a.schema!==1){setText('advanced-meta','טרם נוצר דוח מחקר מתקדם');return;}
 setText('advanced-meta','עודכן: '+dt(a.created)+' | יום מסחר: '+(a.session||'לא זמין')+' | '+(a.market_state==='completed_session'?'נתוני יום שהושלם':'נתוני שוק לא זמינים'));
 table('fundamentals',Object.entries(a.fundamentals||{}),([s,v])=>[s,(v?.facts?.revenue?.[0]?.end||'לא זמין')+(v?.stale?' • ישן/חסר':''),pct(v?.revenue_growth),pct(v?.net_margin),fmt(v?.free_cash_flow),v?.source]);
 table('plans',Object.entries(a.plans||{}),([s,v])=>[s,v?.state==='hypothetical'?'תרחיש מותנה':v?.state==='rejected_risk'?'נפסל בסיכון':'חסר מידע',fmt(v?.entry),fmt(v?.stop),fmt(v?.target),fmt(v?.reward_risk),fmt(v?.shares)]);
 table('reactions',a.news_reactions||[],v=>[v.symbol,v.session,v.news_count,pct(v.return1),pct(v.excess1),pct(v.excess2),fmt(v.zscore1)]);
 const p=a.performance||{};
 table('periods',[...(p.daily||[]).map(v=>['יום',v]),...(p.weekly||[]).map(v=>['שבוע',v]),...(p.monthly||[]).map(v=>['חודש',v])],([k,v])=>[k+' '+v.start+' – '+v.end,v.closed,pct(v.win_rate),fmt(v.pnl),v.day1?.n,pct(v.day1?.mean_excess),v.day2?.n,pct(v.day2?.mean_excess)]);
}
function upstreamRuntime(u){
 const e=u?.exposure,n=u?.navigator,i=u?.integration;
 table('risk-engines',[['Exposure Coach',e?.state||'טרם נבדק',e?.ceiling!=null?'תקרת חשיפה מחקרית '+fmt(e.ceiling)+'%':'—',e?.missing?.length?'חסרים '+e.missing.length+' מקורות; לא הוראת מסחר':'אין פעולה אוטומטית'],
  ['Trading Skills Navigator',n?.state||'טרם נבדק',n?.workflow||'אין מסלול מאומת',n?.honest_gap?'פער במקור':'הכוונה בלבד'],
  ['Skill Integration Tester',i?.state||'טרם נבדק',i?.total!=null?i.valid+'/'+i.total+' תהליכים תקינים':'—',i?.broken!=null?i.broken+' שבורים; בדיקת מבנה בלבד':'בדיקת מבנה בלבד']],v=>v);
 const names={breadth_chart:'Breadth Chart Analyst',breadth:'Market Breadth Analyzer',uptrend:'Uptrend Analyzer'};
 const labels={observed:'נתונים נבדקו',partial_coverage:'כיסוי חלקי',stale_or_unverified:'נתונים ישנים או לא אומתו',dependency_or_source_unavailable:'תלות או מקור לא זמינים',source_unavailable:'מקור לא זמין',coverage_failed:'כיסוי חסר',invalid:'נתונים לא תקינים'};
 table('free-engines',Object.entries(names),([k,name])=>{const v=u?.[k];return [name,labels[v?.state]||'טרם נבדק',v?.date,fmt(v?.score),v?.evaluated!=null?v.evaluated+'/'+v.universe:(v?.trend||'—')];});
 const f=$('free-finviz');f.replaceChildren();
 if(u?.finviz?.state==='manual_link'){
  try{const url=new URL(u.finviz.url);if(url.protocol==='https:'&&url.hostname==='finviz.com'&&url.pathname==='/screener.ashx')f.append(link(url.href,'פתח מסנן Finviz ציבורי'),' — מסנן ידני, לא הזנת נתונים אוטומטית.');}catch{}
 }
 const s=u?.sector,q=u?.quality;
 setText('upstream-meta','עדכון: '+(u?dt(u.created):'לא זמין')+' | סקטורים: '+(s?.state==='observed'?'מקור אומת לפי סדרת מגמה: '+s.date+' | '+s.regime:'נתונים חסרים/לא אומתו'));
 table('sector-ranks',s?.ranking||[],v=>[v.sector,pct(v.ratio),v.trend]);
 setText('quality-meta',q?.state==='checked'?'בדיקת פורמט דוח מקורית: '+q.findings?.ERROR+' שגיאות, '+q.findings?.WARNING+' אזהרות; לא אימות דיוק שוק':'בקרת איכות: לא זמינה');
}
function freeRuntime(u){
 setText('free-v33-meta','עדכון: '+(u?dt(u.created):'טרם נבדק')+' | כיסוי המדגם הנבחר; נתוני IEX, לא כלל השוק. תבניות משלימות מכריעות רק בין ציוני סינון זהים.');
 const engines=[['Exhaustion Hammer',u?.hammer],['20% Study',u?.twenty],['Momentum Burst',u?.momentum],['תבניות שבועיות',u?.technical]];
 table('free-v33',engines,([n,v])=>[n,v?.state||'טרם נבדק',v?.date?(v.date+' | '+v.evaluated+'/'+v.universe):'—',(v?.candidates||[]).slice(0,5).map(x=>x.symbol).join(', ')||'—']);
 const c=u?.calendar;
 setText('macro-events',c?.state==='observed'&&Array.isArray(c.events)?'לוח מאקרו USD: '+c.events.length+' אירועים במקור | '+c.events.slice(0,5).map(x=>x.release).join(' • '):'לוח מאקרו: מקור טרם אומת');
}
function joined(d){
 setText('group-research-text',d?.group_research_summary||'אין תקציר עדכני');
 const j=d?.evidence_join,valid=j?.schema===1;
 const labels={automatic_alert_coverage_unverified:'כיסוי מלא של ההתראה לא נשמר',screen_not_current_or_rank_only:'סינון לא עדכני או דירוג בלבד',market_context_missing:'חסר הקשר שוק עדכני',same_session_plan_unavailable:'אין תרחיש מאומת לאותו יום',fundamentals_incomplete:'נתונים כספיים חלקיים או חסרים',news_direction_unverified:'כיוון השפעת החדשות לא אומת'};
 const facts={annual_facts:'נתונים שנתיים בלבד',partial_annual_facts:'נתונים שנתיים חלקיים',unavailable:'חסר'};
 setText('joined-meta',valid?'עודכן: '+dt(j.created)+' | '+(j.manual_coverage_verified?'כיסוי סריקה תקין בעת הדוח':'סריקה ידנית לא אומתה כעדכנית')+' | '+(j.market_context||[]).map(x=>x.engine+': '+(x.state==='available'?fmt(x.score)+'/100':'לא זמין')).join(' | '):'טרם התקבל דוח משולב');
 table('joined-items',valid?j.items||[]:[],v=>[v.symbol,v.screen==='manual'?'סריקה ידנית '+(v.screen_session||''):v.screen==='automatic_alert'?'התראה אוטומטית '+(v.screen_session||''):'דירוג טכני בלבד',
  v.plan?[v.plan.entry,v.plan.stop,v.plan.target].map(fmt).join(' / '):'—',facts[v.fundamental]||'—',v.news_reaction?pct(v.news_reaction.excess1)+' מול SPY ('+v.news_reaction.session+')':'לא אומתה',(v.blockers||[]).map(x=>labels[x]||x).join(' • ')]);
}
function guards(g){
 const age=Date.now()/1000-g?.created,fresh=g?.schema===1&&Number.isFinite(age)&&age>=0&&age<=3600&&g?.circuit?.state==='checked';
 setText('risk-meta',fresh?'עודכן: '+dt(g.created):'דוח בקרת הסיכון חסר או דורש רענון');
 const circuit={TRADING_ALLOWED:'לא זוהתה עצירה לפי נתוני הדוח',HALTED:'רכישות מדומות עצורות',COOLDOWN:'השהיית רכישות מדומות'};
 const discipline={GO:'בדיקת המשמעת עברה; אישור הבעלים עדיין נדרש',NO_GO:'בדיקת המשמעת אינה מאשרת פעולה',REVIEW_REQUIRED:'נדרשת בדיקת פרטי התוכנית',NO_ACTIONABLE_ORDERS:'אין הצעות שממתינות לבדיקה'};
 setText('risk-circuit',fresh?(circuit[g.circuit.recommendation]||'לא אומת מצב הבקרה'):'מצב הבקרה אינו מאומת כעדכני');
 setText('risk-discipline',fresh?(discipline[g.discipline?.decision]||'חסר קלט לבדיקת משמעת'):'');
}
const SOURCES={automatic:'התראה אוטומטית',manual_research:'סריקה לפי דרישה',penny:'Penny',paper_proposal:'הצעת תיק מדומה'};
const SEGMENTS={main:'מניות רגילות',penny:'Penny'};
const PLAN_KINDS={limit_2r:'לימיט, יעד 2R',next_open_prior_low_2r:'פתיחה הבאה, יעד 2R',next_open_time_exit:'פתיחה הבאה, יציאה בזמן'};
const FAMILIES={momentum:'מומנטום',penny_momentum:'מומנטום Penny'};
const TRADE_STATES={pending:['ממתינה',''],open:['פתוחה',''],target:['יעד הושג','good'],stop:['סטופ','bad'],time_exit:['יציאה בזמן',''],
 not_triggered:['לא הופעלה','muted'],unresolved:['ללא הכרעה','sev-warning']};
const TRADE_NOTES={calendar_unavailable:'לוח המסחר לא זמין',conflicting_bars:'נרות סותרים',corporate_action_split:'פעולה תאגידית שינתה מחיר',no_bars:'אין נרות מסחר',
 limit_not_reached:'מחיר הלימיט לא הושג',gap_below_stop_before_entry:'פתיחה מתחת לסטופ לפני כניסה',gap_invalidated_plan:'פער פתיחה ביטל את התוכנית',
 stop_in_entry_bar:'סטופ בנר הכניסה',stop_and_target_same_bar:'סטופ ויעד באותו נר: נספר סטופ',corporate_actions_unverified:'פעולות תאגידיות לא אומתו'};
const FAILURES={gap_down:'פער מטה מעבר לסטופ',stop_then_target:'סטופ ואחריו היעד הושג',stop_recovery_unverified:'סטופ; התאוששות לא נבדקה',
 stop_no_recovery:'סטופ ללא התאוששות',time_exit_loss:'יציאה בזמן בהפסד',not_triggered:'לא הופעלה'};
const DIMENSIONS={breadth:'רוחב שוק',uptrend:'מגמת השוק',momentum_confirmed:'אישור מומנטום',weekly_bearish:'תבנית שבועית שלילית',news:'חדשות',
 risk_pct:'מרחק סטופ (%)',risk_level:'רמת סיכון',minutes_from_open:'דקות מהפתיחה',segment:'סוג מניה',source:'מסלול'};
const BUCKETS={unknown:'לא ידוע',yes:'כן',no:'לא',catalyst:'קטליזטור',corporate_event:'אירוע תאגידי',none:'ללא אזכור',mention:'אזכור',
 earnings:'דוחות כספיים',guidance:'תחזית',m_and_a:'מיזוג או רכישה',regulatory:'רגולציה',analyst:'שינוי המלצת אנליסטים',contract:'חוזה או שותפות',
 legal:'הליך משפטי או חקירה',low:'נמוך יחסית',medium:'בינוני',high:'גבוה',outside_session:'מחוץ למסחר',...SEGMENTS,...SOURCES};
// Signed values are direction-isolated so "-$6.38" is not reordered inside right-to-left text.
const ltr=s=>'\u2066'+s+'\u2069';
const points=x=>num(x)?ltr(x.toFixed(2)+'%'):'—';
const usd=x=>num(x)?ltr((x<0?'-$':'$')+Math.abs(x).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})):'—';
const signed=x=>num(x)?ltr(fmt(x)):'—';
const LEGACY_LABEL='פורסמה לפני מנגנון המעקב, ללא תוכנית מוקפאת',HINDSIGHT='חושב בדיעבד';
const LEGACY_STATES={pending:'ממתין לנתוני מסחר',computed:HINDSIGHT,no_data:'אין נרות מסחר אחרי הפרסום',corporate_action:'פעולה תאגידית אחרי הפרסום: לא חושב'};
const LEGACY_NOTES={corporate_actions_unverified:'פעולות תאגידיות טרם אומתו',conflicting_bars:'נרות סותרים מהספק',no_bars:'אין נרות במסחר הרגיל',daily_bars_missing:'חסרה סגירה יומית'};
const legacyClose=(o,n)=>(Array.isArray(o?.closes)?o.closes:[]).find(c=>c&&c.horizon===n&&num(c.return_pct))||null;
function legacyState(v){return [LEGACY_STATES[v.state]||v.state||'—',...String(v.note||'').split(';').filter(Boolean).map(n=>LEGACY_NOTES[n]||n)].join(' | ');}
function legacyText(v){
 const o=v.outcome;
 if(v.state!=='computed'||!num(o?.reference))return legacyState(v);
 const closes=[1,2].map(n=>{const c=legacyClose(o,n);return c?'סגירה '+n+' '+points(c.return_pct):null;}).filter(Boolean);
 return ['ייחוס '+fmt(o.reference),...closes,'שיא '+points(o.max_rise_pct),'שפל '+points(o.max_fall_pct),HINDSIGHT].join(' | ');
}
function legacyTable(l){
 const items=rows(l?.items);
 setText('legacy-meta',items.length?fmt(items.length)+' המלצות: '+LEGACY_LABEL+'. אינן נכללות במדדי המעקב קדימה; התוצאה תיאורית בלבד ו'+HINDSIGHT+'.':
  'אין המלצות שפורסמו לפני מנגנון המעקב');
 table('legacy',items,v=>{
  const o=v.state==='computed'&&num(v.outcome?.reference)?v.outcome:null;
  const close=n=>{const c=o&&legacyClose(o,n);return c?fmt(c.close)+' | '+points(c.return_pct)+' | '+c.session+' | '+HINDSIGHT:o?'ממתין לנתוני סגירה':'—';};
  return [dt(v.published),v.symbol,SOURCES[v.source]||v.source,span(LEGACY_LABEL,'sev-warning'),
   o?fmt(o.reference)+' | '+iso(o.reference_time)+' | '+HINDSIGHT:legacyState(v),close(1),close(2),
   o?'שיא '+points(o.max_rise_pct)+' | שפל '+points(o.max_fall_pct)+' | '+HINDSIGHT:'—',v.reason||'—'];
 });
}
function strategyText(s){const [f,k]=String(s||'').split(':');return (FAMILIES[f]||f||'—')+(k?' | '+(PLAN_KINDS[k]||k):'');}
function planText(p,t){
 if(!p)return 'ללא תוכנית מוקפאת (מלפני המדידה)';
 const head=(SEGMENTS[p.segment]||p.segment||'—')+' | ';
 if(p.plan_kind==='limit_2r')return head+'לימיט '+fmt(p.entry)+' | סטופ '+fmt(p.stop)+' | יעד '+fmt(p.target);
 if(p.plan_kind==='next_open_prior_low_2r')return head+'פתיחה הבאה | סטופ '+fmt(p.stop)+' | '+(num(t?.target)?'יעד '+fmt(t.target)+' (2R מהכניסה)':'יעד 2R מהכניסה');
 return head+'פתיחה הבאה | יציאה בזמן בלבד';
}
function tradeCell(t){
 if(!t)return '—';
 const [label,cls]=TRADE_STATES[t.state]||[t.state||'—',''],parts=[];
 if(num(t.entry_price))parts.push('כניסה '+fmt(t.entry_price)+' | '+iso(t.entry_time));
 if(num(t.exit_price))parts.push('יציאה '+fmt(t.exit_price)+' | '+iso(t.exit_time));
 else if(num(t.last_price))parts.push('אחרון '+fmt(t.last_price)+' | '+iso(t.last_time));
 for(const n of String(t.note||'').split(';'))if(n)parts.push(TRADE_NOTES[n]||n);
 const cell=span('');cell.append(span(label,cls));if(parts.length)cell.append(' | '+parts.join(' | '));
 return cell;
}
function resultCell(t){
 if(!num(t?.return_pct))return '—';
 const text=points(t.return_pct)+' | '+usd(t.pnl_usd)+(num(t.r_multiple)?' | '+ltr(fmt(t.r_multiple)+'R'):'')+
  (num(t.mfe_pct)?' | שיא '+points(t.mfe_pct):'')+(num(t.mae_pct)?' | שפל '+points(t.mae_pct):'');
 return span(text,t.return_pct>0?'good':t.return_pct<0?'bad':'');
}
function perfRow(name,m){
 const c=m?.counts||{};
 return [name,fmt(m?.trades),fmt(m?.closed),points(m?.win_rate_pct),points(m?.win_rate_incl_unresolved_pct),[c.target,c.stop,c.time_exit].map(fmt).join(' / '),
  usd(m?.total_pnl_usd),signed(m?.avg_r),fmt(m?.profit_factor),points(m?.max_drawdown_pct)];
}
function trackingPerformance(p){
 const o=p?.overall,c=o?.counts||{},pm=p?.postmortem||{},a=p?.assumptions||{};
 if(!o){setText('perf-meta','מדידת הביצועים אינה זמינה');setText('perf-curve','');setText('perf-failures','אין נתונים');setText('perf-assumptions','');
  table('perf-groups',[],v=>v);table('postmortem',[],v=>v);return;}
 setText('perf-meta','עסקאות במדגם: '+fmt(o.trades)+' (סגורות '+fmt(o.closed)+', פתוחות '+fmt(c.open)+', ממתינות '+fmt(c.pending)+', לא הופעלו '+fmt(c.not_triggered)+
  ', ללא הכרעה '+fmt(c.unresolved)+') | הצלחה: '+(o.closed?points(o.win_rate_pct)+' מהסגורות, '+points(o.win_rate_incl_unresolved_pct)+' כולל ללא הכרעה':'אין עדיין עסקאות סגורות')+
  ' | רווח/הפסד: '+usd(o.total_pnl_usd)+' | תשואה מצטברת: '+points(o.cumulative_return_pct)+' | Drawdown מרבי: '+points(o.max_drawdown_pct));
 const curve=(Array.isArray(o.equity_curve)?o.equity_curve:[]).map(x=>x?.equity).filter(num);
 setText('perf-curve',curve.length?'עקומת הון רעיונית: התחלה $'+fmt(a.capital_usd)+' | נוכחי $'+fmt(curve[curve.length-1])+' | שיא $'+fmt(Math.max(...curve))+
  ' | שפל $'+fmt(Math.min(...curve))+' | '+curve.length+' סגירות':'עקומת הון: אין עדיין עסקאות סגורות');
 table('perf-groups',[['כל העסקאות',o],...Object.entries(p.by_segment||{}).map(([k,v])=>['סוג: '+(SEGMENTS[k]||k),v]),
  ...Object.entries(p.by_source||{}).map(([k,v])=>['מסלול: '+(SOURCES[k]||k),v]),...Object.entries(p.by_strategy||{}).map(([k,v])=>['אסטרטגיה: '+strategyText(k),v])],
  ([name,m])=>perfRow(name,m));
 const failures=Object.entries(pm.failures||{});
 setText('perf-failures',(failures.length?'כשלים לפי סוג: '+failures.map(([k,n])=>(FAILURES[k]||k)+' '+fmt(n)).join(' | '):'לא נרשמו כשלים')+
  '. הצעה לבדיקה ידנית מופיעה רק בקבוצה של '+fmt(pm.min_bucket)+' עסקאות סגורות ומעלה, שאחוז ההצלחה בה נמוך ב־15 נקודות ומעלה מהכללי. המסננים אינם משתנים אוטומטית.');
 const flagged=new Set((pm.suggestions||[]).map(s=>s.dimension+'|'+s.bucket));
 table('postmortem',Object.entries(pm.dimensions||{}).flatMap(([d,values])=>Object.entries(values||{}).map(([k,b])=>[d,k,b])),
  ([d,k,b])=>[DIMENSIONS[d]||d,BUCKETS[k]||ltr(k),fmt(b?.n),points(b?.win_rate_pct),signed(b?.avg_r),
   flagged.has(d+'|'+k)?span('לבדיקה ידנית','sev-warning'):num(b?.n)&&b.n>=pm.min_bucket?'ללא חריגה':'מדגם קטן']);
 setText('perf-assumptions','הנחות: הון רעיוני $'+fmt(a.capital_usd)+', $'+fmt(a.allocation_usd)+' לכל עסקה, החלקה '+fmt(a.slippage_pct_each_side)+
  '% לכל צד. העקומה מצרפת רווח/הפסד של עסקאות סגורות לפי סדר היציאה, בלי הגבלת עסקאות במקביל; עסקאות פתוחות אינן משוערכות.');
}
function tracking(t){
 table('tracked',Array.isArray(t?.items)?t.items:[],v=>[dt(v.created),v.symbol,SOURCES[v.source]||v.source,planText(v.plan,v.trade),tradeCell(v.trade),resultCell(v.trade),
  v.reference?fmt(v.reference)+(v.reference_kind==='next_session_open'?' | פתיחה לאחר יצירת המחקר':' | תצפית בזמן המחקר'):'ממתין לפתיחה עתידית',
  ...[1,2].map(n=>{const o=(v.outcomes||[]).find(x=>x.horizon===n);return o?points(o.return_pct)+' | '+o.session:'ממתין לנתוני סגירה';})]);
 trackingPerformance(t?.error?null:t?.performance);
 if(t?.error)setText('perf-meta','מאגר מעקב ההמלצות אינו זמין');
}
const rows=x=>Array.isArray(x)?x.filter(v=>v&&typeof v==='object'):[];
function botEngines(list){
 table('bot-engines',rows(list),v=>{
  const [label,cls]=BOT_STATES[v.state]||[v.state||'—',''];
  const when=[num(v.last_at)?dt(v.last_at):'',v.session?'יום מסחר '+v.session:''].filter(Boolean).join(' | ')||'—';
  const detail=[v.detail,num(v.last_ok)&&v.last_ok!==v.last_at?'משיכה תקינה אחרונה: '+dt(v.last_ok):''].filter(Boolean).join(' | ')||'—';
  return [BOT_ENGINES[v.id]||v.id,span(label,cls),when,detail];
 });
}
function recHistory(list){
 table('history',rows(list),v=>{
  const c=v.counts||{},lg=v.legacy&&typeof v.legacy==='object'?v.legacy:null,only=!!lg&&!(v.total>0);
  const sourceText=s=>Object.entries(s||{}).map(([k,n])=>(SOURCES[k]||k)+' '+fmt(n)).join(', ');
  const close=n=>{const x=v.closes?.[n],y=lg?.closes?.[n],out=[];
   if(num(x?.avg_return_pct))out.push(points(x.avg_return_pct)+' ('+fmt(x.n)+')');
   if(num(y?.avg_return_pct))out.push(points(y.avg_return_pct)+' ('+fmt(y.n)+', '+HINDSIGHT+')');
   return out.join(' + ')||'—';};
  const sources=sourceText(v.sources),legacySources=sourceText(lg?.sources),total=[];
  if(!only)total.push(fmt(v.total)+(sources?' | '+sources:''));
  if(lg)total.push(fmt(lg.total)+(legacySources?' | '+legacySources:'')+' | '+LEGACY_LABEL);
  return [v.day,total.join(' + '),only?'—':fmt(v.with_plan),only?'—':[c.target,c.stop,c.time_exit].map(fmt).join(' / '),
   only?'—':[c.open,c.pending,c.not_triggered,c.unresolved].map(fmt).join(' / '),v.closed?points(v.win_rate_pct)+' ('+fmt(v.wins)+'/'+fmt(v.closed)+')':'—',
   v.closed?usd(v.pnl_usd):'—',close('1'),close('2')];
 });
}
const SIDES={buy:'קנייה',sell:'מכירה'};
const PROPOSALS={pending:['ממתינה לאישור',''],approved:['אושרה',''],declined:['נדחתה','muted'],expired:['פגה','muted'],filled:['מולאה','good'],unfilled:['לא מולאה','muted']};
function portfolioHistory(list){
 table('portfolio-history',rows(list),v=>{const [label,cls]=PROPOSALS[v.state]||[v.state||'—',''];
  return [v.day,SIDES[v.side]||v.side,v.symbol,span(label,cls),fmt(v.qty),num(v.price)?'$'+fmt(v.price):'—',usd(v.pnl)];});
}

// Daily candles drawn as SVG nodes (no markup strings), with the plan levels frozen at publication.
const SVG_NS='http://www.w3.org/2000/svg';
const NY_DAY=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
const nySession=t=>{const x=typeof t==='string'?Date.parse(t):NaN;return Number.isFinite(x)?NY_DAY.format(new Date(x)):null;};
function svg(name,attrs,cls,text){
 const e=document.createElementNS(SVG_NS,name);
 for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));
 if(cls)e.setAttribute('class',cls);
 if(text!=null)e.textContent=text;
 return e;
}
let chartData=null,latestReport=null,handledStockHash='';
const validTicker=s=>typeof s==='string'&&/^[A-Z][A-Z.-]{0,9}$/.test(s);
function routeSymbol(){
 try{const match=String(location.hash||'').match(/^#stock=([^&]+)$/);const s=match&&decodeURIComponent(match[1]);return validTicker(s)?s:null;}catch{return null;}
}
// Hash routing preserves encrypted data in memory while showing a single screen.
const PAGES={'stock-list':'stocks',stocks:'stock',sync:'sync',research:'research',analysis:'analysis','market-analysis':'analysis',performance:'history','history-page':'history','portfolio-risk':'paper-portfolio','paper-portfolio':'paper-portfolio',tools:'tools'};
function pageForHash(hash,symbol){
 if(symbol)return 'stock';
 const page=String(hash||'').replace(/^#/,'');
 return ['stocks','sync','research','analysis','history','paper-portfolio','tools'].includes(page)?page:'stocks';
}
function showPage(){
 const symbol=routeSymbol(),page=pageForHash(location.hash,symbol);
 for(const [id,kind] of Object.entries(PAGES)){const element=document.getElementById(id);if(element)element.hidden=kind!==page;}
 setText('stock-title',symbol||'מניה');
 if($('stock-picker'))$('stock-picker').hidden=true;
 if($('site-menu'))$('site-menu').open=false;
 if($('stock-list-note')&&!latestReport)setText('stock-list-note','פתח את הנתונים המוצפנים כדי לבחור מניה.');
 if(symbol&&!latestReport)setText('stock-summary',symbol+' — פתח את הנתונים המוצפנים להצגת הגרף.');
 document.title=(symbol||({stocks:'מניות וגרפים',sync:'מצב מערכת',research:'מחקר וסריקות',analysis:'ניתוח מתקדם',history:'היסטוריה וביצועים','paper-portfolio':'תיק וירטואלי',tools:'74 הכלים'}[page]))+' | RetireEarly';
}
function stockDetails(sym){
 const root=$('stock-facts');if(!root)return;root.replaceChildren();
 const actions=$('stock-actions');actions?.replaceChildren();
 const d=latestReport,item=rows(d?.recommendation_tracking?.items).find(v=>v.symbol===sym),old=rows(d?.recommendation_tracking?.legacy?.items).find(v=>v.symbol===sym);
 const facts=d?.advanced?.fundamentals?.[sym],joined=rows(d?.evidence_join?.items).find(v=>v.symbol===sym);
 const held=rows(d?.portfolio?.positions).some(p=>p.symbol===sym),demo=d?.charts?.demo?.symbol===sym?d.charts.demo:null;
 setText('stock-summary',sym?(sym+' | '+(item?'פורסמה ב־'+item.day+' | '+(SOURCES[item.source]||item.source):old?LEGACY_LABEL:held?'פוזיציה בתיק הווירטואלי':demo?'דוגמת תצוגה בלבד — לא המלצה':'נתוני המניה טרם נכללו בתמונת המצב האחרונה')):'אין מניות שפורסמו בדוח זה');
 if(!sym)return;
 const details=[['תוכנית כניסה, יעד וסטופ',item?planText(item.plan,item.trade):demo?'להמחשה בלבד | סגירה '+demo.session+' | כניסה $'+fmt(demo.plan.entry)+' | יעד $'+fmt(demo.plan.target)+' | סטופ $'+fmt(demo.plan.stop):'לא נשמרה תוכנית מוקפאת'],
 ['נתונים כספיים',facts?('צמיחת הכנסות '+pct(facts.revenue_growth)+' | שולי רווח '+pct(facts.net_margin)+' | תזרים חופשי '+usd(facts.free_cash_flow)):'לא זמינים בדוח'],
 ['חדשות',joined?.news_reaction?'תגובה לאחר פרסום: '+pct(joined.news_reaction.excess1)+' מול SPY | '+joined.news_reaction.session:'לא אומתה תגובת חדשות למניה זו'],
 ['תוצאת המעקב',item?.trade?.state?(TRADE_STATES[item.trade.state]?.[0]||item.trade.state):old?legacyText(old):'טרם קיימת תוצאה']];
 for(const [label,value] of details){const box=document.createElement('div'),heading=document.createElement('strong'),body=document.createElement('p');heading.textContent=label;body.textContent=value;box.append(heading,body);root.append(box);}
 if(actions){
  if(held)actions.append(paperLink('sell',sym));
  else if(item||old)actions.append(paperLink('buy',sym));
  const portfolio=link('#paper-portfolio','לתיק הווירטואלי');portfolio.target='_self';portfolio.className='btn secondary';actions.append(portfolio);
  const copy=document.createElement('button');copy.type='button';copy.className='btn secondary';copy.textContent='העתק סימול';
  copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(sym);copy.textContent='הסימול הועתק';}catch{copy.textContent='סמן והעתק: '+sym;}});actions.append(copy);
 }
}
function paperLink(side,symbol){
 const a=link('https://t.me/RetireEarlyStocksBot?start=paper_'+side+'_'+encodeURIComponent(symbol.replaceAll('.','_')),side==='buy'?'הוסף לתיק — קנייה וירטואלית':'מכירה וירטואלית');a.className='btn';return a;
}
function renderPortfolio(d){
 table('positions',d.portfolio.positions||[],v=>[v.symbol,v.entry_day,fmt(v.qty),'$'+fmt(v.price),validTicker(v.symbol)?paperLink('sell',v.symbol):'—']);
 const actions=$('portfolio-actions');if(actions){actions.replaceChildren();
  for(const [href,label] of [['#stocks','בחר מניה לקנייה'],['https://t.me/RetireEarlyStocksBot?start=portfolio','פתח את התיק בטלגרם'],['https://t.me/RetireEarlyStocksBot?start=proposals','בקשות ממתינות לאישור']]){
   const a=link(href,label);a.className='btn secondary';if(href.startsWith('#'))a.target='_self';actions.append(a);
  }
 }
 const s=d.portfolio.summary;setText('portfolio-balance',s?'מזומן וירטואלי: '+usd(s.cash)+' | עלות פוזיציות פתוחות: '+usd(s.open_cost)+' | רווח/הפסד ממומש: '+usd(s.pnl):'יתרות יוצגו לאחר פתיחת הנתונים');
}
function renderCharts(d){
 latestReport=d;
 if($('stock-unlock'))$('stock-unlock').hidden=true;
 const c=d.charts&&d.charts.schema===1&&d.charts.symbols&&typeof d.charts.symbols==='object'?d.charts:null;
 chartData={doc:c||{symbols:{}},items:rows(d.recommendation_tracking?.items),positions:rows(d.portfolio?.positions),legacy:rows(d.recommendation_tracking?.legacy?.items)};
 const select=$('chart-symbol');if(!select||!$('chart'))return;
 const current=select.value,requested=routeSymbol(),available=[...new Set([...(c?Object.keys(c.symbols):[]),...chartData.items.map(v=>v.symbol),...chartData.legacy.map(v=>v.symbol),...chartData.positions.map(v=>v.symbol)])].filter(validTicker);
 const list=$('stock-list-items');
 if(list){list.replaceChildren();for(const s of available){const a=link('#stock='+encodeURIComponent(s),s+' — גרף ונתונים');a.target='_self';a.className='stock-link';list.append(a);}}
 setText('stock-list-note',available.length?'בחר מניה לפתיחת דף המניה בלבד.':'אין מניות זמינות בדוח זה.');
 const symbols=requested?[requested]:available;
 if(select.dataset.key!==symbols.join(',')){
  select.replaceChildren();
  for(const s of symbols){const o=document.createElement('option');o.value=s;o.textContent=s;select.append(o);}
  select.dataset.key=symbols.join(',');
 }
 select.value=symbols.includes(requested)?requested:symbols.includes(current)?current:(symbols[0]||'');
 setText('chart-meta',c?['עודכן: '+dt(c.created),'מקור: '+(c.feed==='sip'?'SIP (כל הבורסות, באיחור של 15 דקות)':c.feed==='iex'?'IEX (חלק מהמסחר)':'—'),requested?'גרף '+requested:fmt(symbols.length)+' מניות',
  !requested&&Array.isArray(c.missing)&&c.missing.length?'ללא נרות: '+c.missing.join(', '):'',!requested&&num(c.omitted)&&c.omitted?'מעבר למגבלה: '+fmt(c.omitted):'',
  !requested&&num(c.invalid_bars)&&c.invalid_bars?'נרות פגומים שהושמטו: '+fmt(c.invalid_bars):''].filter(Boolean).join(' | '):'נתוני הגרפים חסרים בדוח');
 drawChart();
 handledStockHash=location.hash;
}
function drawChart(){
 const box=$('chart'),sym=$('chart-symbol').value,entry=chartData?.doc.symbols[sym];
 stockDetails(sym);
 box.replaceChildren();
 const bars=(Array.isArray(entry?.bars)?entry.bars:[]).filter(b=>Array.isArray(b)&&typeof b[0]==='string'&&b.slice(1,5).every(x=>num(x)&&x>0));
 if(!bars.length){setText('chart-detail',chartData&&sym?'אין נרות זמינים למניה זו':'');return;}
 const items=chartData.items.filter(v=>v.symbol===sym),legacy=chartData.legacy.filter(v=>v.symbol===sym),positions=chartData.positions.filter(p=>p.symbol===sym),n=bars.length;
 const at=day=>typeof day==='string'?bars.findIndex(b=>b[0]>=day):-1,published=[...items,...legacy];
 // A publication after the last complete candle (an intraday scan) is drawn in empty slots to its right.
 const pubAt=day=>{const i=at(day);return i<0?n:i;},slots=n+(published.some(v=>at(v.day)<0)?4:0);
 const low=Math.min(...bars.map(b=>b[3])),high=Math.max(...bars.map(b=>b[2])),near=p=>num(p)&&p>=low*.5&&p<=high*1.5;
 const levels=[],marks=[];
 for(const v of items){
  // Levels run from publication to the simulated exit, or to the right edge while open; at least 3 slots so they stay visible.
  const p=v.plan||{},t=v.trade||{},from=pubAt(v.day),exit=at(nySession(t.exit_time)),to=Math.min(slots-1,Math.max(exit>=from?exit:slots-1,from+2));
  for(const [kind,value] of [['entry',num(p.entry)?p.entry:t.entry_price],['stop',num(t.stop)?t.stop:p.stop],['target',num(t.target)?t.target:p.target]])
   if(num(value)&&value>0)levels.push({kind,value,from,to});
  for(const [kind,time,price] of [['entry',t.entry_time,t.entry_price],['exit',t.exit_time,t.exit_price]]){
   const i=at(nySession(time));if(i>=0&&near(price))marks.push({kind,i,price});
  }
 }
 for(const p of positions){const i=at(p.entry_day);if(i>=0&&near(p.price))marks.push({kind:'position',i,price:p.price});}
 const shown=levels.filter(l=>near(l.value));
 let lo=Math.min(low,...shown.map(l=>l.value),...marks.map(m=>m.price)),hi=Math.max(high,...shown.map(l=>l.value),...marks.map(m=>m.price));
 const pad=(hi-lo)*.04||hi*.02;lo=Math.max(0,lo-pad);hi+=pad;
 const W=800,H=320,L=8,R=66,T=12,B=26,step=(W-L-R)/slots,bw=Math.max(1,Math.min(12,step*.65));
 const rd=v=>Math.round(v*10)/10,x=i=>rd(L+step*(i+.5)),y=p=>rd(T+(hi-p)/(hi-lo)*(H-T-B));
 const tick=p=>p.toLocaleString('en-US',{maximumFractionDigits:hi<1?4:hi<10?3:2});
 const root=svg('svg',{viewBox:'0 0 '+W+' '+H,role:'img','aria-label':sym+': נרות יומיים '+bars[0][0]+' עד '+bars[n-1][0]},'chart-svg');
 for(let k=0;k<=4;k++){const p=lo+(hi-lo)*k/4;root.append(svg('line',{x1:L,x2:W-R,y1:y(p),y2:y(p)},'gridline'),svg('text',{x:W-R+6,y:y(p)+4},'tick',tick(p)));}
 for(const i of new Set([0,Math.floor((n-1)/2),n-1]))root.append(svg('text',{x:x(i),y:H-8,'text-anchor':i===0?'start':i===n-1?'end':'middle'},'tick',bars[i][0]));
 for(const i of new Set(published.map(v=>pubAt(v.day))))root.append(svg('line',{x1:x(i),x2:x(i),y1:T,y2:H-B},'pub'));
 bars.forEach(([day,o,h,l,c],i)=>{
  const g=svg('g',{},c>=o?'up':'down'),top=y(Math.max(o,c));
  g.append(svg('title',{},'',day+' | פתיחה '+tick(o)+' | גבוה '+tick(h)+' | נמוך '+tick(l)+' | סגירה '+tick(c)),
   svg('line',{x1:x(i),x2:x(i),y1:y(h),y2:y(l)},'wick'),svg('rect',{x:rd(x(i)-bw/2),y:top,width:rd(bw),height:Math.max(1,rd(y(Math.min(o,c))-top))},'body'));
  root.append(g);
 });
 for(const l of shown)root.append(svg('line',{x1:rd(x(l.from)-step/2),x2:rd(x(l.to)+step/2),y1:y(l.value),y2:y(l.value)},'lvl lvl-'+l.kind));
 for(const m of marks)root.append(m.kind==='position'?svg('rect',{x:x(m.i)-5,y:y(m.price)-5,width:10,height:10},'mk mk-position'):svg('circle',{cx:x(m.i),cy:y(m.price),r:5},'mk mk-'+m.kind));
 box.append(root);
 const last=bars[n-1],lines=['סגירה אחרונה '+last[0]+': '+tick(last[4])];
 for(const v of items){const label=(TRADE_STATES[v.trade?.state]||[v.trade?.state||''])[0];
  lines.push('פרסום '+v.day+' ('+(SOURCES[v.source]||v.source)+'): '+planText(v.plan,v.trade)+(label?' | '+label:''));}
 for(const v of legacy)lines.push('פרסום '+v.day+' ('+(SOURCES[v.source]||v.source)+'): '+LEGACY_LABEL+' | '+legacyText(v));
 for(const p of positions)lines.push('פוזיציה בתיק המדומה מ־'+p.entry_day+': '+fmt(p.qty)+' מניות ב־$'+fmt(p.price));
 const demo=chartData.doc.demo;if(demo?.symbol===sym)lines.push('דוגמה בלבד (לא המלצה): סגירת '+demo.session+' | כניסה $'+fmt(demo.plan.entry)+' | יעד $'+fmt(demo.plan.target)+' | סטופ $'+fmt(demo.plan.stop));
 else if(!items.length&&!legacy.length)lines.push('המניה אינה בין 100 המועמדות האחרונות במעקב, ולכן אין סימוני תוכנית');
 if(levels.length>shown.length)lines.push(fmt(levels.length-shown.length)+' קווי מחיר רחוקים מטווח הנרות לא סומנו');
 setText('chart-detail',lines.join('\n'));
}
function render(d){
 if(!d||d.schema!==1||!d.daily||!d.manual||!d.portfolio||!Array.isArray(d.cycles))throw Error('invalid report');
 setText('state','דוח מחקר שמור — לא נתונים חיים');
 setText('asof','נוצר: '+dt(d.created)+' | הנתונים לפי זמני הסריקה המוצגים');
 setText('session',d.daily.session||'—');
 setText('coverage',d.manual.latest?fmt(d.manual.latest.coverage)+' / '+fmt(d.manual.latest.universe):'—');
 setText('pnl',d.portfolio.summary?'$'+fmt(d.portfolio.summary.pnl):'—');
 setText('manual-meta',d.manual.error?'מאגר סריקות לא זמין':d.manual.latest?'סריקה: '+dt(d.manual.latest.created)+' | '+d.manual.latest.session:'אין סריקות לפי דרישה');
 table('manual',d.manual.items||[],v=>[v.rank,v.symbol,v.context]);
 setText('daily-meta',d.daily.error?'מאגר מחקר לא זמין':(d.daily.session||'אין סריקה שמורה')+' | '+(d.daily.version||''));
 table('daily',d.daily.items||[],v=>[v.symbol,fmt(v.score)]);
 table('cycles',d.cycles,v=>[dt(v.ts),v.state==='complete'?'הושלמה':v.state,fmt(v.coverage),fmt(v.candidates),v.explanation]);
 gaps(d);guards(d.risk_guards);tracking(d.recommendation_tracking);legacyTable(d.recommendation_tracking?.legacy);joined(d);advanced(d.advanced);upstreamRuntime(d.upstream_runtime);freeRuntime(d.free_runtime);
 renderPortfolio(d);
 portfolioHistory(d.portfolio.history);botEngines(d.bot_engines);recHistory(d.recommendation_tracking?.history);renderCharts(d);
 if($('access-panel'))$('access-panel').open=false;
 setText('portfolio-meta',d.portfolio.error?'מאגר תיק מדומה לא זמין':d.portfolio.summary?'עסקאות מכירה שהושלמו: '+fmt(d.portfolio.summary.n)+' | רווחיות: '+fmt(d.portfolio.summary.wins)+' | הפסדיות: '+fmt(d.portfolio.summary.losses):'אין נתונים');
}

const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function inflate(data){
 const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
 const parts=[];let total=0;
 for(;;){
  const {done,value}=await reader.read();if(done)break;
  total+=value.length;if(total>MAX_PLAINTEXT){await reader.cancel();throw Error('too large');}
  parts.push(value);
 }
 const out=new Uint8Array(total);let offset=0;
 for(const p of parts){out.set(p,offset);offset+=p.length;}
 return out;
}
async function openEnvelope(e,key){
 if(!e||e.algorithm!=='AES-256-GCM'||typeof e.iv!=='string'||typeof e.ciphertext!=='string'||e.ciphertext.length>MAX_CIPHERTEXT)throw Error('envelope');
 const v2=e.schema===2&&e.compression==='gzip';
 if(!v2&&e.schema!==1)throw Error('envelope');
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(e.iv),additionalData:new TextEncoder().encode(v2?'retireearly:v2':'retireearly:v1'),tagLength:128},key,bytes(e.ciphertext));
 return JSON.parse(new TextDecoder().decode(v2?await inflate(raw):raw));
}

let activeKey=null,fetching=false,generation=0;
async function refresh(){
 if(!activeKey||fetching)return;
 fetching=true;const ticket=generation;
 try{
  const d=await openEnvelope(await getJSON('snapshot.enc.json'),activeKey);
  if(ticket===generation)render(d);
 }catch{if(ticket===generation)setText('state','לא ניתן לעדכן: מפתח שגוי או שהסנכרון טרם הושלם');}
 finally{fetching=false;}
}
$('unlock').addEventListener('click',async()=>{
 try{
  const h=$('key').value.trim();$('key').value='';
  if(!/^[0-9a-f]{64}$/i.test(h))throw Error('key');
  generation++;
  activeKey=await crypto.subtle.importKey('raw',Uint8Array.from(h.match(/../g),x=>parseInt(x,16)),{name:'AES-GCM'},false,['decrypt']);
  await refresh();
 }catch{setText('state','מפתח צפייה לא תקין');}
});
$('lock').addEventListener('click',()=>location.reload());
$('file').addEventListener('change',async e=>{
 try{
  const f=e.target.files[0];if(!f)return;if(f.size>MAX_FILE)throw Error('size');
  const d=JSON.parse(await f.text());
  generation++;
  render(d&&typeof d.ciphertext==='string'?await openEnvelope(d,activeKey):d);
 }catch{setText('state','קובץ דוח לא תקין, או קובץ מוצפן ללא מפתח צפייה');}
});
$('tool-filter').addEventListener('change',renderTools);
$('tool-search').addEventListener('input',renderTools);
$('chart-symbol')?.addEventListener('change',()=>{
 const symbol=$('chart-symbol').value;
 if(validTicker(symbol))globalThis.history?.replaceState(null,'','#stock='+encodeURIComponent(symbol));
 handledStockHash=location.hash;
 drawChart();
});
globalThis.addEventListener?.('hashchange',()=>{showPage();if(latestReport)renderCharts(latestReport);globalThis.scrollTo?.(0,0);});
$('stock-unlock')?.addEventListener('click',()=>{if($('access-panel'))$('access-panel').open=true;$('key')?.scrollIntoView?.();$('key')?.focus?.();});
showPage();
loadPublic();
setInterval(()=>{loadPublic();refresh();},60000);
