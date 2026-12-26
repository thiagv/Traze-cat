'use strict';
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths = {
 grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
 log:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 settings:'<circle cx="12" cy="12" r="3.2"/><polygon points="8.94,4.61 10.32,4.18 10.44,2.12 13.56,2.12 13.68,4.18 15.06,4.61 15.06,4.61 16.34,5.28 17.88,3.91 20.09,6.12 18.72,7.66 19.39,8.94 19.39,8.94 19.82,10.32 21.88,10.44 21.88,13.56 19.82,13.68 19.39,15.06 19.39,15.06 18.72,16.34 20.09,17.88 17.88,20.09 16.34,18.72 15.06,19.39 15.06,19.39 13.68,19.82 13.56,21.88 10.44,21.88 10.32,19.82 8.94,19.39 8.94,19.39 7.66,18.72 6.12,20.09 3.91,17.88 5.28,16.34 4.61,15.06 4.61,15.06 4.18,13.68 2.12,13.56 2.12,10.44 4.18,10.32 4.61,8.94 4.61,8.94 5.28,7.66 3.91,6.12 6.12,3.91 7.66,5.28 8.94,4.61"/>',
 box:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M8 5V3m8 2V3"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 bug:'<rect x="7" y="7" width="10" height="13" rx="5"/><path d="M9 7 7 3m8 4 2-4M3 10h4m10 0h4M3 15h4m10 0h4M6 21l3-3m9 3-3-3M12 8v11"/>',
 feature:'<path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>',
 check:'<path d="m5 12 4 4L19 6"/>',
 circle:'<circle cx="12" cy="12" r="9"/>',
 done:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
 chevron:'<path d="m9 6 6 6-6 6"/>',
 down:'<path d="m6 9 6 6 6-6"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
 device:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
 edit:'<path d="m4 20 4-.8L20 7l-3-3L5 16l-1 4ZM14 7l3 3"/>',
 trash:'<path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 10v8m4-8v8"/>',
 link:'<path d="m10 14 4-4m-6 7-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m2 9a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-1 1"/>',
 file:'<path d="M6 3h8l5 5v13H6zM14 3v6h5M9 13h7m-7 4h7"/>'
};
const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true">'+(paths[name]||'')+'</svg>';
const navItems=[['overview','Overview','grid'],['evidence','Evidence log','log'],['matrix','Traceability Matrix','file'],['objectives','Performance objectives','target'],['settings','Settings','settings']];
const objectives=window.TRAZE_TEMPLATE.objectives;
const storageKey='traze.workspace.v1';
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fresh=()=>({version:1,profile:{name:'',role:'junior'},evidence:[],answers:{}});
let state=fresh(), storageOK=true;
try{const raw=localStorage.getItem(storageKey);if(raw){const data=JSON.parse(raw);if(data.version===1&&data.profile&&Array.isArray(data.evidence)&&data.answers) state=data}}catch(e){storageOK=false}
let page='overview', selected='1.1', filter='all', search='', modalKind='', editingId=null, toastTimer;
function notify(message){const el=$('#toast');el.textContent=message;el.style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.style.display='none',3000)}
function save(){try{localStorage.setItem(storageKey,JSON.stringify(state));storageOK=true;return true}catch(e){storageOK=false;notify('Local storage is unavailable or full. Download a backup to keep your changes.');return false} }
function scope(){return state.evidence.slice()}
function migrateWorkspace(){
 if(!state.answersByYear){
   const p=state.profile,old=JSON.stringify([p.start,p.end,String(p.project||'').toLowerCase()]);
   const existing=state.answers.workspace||state.answers[old]||{};
   state.answersByYear={[objectiveYear()]:{...existing}};
 }
}
function answers(){migrateWorkspace();const year=objectiveYear();return state.answersByYear[year]||(state.answersByYear[year]={})}
function permitted(o){return !o.lead||state.profile.role==='senior'}
function naturalList(names){
 return names.length<2?(names[0]||''):names.length===2?names.join(' and '):names.slice(0,-1).join(', ')+', and '+names.at(-1);
}
function generated31(){
 const projects=[];
 for(const f of objectiveFeatures()){
   const name=f.project||'Unspecified project';
   let p=projects.find(x=>sameName(x.name,name));
   if(!p){p={name,features:[]};projects.push(p)}
   if(!p.features.some(x=>sameName(x,f.title)))p.features.push(f.title);
 }
 if(!projects.length)return '';
 const multiple=projects.reduce((n,p)=>n+p.features.length,0)>1;
 return 'Contributed to '+(multiple?'multiple features':'a feature')+' across '+(projects.length===1?'the '+projects[0].name+' project':'the '+naturalList(projects.map(p=>p.name))+' projects')+', taking ownership of assigned tasks and ensuring quality deliverables.\n'+
 projects.map(p=>'• '+p.name+': Worked on '+naturalList(p.features)+'.').join('\n')+
 '\nCollaborated with team members to address issues, validate changes, and keep project activities on track.';
}
function generated32(){
 const bugs=objectiveBugs();
 if(!bugs.length)return '';
 const projects=uniqueNames(bugs.map(b=>b.project||'Unspecified project'));
 const names=naturalList(projects.map(p=>p+' project'));
 return 'Identified and logged '+bugs.length+' defect'+(bugs.length===1?'':'s')+' while working on the '+names+' through thorough testing and validation. Helped identify issues early, improve application quality, and support the delivery of more stable and reliable features.';
}
function generated36(a){
 if(!a.choice)return '';
 const project='';
 if(a.choice==='Yes')return 'Followed company policies, guidelines, and required procedures throughout the '+(project?project+' project':'review period')+'. Maintained established workflows and documentation.';
 return (a.choice==='Partially'?'Partially followed company standards, procedures, and policies.':'Did not fully follow company standards, procedures, and policies.')+(a.reason?' '+a.reason:'');
}
function value(id){const a=answers();if(id==='3.2')return generated32();if(a[id]!==undefined)return a[id];if(id==='3.1')return generated31();if(id==='3.6')return generated36(a.compliance||{});return ''}
function completed(){return objectives.filter(o=>permitted(o)&&value(o.id).trim()).length}
function dateLabel(d){if(!d)return '';return new Date(d+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}
function render(){
 $('#navigation').innerHTML=navItems.map(([id,label,i])=>'<button class="nav-item '+(page===id?'active':'')+'" data-page="'+id+'">'+icon(i)+label+'</button>').join('');
 $('#breadcrumb').innerHTML='Workspace '+icon('chevron')+' <b>'+navItems.find(n=>n[0]===page)[1]+'</b>';
 const name=state.profile.name.trim()||'My workspace';
 $('#profile').innerHTML='<span class="avatar">'+esc(name.split(/\s+/).slice(0,2).map(x=>x[0].toUpperCase()).join(''))+'</span><span class="profile-name">'+esc(name)+'</span>'+icon('down');
 $('.saved').innerHTML='<i></i> '+(storageOK?'Local storage':'Storage unavailable');
 $('#local-icon').innerHTML=icon('device');
 if(page==='overview')renderOverview();
 if(page==='evidence')renderEvidence();
 if(page==='matrix')renderMatrix();
 if(page==='objectives')renderObjectives();
 if(page==='settings')renderSettings();
}
function heroArt(){return '<svg class="hero-art" viewBox="0 0 400 230" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><pattern id="dots" width="13" height="13" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#74716a" stroke="none"/></pattern><linearGradient id="fade"><stop stop-color="#1a1b1d"/><stop offset="1" stop-color="#1a1b1d" stop-opacity="0"/></linearGradient></defs><rect width="400" height="230" fill="url(#dots)" opacity=".35" stroke="none"/><g transform="translate(8 -8) skewX(-22)" stroke="#ffcd11" fill="none"><path d="M160 -30h73v100l-58 58v130h-73V112l58-58Z" stroke-width="2" opacity=".4"/><path d="M175 -30h73v108l-58 58v122h-73V120l58-58Z" stroke-width="2" opacity=".5"/><path d="M190 -30h73v116l-58 58v114h-73V128l58-58Z" stroke-width="2" opacity=".7"/><path d="M205 -30h73v124l-58 58v106h-73V136l58-58Z" stroke-width="3"/><path d="M220 -30h73v132l-58 58v98h-73V144l58-58Z" fill="#ffcd11" fill-opacity=".13" stroke-width="3"/><path d="M235 -30h73v140l-58 58v90h-73V152l58-58Z" stroke-width="3"/><path d="M250 -30h73v148l-58 58v82h-73V160l58-58Z" stroke-width="2"/><path d="M265 -30h73v156l-58 58v74h-73V168l58-58Z" stroke-width="2" opacity=".7"/></g><rect width="100" height="230" fill="url(#fade)" stroke="none"/></svg>'}
function stat(label,num,foot,i){return '<div class="stat"><div class="stat-top">'+label+'<span class="stat-icon">'+icon(i)+'</span></div><div class="stat-value">'+num+'</div><div class="stat-foot">'+foot+'</div></div>'}
function emptyState(title,desc,button){return '<div class="empty"><div class="empty-icon">'+icon('log')+'</div><strong>'+title+'</strong><p>'+desc+'</p>'+button+'</div>'}
function renderOverview(){
 const items=evidenceRows(),year=today().slice(0,4),yearItems=items.filter(e=>e.date?.slice(0,4)===year), bugs=yearItems.filter(e=>e.type==='bug').length, features=yearItems.filter(e=>e.type==='testcase').length, total=objectives.filter(permitted).length, done=completed(),pct=Math.round(done/total*100);
 $('#main').innerHTML='<div class="page-heading"><div><h1>Work overview</h1><p>Track your evidence and prepare your performance review.</p></div></div>'+
 '<section class="hero"><div class="hero-content"><div class="eyebrow">EVIDENCE WORKSPACE</div><h2>Your work, on record.</h2><p>Capture bugs and features as you work. Turn your evidence into performance objectives when review time comes.</p><button class="btn" data-action="add">'+icon('plus')+' Log evidence</button></div>'+heroArt()+'</section>'+
 '<div class="stat-grid">'+stat('Bugs logged',bugs,'For '+year,'bug')+stat('Test cases logged',features,'For '+year,'feature')+stat('Objectives ready',done+'/'+total,pct+'% complete','target')+'</div>'+
 '<div class="dashboard-grid"><section class="panel"><div class="panel-head"><h2>Recent evidence</h2><button class="btn secondary small" data-page="evidence">View log '+icon('chevron')+'</button></div>'+
 (items.length?evidenceTable(items.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5),false):emptyState('No evidence yet','Log your first bug or feature to start building your review record.','<button class="btn secondary small" data-action="add">'+icon('plus')+' Add evidence</button>'))+
 '</section><section class="panel"><div class="panel-head"><h2>Review readiness</h2><span class="square-icon">'+icon('target')+'</span></div><div class="panel-body"><div class="progress-label"><span>Objectives completed</span><span>'+pct+'%</span></div><div class="progress-line"><span style="width:'+pct+'%"></span></div>'+
 [[items.length>0,'Evidence recorded'],[done>0,'Objectives started'],[done===total,'All available objectives filled']].map(([ok,t])=>'<div class="check-row '+(ok?'done':'')+'">'+icon(ok?'done':'circle')+t+'</div>').join('')+
 '<button class="btn secondary full" data-page="objectives">Open objectives '+icon('chevron')+'</button></div></section></div>'+
 '<p class="hint" style="margin-top:17px">Showing all logged evidence.<br>Traze created by Vairavan Thiagarajan (Team Energizers)</p>';
}
function evidenceTable(items,editable){
 return '<div class="table-wrap"><table class="evidence-table"><thead><tr><th>Evidence</th>'+(editable?'<th>Project</th><th>Feature</th><th>Sprint</th><th>Result</th>':'')+'<th>Type</th><th>Date</th>'+(editable?'<th>Actions</th>':'')+'</tr></thead><tbody>'+items.map(e=>{
   const linked=e.type==='bug'?linkedCase(e.testCaseId):null;
   const detail=e.type==='testcase'?e.feature+' · '+e.project+' · '+e.number+' · '+e.result:
     e.type==='legacy'?e.project+' · Add individual test cases':e.project+(e.severity?' · '+e.severity:'')+(linked?' · TC '+linked.number:'');
   const label=e.type==='bug'?'Bug':e.type==='legacy'?'Feature setup':'TC';
   const edit=e.type==='testcase'?'data-case-edit="'+esc(e.id)+'"':e.type==='legacy'?'data-legacy="'+esc(e.id)+'"':'data-edit="'+esc(e.id)+'"';
   const del=e.type==='testcase'?'data-case-delete="'+esc(e.id)+'"':'data-delete="'+esc(e.id)+'"';
   const feature=e.feature||(linked?linked.feature:'');
   const sub=editable?(e.type==='testcase'?'TC '+e.number:e.type==='bug'?[e.severity,linked?'TC '+linked.number:''].filter(Boolean).join(' · '):'Add individual test cases'):detail;
   return '<tr><td><strong>'+esc(e.title)+'</strong><small>'+esc(sub)+'</small></td>'+
   (editable?'<td>'+esc(e.project||'—')+'</td><td>'+esc(feature||'—')+'</td><td>'+esc(sprintForDate(e.date)?'S'+sprintForDate(e.date).number+' · '+sprintForDate(e.date).year:'—')+'</td><td>'+(e.type==='testcase'?resultTag(e.result):'—')+'</td>':'')+
   '<td><span class="tag '+(e.type==='bug'?'bug':'feature')+'">'+label+'</span></td><td>'+esc(dateLabel(e.date))+'</td>'+
   (editable?'<td><div class="actions"><button class="btn ghost small" '+edit+' aria-label="Edit evidence">'+icon('edit')+'</button><button class="btn ghost small" '+del+' aria-label="Delete evidence">'+icon('trash')+'</button>'+(e.link?'<a class="btn ghost small" href="'+esc(e.link)+'" target="_blank" rel="noopener noreferrer" aria-label="Open evidence link">'+icon('link')+'</a>':'')+'</div></td>':'')+'</tr>';
 }).join('')+'</tbody></table></div>';
}
let evidenceProject='',evidenceFeature='',evidenceResult='',evidenceYear='',evidenceSprint='';
function resultTag(result){return '<span class="tag result-tag '+(result==='Pass'?'pass':result==='Fail'?'fail':'progress')+'">'+esc(result||'In Progress')+'</span>'}
function renderEvidence(){
 const rows=evidenceRows();
 const featureOf=e=>e.feature||(e.type==='bug'&&e.testCaseId?linkedCase(e.testCaseId)?.feature:'')||'';
 const projects=uniqueNames(rows.map(e=>e.project));
 const features=uniqueNames(rows.filter(e=>!evidenceProject||sameName(e.project,evidenceProject)).map(featureOf));
 if(evidenceFeature&&!features.some(f=>sameName(f,evidenceFeature)))evidenceFeature='';
 const sprintYears=evidenceYear?[Number(evidenceYear)]:availableYears();
 const sprints=sprintYears.flatMap(sprintList).filter(s=>s.year>2026||(s.year===2026&&s.number>=25)).sort((a,b)=>b.start.localeCompare(a.start));
 if(evidenceSprint&&!sprints.some(s=>s.key===evidenceSprint))evidenceSprint='';
 const items=rows.filter(e=>(!evidenceYear||e.date?.slice(0,4)===evidenceYear)&&(!evidenceSprint||sprintForDate(e.date)?.key===evidenceSprint)&&(filter==='all'||e.type===filter||(filter==='testcase'&&e.type==='legacy'))&&
   (!evidenceProject||sameName(e.project,evidenceProject))&&(!evidenceFeature||sameName(featureOf(e),evidenceFeature))&&
   (!evidenceResult||(e.type==='testcase'&&e.result===evidenceResult))&&
   [e.title,e.project,featureOf(e),e.number||'',e.notes||''].join(' ').toLowerCase().includes(search.toLowerCase())).sort((a,b)=>b.date.localeCompare(a.date));
 $('#main').innerHTML='<div class="page-heading"><div><h1>Evidence log</h1><p>Manage the bugs and test cases used in your review.</p></div><div class="actions"><button class="btn secondary" data-action="bulk-case">Bulk test case entry</button><button class="btn" data-action="add">'+icon('plus')+' Log Evidence</button></div></div>'+
 '<div class="evidence-filters"><div class="field"><label for="search">Search</label><input id="search" placeholder="Search evidence" value="'+esc(search)+'"></div>'+
 '<div class="field"><label for="filter">Type</label><select id="filter">'+[['all','All types'],['bug','Bugs'],['testcase','Test cases']].map(([v,l])=>'<option value="'+v+'" '+(filter===v?'selected':'')+'>'+l+'</option>').join('')+'</select></div>'+
 '<div class="field"><label for="filter-project">Project</label><select id="filter-project"><option value="">All projects</option>'+projects.map(p=>'<option '+(sameName(p,evidenceProject)?'selected':'')+' value="'+esc(p)+'">'+esc(p)+'</option>').join('')+'</select></div>'+
 '<div class="field"><label for="filter-feature">Feature</label><select id="filter-feature"><option value="">All features</option>'+features.map(f=>'<option '+(sameName(f,evidenceFeature)?'selected':'')+' value="'+esc(f)+'">'+esc(f)+'</option>').join('')+'</select></div>'+
 '<div class="field"><label for="filter-year">Year</label><select id="filter-year"><option value="">All years</option>'+availableYears().map(y=>'<option value="'+y+'" '+(String(y)===evidenceYear?'selected':'')+'>'+y+'</option>').join('')+'</select></div>'+
 '<div class="field"><label for="filter-sprint">Sprint</label><select id="filter-sprint"><option value="">All sprints</option>'+sprints.map(sp=>'<option value="'+sp.key+'" '+(sp.key===evidenceSprint?'selected':'')+'>'+esc(sprintLabel(sp))+'</option>').join('')+'</select></div>'+
 '<div class="field"><label for="filter-result">Result</label><select id="filter-result"><option value="">All results</option>'+options(caseResults,evidenceResult)+'</select></div>'+
 '<button class="btn secondary" id="clear-evidence-filters">Clear filters</button></div>'+
 '<section class="panel"><div class="panel-head"><h2>Review evidence</h2><span class="muted">'+items.length+' entries</span></div>'+(items.length?evidenceTable(items,true):emptyState('No matching evidence','Add an entry or adjust your filters.','<button class="btn secondary small" data-action="add">'+icon('plus')+' Log evidence</button>'))+'</section>';
 $('#search').addEventListener('input',e=>{search=e.target.value;const pos=e.target.selectionStart;renderEvidence();$('#search').focus();$('#search').setSelectionRange(pos,pos)});
 $('#filter').addEventListener('change',e=>{filter=e.target.value;renderEvidence()});
 $('#filter-project').onchange=e=>{evidenceProject=e.target.value;evidenceFeature='';renderEvidence()};
 $('#filter-feature').onchange=e=>{evidenceFeature=e.target.value;renderEvidence()};
 $('#filter-year').onchange=e=>{evidenceYear=e.target.value;evidenceSprint='';renderEvidence()};
 $('#filter-sprint').onchange=e=>{evidenceSprint=e.target.value;renderEvidence()};
 $('#filter-result').onchange=e=>{evidenceResult=e.target.value;renderEvidence()};
 $('#clear-evidence-filters').onclick=()=>{search='';filter='all';evidenceProject='';evidenceFeature='';evidenceResult='';evidenceYear='';evidenceSprint='';renderEvidence()};
}
function renderObjectives(){
 if(!permitted(objectives.find(o=>o.id===selected)))selected='1.1';
 const o=objectives.find(x=>x.id===selected),a=answers(), v=value(o.id), total=objectives.filter(permitted).length;
 const auto=['3.1','3.2','3.6'].includes(o.id);
 let extra='';
 if(o.id==='3.1')extra='<div class="notice">Generated from your logged features and test case counts, grouped by project. You can edit the wording.</div><button class="btn secondary small" data-page="evidence">Open evidence log</button>';
 if(o.id==='3.2')extra='<div class="notice">Generated from the total logged bugs and their project names.</div><button class="btn secondary small" data-page="evidence">Open evidence log</button>';
 if(o.id==='3.6'){
   const c=a.compliance||{};
   extra='<div class="field" style="margin-top:15px"><span class="field-label">Did you follow company standards, procedures and policies?</span><div class="choice">'+['Yes','Partially','No'].map(x=>'<label><input type="radio" name="compliance" value="'+x+'" '+(c.choice===x?'checked':'')+'> '+x+'</label>').join('')+'</div>'+
   (c.choice&&c.choice!=='Yes'?'<label for="reason">Add an explanation</label><textarea id="reason" placeholder="Describe the circumstances">'+esc(c.reason||'')+'</textarea>':'')+'</div>';
 }
 $('#main').innerHTML='<div class="page-heading"><div><h1>Performance objectives</h1><p>Complete the Actual column for your review.</p></div><button class="btn" data-action="preview">'+icon('file')+' Preview & export</button></div>'+
 '<div class="toolbar objective-view-toolbar"><span class="tag '+(state.profile.role==='senior'?'lead':'junior')+'">'+(state.profile.role==='senior'?'Senior View':'Junior View')+'</span><span class="hint">'+completed()+' of '+total+' objectives filled</span><label class="year-control">Review year <select id="objective-year">'+availableYears().map(y=>'<option value="'+y+'" '+(String(y)===objectiveYear()?'selected':'')+'>'+y+'</option>').join('')+'</select></label><button class="btn ghost small" data-page="settings">Workspace settings</button></div>'+
 '<div class="objective-layout"><section class="panel"><div class="panel-head"><h3>Objectives</h3></div><div class="objective-nav">'+objectives.map(x=>'<button class="objective-link '+(selected===x.id?'active':'')+'" data-objective="'+x.id+'" '+(!permitted(x)?'disabled style="opacity:.55"':'')+'><b>'+x.id+'</b><span>'+esc(x.title)+(x.lead?' · Lead':'')+'</span>'+(permitted(x)&&value(x.id).trim()?'<b class="mark">✓</b>':'')+'</button>').join('')+'</div></section>'+
 '<section class="panel objective-detail"><span class="tag '+(o.lead?'lead':'junior')+'">'+(o.lead?'Lead objective':'Employee objective')+'</span><h2>'+o.id+' '+esc(o.title)+'</h2><p class="muted">'+esc(o.description)+'</p><div class="target-box"><b>Target</b>'+esc(o.target)+'</div>'+extra+
 '<div class="field" style="margin-top:16px"><label for="actual">Actual</label><textarea id="actual" rows="8" '+(o.id==='3.2'?'readonly':'')+' placeholder="Describe your contribution during the review period">'+esc(v)+'</textarea><small>'+(o.id==='3.2'?'Calculated from your logged defects for the selected year.':auto?'Generated text can be edited. Your edits are saved locally.':'Your answer is saved automatically on this device.')+'</small></div>'+
 '<div class="inline-actions">'+(['3.1','3.6'].includes(o.id)?'<button class="btn secondary small" data-action="regenerate">Use generated text</button>':'')+'<button class="btn secondary small" data-action="next">Next objective '+icon('chevron')+'</button></div></section></div>';
 $('#objective-year').onchange=e=>{migrateWorkspace();state.objectiveYear=e.target.value;save();renderObjectives()};
 $('#actual').addEventListener('input',e=>{answers()[selected]=e.target.value;save()});
 document.querySelectorAll('input[name="compliance"]').forEach(el=>el.addEventListener('change',e=>{
   const a=answers();a.compliance={...(a.compliance||{}),choice:e.target.value};delete a['3.6'];save();renderObjectives();
 }));
 if($('#reason'))$('#reason').addEventListener('input',e=>{const a=answers();a.compliance.reason=e.target.value;delete a['3.6'];$('#actual').value=generated36(a.compliance);save()});
}
function renderSettings(){
 const p=state.profile;
 $('#main').innerHTML='<div class="page-heading"><div><h1>Workspace settings</h1><p>Manage your workspace and local data.</p></div></div><div class="section-stack">'+
 '<section class="panel"><div class="panel-head"><h2>Workspace profile</h2></div><form id="settings-form" class="panel-body form-grid">'+
 field('Employee name','name','text',p.name,'Your name')+
 '<div class="field"><label for="role">Employee view</label><select id="role" name="role"><option value="junior" '+(p.role==='junior'?'selected':'')+'>Junior</option><option value="senior" '+(p.role==='senior'?'selected':'')+'>Senior</option></select><small>Senior view includes all green and blue objectives.</small></div>'+
 '<div class="span"><button class="btn" type="submit">Save settings</button></div></form></section>'+
 '<section class="panel"><div class="panel-head"><h2>Local data</h2></div><div class="panel-body"><p class="subtle">Your evidence and answers are stored in this browser. Export a backup to move them to another browser or recover them later.</p><div class="inline-actions"><button class="btn secondary" data-action="backup">'+icon('download')+' Export backup</button><button class="btn secondary" data-action="restore">Restore backup</button><input type="file" id="restore-file" accept=".json,application/json" hidden></div></div></section></div>';
 $('#settings-form').addEventListener('submit',e=>{
   e.preventDefault();const f=new FormData(e.target);
   migrateWorkspace();
   state.profile={name:String(f.get('name')).trim(),role:f.get('role')};
   save();notify('Workspace settings saved');render();
 });
 $('#restore-file').addEventListener('change',restoreFile);
}
function field(label,name,type,val,placeholder,required=false){
 return '<div class="field"><label for="'+name+'">'+label+'</label><input id="'+name+'" name="'+name+'" type="'+type+'" value="'+esc(val)+'" placeholder="'+esc(placeholder)+'" '+(required?'required':'')+'></div>';
}
function projectList(){return '<datalist id="projects">'+[...new Set(state.evidence.map(e=>e.project))].map(p=>'<option value="'+esc(p)+'"></option>').join('')+'</datalist>'}
function closeModal(){ $('#modal-root').innerHTML='';modalKind='';editingId=null; }
function modal(title,body,footer){
 $('#modal-root').innerHTML='<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><div class="panel-head"><h2>'+esc(title)+'</h2><button class="btn ghost small" data-action="close" aria-label="Close">✕</button></div>'+body+footer+'</section></div>';
 $('#modal-root .modal-backdrop').addEventListener('click',e=>{if(e.target.classList.contains('modal-backdrop'))closeModal()});
 const first=$('#modal-root input:not([type="hidden"]), #modal-root textarea, #modal-root button');if(first)first.focus();
}
function newId(){return Date.now().toString(36)+Math.random().toString(36).slice(2,10)}
function validLink(s){try{return ['http:','https:'].includes(new URL(s).protocol)}catch(e){return false}}
function confirmModal(title,message,action){
 modalKind='confirm';
 modal(title,'<div class="modal-body"><p>'+esc(message)+'</p></div>','<div class="modal-footer"><button class="btn secondary" data-action="close">Cancel</button><button class="btn danger" id="confirm-action">Confirm</button></div>');
 $('#confirm-action').addEventListener('click',()=>{closeModal();action()});
}
function preview(){
 modalKind='preview';
 const review=[1,2,3].map(n=>'<div class="preview-row"><b>Section '+n+' · Reviewer Comments &amp; Rating</b><p>Reserved for manager in Word</p></div>').join('');
 modal('Word document preview','<div class="modal-body"><p class="subtle">All objectives appear in the document. Blue Actual cells remain empty in junior exports.</p>'+
 objectives.map(o=>'<div class="preview-row"><b>'+o.id+' '+esc(o.title)+'</b><p class="'+(permitted(o)&&value(o.id)?'':'muted')+'">'+esc(permitted(o)?value(o.id)||'Empty Actual':'Lead objective · Empty Actual')+'</p></div>').join('')+
 review+'<div class="preview-row"><b>Final Comments</b><p>Reserved for manager in Word</p></div></div>',
 '<div class="modal-footer"><button class="btn secondary" data-action="close">Close</button><button class="btn" data-action="export">'+icon('download')+' Download Word</button></div>');
}
function download(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
async function backup(month){
 try{
   const snapshot=month?monthlySnapshot(month):JSON.parse(JSON.stringify(state));
   snapshot.matrixOriginals=await backupMatrixImages(snapshot);
   download(new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'}),(month?monthName(month)+' Backup - Traze.json':'Traze-backup-'+today()+'.json'));
   notify('Backup downloaded');
 }catch(err){notify(err.message||'Unable to back up screenshots.')}
}
async function restoreFile(e){
 const file=e.target.files[0];if(!file)return;
 try{
   const d=JSON.parse(await file.text()),p=d.profile;
   if(d.version!==1||!p||!['junior','senior'].includes(p.role)||!Array.isArray(d.evidence)||!d.answers||typeof d.answers!=='object')throw Error();
   if(d.evidence.some(x=>!x||!['bug','feature'].includes(x.type)||typeof x.title!=='string'||typeof x.project!=='string'||typeof x.date!=='string'||typeof x.id!=='string'||(x.link&&!validLink(x.link))))throw Error();
   if(typeof p.name!=='string')throw Error();
   confirmModal('Restore backup',d.backupMonth?'This adds missing evidence from the monthly backup. Existing entries are kept.':'This replaces the current workspace with the selected backup.',async()=>{
     try{await restoreMatrixImages(d);const previous=JSON.parse(JSON.stringify(state));if(d.backupMonth)mergeMonthlyBackup(d);else state=d;migrateWorkspace();if(!save()){state=previous;return}render();notify('Backup restored')}
     catch(err){notify(err.message||'Unable to restore screenshots.')}
   });
 }catch(err){notify('This file is not a valid Traze backup.')}
 e.target.value='';
}
const encoder=new TextEncoder();
function xmlText(s){
 return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c])).replace(/\r\n|\r|\n/g,'</w:t><w:br/><w:t xml:space="preserve">');
}
function decode64(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
function zipStore(entries){
 const chunks=[],central=[];let offset=0,centralSize=0;
 const crcTable=Uint32Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
 function crc(data){let c=0xffffffff;for(const b of data)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
 function header(n){const b=new Uint8Array(n);return [b,new DataView(b.buffer)]}
 for(const [name,data] of entries){
   const n=encoder.encode(name),sum=crc(data);
   const [lh,l]=header(30);l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x800,true);l.setUint16(12,33,true);l.setUint32(14,sum,true);l.setUint32(18,data.length,true);l.setUint32(22,data.length,true);l.setUint16(26,n.length,true);
   chunks.push(lh,n,data);
   const [ch,c]=header(46);c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x800,true);c.setUint16(14,33,true);c.setUint32(16,sum,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,n.length,true);c.setUint32(42,offset,true);
   central.push(ch,n);centralSize+=46+n.length;offset+=30+n.length+data.length;
 }
 const [end,v]=header(22);v.setUint32(0,0x06054b50,true);v.setUint16(8,entries.length,true);v.setUint16(10,entries.length,true);v.setUint32(12,centralSize,true);v.setUint32(16,offset,true);
 return new Blob([...chunks,...central,end],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
function formatExportLayout(xml){
 let commentIndex=0;
 function paragraphFlags(p,breakBefore=false){
   p=p.replace(/<w:(?:keepNext|keepLines|pageBreakBefore)(?:\s[^>]*)?\/>/g,'');
   const flags='<w:keepNext/><w:keepLines/>'+(breakBefore?'<w:pageBreakBefore/>':'');
   if(/<w:pPr(?:[ >])/.test(p))return p.replace(/(<w:pPr(?: [^>]*)?>)/,'$1'+flags);
   return p.replace(/(<w:p(?: [^>]*)?>)/,'$1<w:pPr>'+flags+'</w:pPr>');
 }
 return xml.replace(/<w:tbl[ >][\s\S]*?<\/w:tbl>|<w:p[ >][\s\S]*?<\/w:p>/g,block=>{
   if(block.startsWith('<w:tbl')){
     if(!block.includes('@@ACTUAL_')){
       commentIndex++;
       block=block.replace(/w:w="4200"/g,'w:w="9360"');
       block=block.replace(/(<w:tblPr>[\s\S]*?)(<\/w:tblPr>)/,'$1<w:tblLayout w:type="fixed"/>$2');
       block=block.replace(/(<w:t(?: [^>]*)?>)([\s\S]*?)(<\/w:t>)/,(_,a,b,c)=>a+'@@COMMENT_'+commentIndex+'@@'+c);
       block=block.replace(/<w:trPr>/,'<w:trPr><w:cantSplit/>');
       return block;
     }
     return block.replace(/<w:tr[ >][\s\S]*?<\/w:tr>/,(row)=>{
       row=row.replace(/<w:p[ >][\s\S]*?<\/w:p>/g,p=>paragraphFlags(p));
       return row;
     });
   }
   if(block.includes('2. Self &amp; Team Development')||block.includes('3. Meet Business Goals/Operations')||block.includes('Final Comments:'))return paragraphFlags(block,true);
   if(block.includes('Reviewer Comments &amp; Rating')||block.includes('1. Value Creation &amp; Contribution'))return paragraphFlags(block);
   if(!/<w:t[ >]/.test(block)&&!/<w:(?:br|drawing|pict|sectPr)[ >]/.test(block)){
     return '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="40" w:lineRule="exact"/></w:pPr></w:p>';
   }
   return block;
 });
}
function exportWord(){
 let links=[];
 function wordRuns(s){
   let result='',last=0;const re=/https?:\/\/[^\s,)]+/g;let m;
   while((m=re.exec(s))){
     const url=m[0].replace(/[.;]+$/,'');if(!validLink(url))continue;
     result+=xmlText(s.slice(last,m.index));
     const id='TrazeLink'+(links.length+1);links.push([id,url]);
     result+='</w:t></w:r><w:hyperlink xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="'+id+'"><w:r><w:rPr><w:color w:val="0563C1"/><w:u w:val="single"/></w:rPr><w:t xml:space="preserve">'+xmlText(url)+'</w:t></w:r></w:hyperlink><w:r><w:t xml:space="preserve">';
     last=m.index+url.length;
   }
   return result+xmlText(s.slice(last));
 }
 const replacements={};for(const o of objectives)replacements[o.id]=permitted(o)?wordRuns(value(o.id)):'';
 const commentRuns=['','','',''];
 const entries=window.TRAZE_TEMPLATE.entries.map(([name,b64])=>{
   let data=decode64(b64);
   if(name==='word/document.xml'){
     let xml=new TextDecoder().decode(data);
     xml=formatExportLayout(xml);
     xml=xml.replace(/@@COMMENT_(\d+)@@/g,(_,n)=>commentRuns[Number(n)-1]||'');
     xml=xml.replace(/@@ACTUAL_([123]\.\d+)@@/g,(_,id)=>replacements[id]||'');data=encoder.encode(xml);
   }else if(name==='word/_rels/document.xml.rels'&&links.length){
     let xml=new TextDecoder().decode(data);
     const rels=links.map(([id,url])=>'<Relationship Id="'+id+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="'+xmlText(url)+'" TargetMode="External"/>').join('');
     xml=xml.replace('</Relationships>',rels+'</Relationships>');data=encoder.encode(xml);
   }
   return [name,data];
 });
 const employeeName=state.profile.name.trim().replace(/[<>:"/\\|?*\u0000-\u001F]/g,'').replace(/[. ]+$/g,'')||'EMPLOYEE NAME';
 download(zipStore(entries),employeeName+' - PERFORMANCE OBJECTIVES.docx');
 notify('Word document downloaded');
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-page],[data-action],[data-objective],[data-edit],[data-delete],[data-case-edit],[data-case-delete],[data-legacy]');if(!b||b.disabled)return;
 if(b.dataset.page){page=b.dataset.page;closeModal();render();window.scrollTo(0,0);return}
 if(b.dataset.objective){selected=b.dataset.objective;renderObjectives();return}
 if(b.dataset.caseEdit){testCaseModal(b.dataset.caseEdit);return}
 if(b.dataset.caseDelete){deleteTestCase(b.dataset.caseDelete);return}
 if(b.dataset.legacy){testCaseModal(null,b.dataset.legacy);return}
 if(b.dataset.edit){bugModal(b.dataset.edit);return}
 if(b.dataset.delete){const id=b.dataset.delete;
   const entry=state.evidence.find(x=>x.id===id);
   if(entry&&entry.type==='feature'&&(entry.testCases||[]).some(c=>state.evidence.some(b=>b.type==='bug'&&b.testCaseId===c.id))){notify('Relink the associated bugs before deleting this feature.');return}
   confirmModal('Delete evidence','Remove this entry from your local evidence log?',()=>{state.evidence=state.evidence.filter(x=>x.id!==id);save();render();notify('Evidence deleted')});return}
 switch(b.dataset.action){
   case 'add':evidenceModal();break;
   case 'log-bug':bugModal();break;
   case 'log-case':testCaseModal();break;
   case 'bulk-case':bulkCaseModal();break;
   case 'excel':exportMatrix();break;
   case 'close':closeModal();break;
   case 'preview':preview();break;
   case 'export':exportWord();closeModal();break;
   case 'backup':backup();break;
   case 'restore':$('#restore-file').click();break;
   case 'regenerate':delete answers()[selected];save();renderObjectives();notify('Generated text restored');break;
   case 'next':{const list=objectives.filter(permitted);selected=list[(list.findIndex(x=>x.id===selected)+1)%list.length].id;renderObjectives();break}
 }
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modalKind)closeModal()});
$('#profile').addEventListener('click',()=>{page='settings';closeModal();render();window.scrollTo(0,0)});
render();
// Check while the workspace is open and when returning to it after month end.
setTimeout(checkBackupReminder,700);
setInterval(checkBackupReminder,60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkBackupReminder()});
