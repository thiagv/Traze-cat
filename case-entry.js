'use strict';
function linkedCase(id){return allCases().find(c=>c.id===id)}
function evidenceRows(){
 const bugs=state.evidence.filter(e=>e.type==='bug').map(b=>({...b}));
 const cases=allCases().map(c=>({...c,type:'testcase',date:c.date||(state.evidence.find(f=>f.id===c.featureId)||{}).date||'',title:c.title}));
 const legacy=state.evidence.filter(f=>f.type==='feature'&&!(f.testCases||[]).length&&Number(f.cases)>0)
   .map(f=>({...f,type:'legacy',feature:f.title}));
 return [...bugs,...cases,...legacy];
}
function sameName(a,b){return String(a||'').trim().toLowerCase()===String(b||'').trim().toLowerCase()}
function choiceMarkup(values,selected,newLabel){
 return '<option value="">Select or create</option>'+values.map(v=>'<option value="'+esc(v)+'" '+(sameName(v,selected)?'selected':'')+'>'+esc(v)+'</option>').join('')+
 '<option value="__new">+ '+esc(newLabel)+'</option>';
}
function uniqueNames(values){
 const out=[];for(const v of values){if(v&&!out.some(x=>sameName(x,v)))out.push(v)}return out.sort((a,b)=>a.localeCompare(b));
}
function caseFields(c={},feature={},prefix='tc'){
 const features=state.evidence.filter(e=>e.type==='feature');
 const featureNames=uniqueNames(features.map(f=>f.title));
 const projects=uniqueNames(state.evidence.map(e=>e.project));
 const featureName=feature.title||'',project=feature.project||'';
 return '<div class="case-entry form-grid" id="'+prefix+'-fields">'+
 '<div class="field span"><label for="'+prefix+'-feature">Feature name</label><select id="'+prefix+'-feature">'+choiceMarkup(featureNames,featureName,'Create feature')+'</select></div>'+
 '<div class="field span" id="'+prefix+'-feature-new" hidden><label for="'+prefix+'-feature-name">New feature name</label><input id="'+prefix+'-feature-name" placeholder="e.g. Rental Ending"></div>'+
 '<div class="field span"><label for="'+prefix+'-project">Project name</label><select id="'+prefix+'-project">'+choiceMarkup(projects,project,'Create project')+'</select></div>'+
 '<div class="field span" id="'+prefix+'-project-new" hidden><label for="'+prefix+'-project-name">New project name</label><input id="'+prefix+'-project-name" placeholder="e.g. Rental"></div>'+
 '<div class="field span"><label for="'+prefix+'-date">Work date</label><input id="'+prefix+'-date" type="date" required value="'+esc(c.date||feature.date||today())+'"><small class="date-sprint-hint" id="'+prefix+'-sprint-hint"></small></div>'+
 '<div class="field"><label for="'+prefix+'-number">Test case no.</label><input id="'+prefix+'-number" required value="'+esc(c.number||'')+'" placeholder="e.g. 1.1"></div>'+
 '<div class="field"><label for="'+prefix+'-result">Result</label><select id="'+prefix+'-result">'+options(caseResults,c.result||'In Progress')+'</select></div>'+
 '<div class="field span"><label for="'+prefix+'-title">Test case title</label><input id="'+prefix+'-title" required value="'+esc(c.title||'')+'" placeholder="Describe the test case"></div></div>';
}
function bindCaseFields(prefix){
 const feature=$('#'+prefix+'-feature'),project=$('#'+prefix+'-project');
 function update(){
   for(const [select,key] of [[feature,'feature'],[project,'project']]){
     const isNew=select.value==='__new',box=$('#'+prefix+'-'+key+'-new'),input=$('#'+prefix+'-'+key+'-name');
     box.hidden=!isNew;input.required=isNew;input.disabled=!isNew;select.required=true;
   }
 }
 feature.onchange=update;project.onchange=update;update();
 const date=$('#'+prefix+'-date'),hint=$('#'+prefix+'-sprint-hint');
 const updateDate=()=>{const sp=sprintForDate(date.value);hint.textContent=sp?sprintLabel(sp):''};
 date.onchange=updateDate;updateDate();
}
function readCaseFields(prefix,id){
 const val=key=>$('#'+prefix+'-'+key).value.trim();
 const feature=val('feature')==='__new'?val('feature-name'):val('feature');
 const project=val('project')==='__new'?val('project-name'):val('project');
 const previous=id?linkedCase(id):null;
 const c={id:id||newId(),number:val('number'),title:val('title'),result:val('result'),date:val('date'),...(previous&&previous.matrix?{matrix:previous.matrix}:{})};
 if(!feature||!project||!c.number||!c.title||!c.date){notify('Complete all test case fields.');return null}
 const group=state.evidence.find(f=>f.type==='feature'&&sameName(f.title,feature)&&sameName(f.project,project));
 if(group&&(group.testCases||[]).some(x=>x.id!==c.id&&sameName(x.number,c.number))){
   notify('This test case number already exists for the selected feature and project.');return null;
 }
 return {feature,project,c,group};
}
function storeCase(d){
 let group=d.group;
 if(!group){group={id:newId(),type:'feature',title:d.feature,project:d.project,date:d.c.date,cases:0,testCases:[],link:'',notes:''};state.evidence.push(group)}
 for(const f of state.evidence.filter(x=>x.type==='feature')){
   const had=(f.testCases||[]).length;
   f.testCases=(f.testCases||[]).filter(c=>c.id!==d.c.id);
   if(had)f.cases=f.testCases.length;
 }
 group.testCases.push(d.c);group.cases=group.testCases.length;
 return group;
}
function testCaseModal(id,legacyId){
 modalKind='testcase';
 const c=id?linkedCase(id):null;
 const f=state.evidence.find(x=>x.id===(c?c.featureId:legacyId))||{};
 modal(c?'Edit test case':'Log test case','<form id="case-form"><div class="modal-body">'+caseFields(c||{},f)+'</div>'+
 '<div class="modal-footer"><button type="button" class="btn secondary" data-action="close">Cancel</button><button class="btn" type="submit">Save test case</button></div></form>','');
 bindCaseFields('tc');
 $('#case-form').onsubmit=e=>{
   e.preventDefault();const d=readCaseFields('tc',id);if(!d)return;
   storeCase(d);save();closeModal();render();notify('Test case saved');
 };
}
function bugModal(id){
 modalKind='bug';
 const b=state.evidence.find(x=>x.id===id)||{title:'',date:today(),severity:'',link:'',notes:'',testCaseId:''};
 const cases=allCases();
 modal(id?'Edit bug':'Log bug','<form id="bug-form"><div class="modal-body form-grid">'+
 '<div class="field span"><label for="bug-title">Bug name</label><input id="bug-title" required value="'+esc(b.title)+'"></div>'+
 '<div class="field"><label for="bug-date">Work date</label><input id="bug-date" type="date" required value="'+esc(b.date||today())+'"><small id="bug-sprint-hint"></small></div>'+
 '<div class="field"><label for="bug-severity">Severity</label><select id="bug-severity" required>'+options(severities,b.severity||'','Select severity')+'</select></div>'+
 '<div class="field span"><label for="bug-case">Related test case</label><select id="bug-case"><option value="">No related test case</option>'+
 cases.map(c=>'<option value="'+esc(c.id)+'" '+(b.testCaseId===c.id?'selected':'')+'>'+esc(c.project+' · '+c.feature+' · '+c.number+' — '+c.title)+'</option>').join('')+
 '<option value="__new">+ Create test case</option></select></div>'+
 '<div id="bug-project-fields" class="span form-grid"><div class="field span"><label for="bug-project">Project name</label><select id="bug-project">'+choiceMarkup(uniqueNames(state.evidence.map(e=>e.project)),b.project,'Create project')+'</select></div>'+
 '<div class="field span" id="bug-project-new" hidden><label for="bug-project-name">New project name</label><input id="bug-project-name" placeholder="Project name"></div></div><div id="bug-new-case" class="span"></div>'+
 '<div class="field span"><label for="bug-link">Bug link</label><input id="bug-link" type="url" required placeholder="https://" value="'+esc(b.link||'')+'"></div>'+
 '<div class="field span"><label for="bug-notes">Notes</label><textarea id="bug-notes">'+esc(b.notes||'')+'</textarea></div></div>'+
 '<div class="modal-footer"><button type="button" class="btn secondary" data-action="close">Cancel</button><button type="submit" class="btn">Save bug</button></div></form>','');
 function updateProject(){
   const isNew=$('#bug-project').value==='__new';
   $('#bug-project-new').hidden=!isNew;$('#bug-project-name').disabled=!isNew;$('#bug-project-name').required=isNew;
   $('#bug-project').required=true;
 }
 function showNew(){
   const box=$('#bug-new-case'),unlinked=$('#bug-case').value==='';
   $('#bug-project-fields').hidden=!unlinked;
   $('#bug-project').disabled=!unlinked;$('#bug-project-name').disabled=!unlinked;
   if(unlinked)updateProject();
   if($('#bug-case').value==='__new'){box.innerHTML='<div class="new-case-panel">'+caseFields({date:$('#bug-date').value},{},'inline')+'</div>';bindCaseFields('inline')}
   else box.innerHTML='';
 }
 const updateBugDate=()=>{const sp=sprintForDate($('#bug-date').value);$('#bug-sprint-hint').textContent=sp?sprintLabel(sp):''};
 $('#bug-date').onchange=updateBugDate;updateBugDate();
 $('#bug-project').onchange=updateProject;
 $('#bug-case').onchange=showNew;showNew();
 $('#bug-form').onsubmit=e=>{
   e.preventDefault();let caseId=$('#bug-case').value,project='';
   const link=$('#bug-link').value.trim(),title=$('#bug-title').value.trim();
   if(!title){notify('Enter a bug name.');return}
   if(!validLink(link)){$('#bug-link').setCustomValidity('Enter a full http or https link.');$('#bug-link').reportValidity();return}
   if(caseId==='__new'){
     const d=readCaseFields('inline');if(!d)return;
     storeCase(d);caseId=d.c.id;project=d.project;
   }else if(caseId){
     const c=linkedCase(caseId);if(!c){notify('Select an existing test case or choose no related test case.');return}project=c.project;
   }else{
     project=$('#bug-project').value==='__new'?$('#bug-project-name').value.trim():$('#bug-project').value;
     if(!project){notify('Select or create a project for this bug.');return}
   }
   const entry={id:id||newId(),type:'bug',title,project,date:$('#bug-date').value,severity:$('#bug-severity').value,link,notes:$('#bug-notes').value.trim(),testCaseId:caseId,cases:0};
   if(id)state.evidence=state.evidence.map(x=>x.id===id?entry:x);else state.evidence.push(entry);
   save();closeModal();render();notify('Bug saved');
 };
 $('#bug-link').oninput=()=>$('#bug-link').setCustomValidity('');
}
function evidenceModal(id){
 if(id){bugModal(id);return}
 modalKind='choose';
 modal('Log evidence','<div class="modal-body section-stack"><p class="subtle">Choose what you want to log.</p>'+
 '<button class="btn secondary" data-action="log-bug">'+icon('bug')+' Log bug</button>'+
 '<button class="btn" data-action="log-case">'+icon('feature')+' Log test case</button><button class="btn secondary" data-action="bulk-case">Bulk test case entry</button></div>','');
}
function deleteTestCase(id){
 const c=linkedCase(id);if(!c)return;
 if(state.evidence.some(b=>b.type==='bug'&&b.testCaseId===id)){notify('Relink associated bugs before deleting this test case.');return}
 confirmModal('Delete test case','Remove this test case from the workspace?',()=>{
   const f=state.evidence.find(x=>x.id===c.featureId);
   if(f){f.testCases=(f.testCases||[]).filter(x=>x.id!==id);f.cases=f.testCases.length}
   save();render();notify('Test case deleted');
 });
}

function bulkCaseModal(){
 modalKind='bulk-case';
 modal('Bulk test case entry','<form id="bulk-form"><div class="modal-body section-stack">'+
 '<p class="subtle">Choose the shared feature, project and work date, then add your test cases.</p>'+
 caseFields({},{} ,'bulk')+
 '<div class="bulk-list" id="bulk-list"></div><button type="button" class="btn secondary small" id="bulk-add">Add another test case</button>'+
 '</div><div class="modal-footer"><button type="button" class="btn secondary" data-action="close">Cancel</button><button class="btn" type="submit">Save test cases</button></div></form>','');
 bindCaseFields('bulk');
 for(const key of ['number','title','result']){
   const el=$('#bulk-'+key);el.closest('.field').hidden=true;el.disabled=true;el.required=false;
 }
 const list=$('#bulk-list');
 function addRow(){
   const row=document.createElement('div');row.className='bulk-row';
   row.innerHTML='<div class="field"><label>Test case no.</label><input class="bulk-number" required placeholder="e.g. 1.1"></div>'+
   '<div class="field"><label>Test case title</label><input class="bulk-title" required placeholder="Describe the test case"></div>'+
   '<div class="field"><label>Result</label><select class="bulk-result">'+options(caseResults,'In Progress')+'</select></div>'+
   '<button type="button" class="btn ghost small bulk-remove" aria-label="Remove test case">Remove</button>';
   row.querySelector('.bulk-remove').onclick=()=>{if(list.children.length>1)row.remove();else notify('Keep at least one test case.')};
   list.appendChild(row);
 }
 addRow();addRow();$('#bulk-add').onclick=addRow;
 $('#bulk-form').onsubmit=e=>{
   e.preventDefault();
   const val=k=>$('#bulk-'+k).value.trim();
   const feature=val('feature')==='__new'?val('feature-name'):val('feature');
   const project=val('project')==='__new'?val('project-name'):val('project'),date=val('date');
   if(!feature||!project||!date){notify('Complete the shared fields.');return}
   const cases=[...list.children].map(row=>({id:newId(),number:row.querySelector('.bulk-number').value.trim(),title:row.querySelector('.bulk-title').value.trim(),result:row.querySelector('.bulk-result').value,date}));
   if(cases.some(c=>!c.number||!c.title)){notify('Complete each test case number and title.');return}
   const group=state.evidence.find(f=>f.type==='feature'&&sameName(f.title,feature)&&sameName(f.project,project));
   const numbers=(group?.testCases||[]).map(c=>c.number.toLowerCase());
   for(const c of cases){const n=c.number.toLowerCase();if(numbers.includes(n)){notify('Duplicate test case number: '+c.number);return}numbers.push(n)}
   const previous=JSON.parse(JSON.stringify(state));let target=group;
   for(const c of cases)target=storeCase({feature,project,c,group:target});
   if(!save()){state=previous;return}
   closeModal();render();notify(cases.length+' test cases saved');
 };
}
