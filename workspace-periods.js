'use strict';
// Calendar arithmetic uses UTC days so daylight saving changes cannot shorten a sprint.
const sprintAnchor=Date.UTC(2027,0,6),dayMs=86400000,sprintDays=14;
function dateDay(s){return Date.parse(String(s).slice(0,10)+'T00:00:00Z')/dayMs}
function dayString(n){return new Date(n*dayMs).toISOString().slice(0,10)}
function sprintForDate(s){
 const day=dateDay(s);if(!Number.isFinite(day))return null;
 const start=sprintAnchor/dayMs+Math.floor((day-sprintAnchor/dayMs)/sprintDays)*sprintDays;
 const year=Number(dayString(start).slice(0,4));
 const jan=dateDay(year+'-01-01');
 const first=sprintAnchor/dayMs+Math.ceil((jan-sprintAnchor/dayMs)/sprintDays)*sprintDays;
 return {year,number:Math.floor((start-first)/sprintDays)+1,start:dayString(start),end:dayString(start+13),key:dayString(start)};
}
function sprintList(year){
 const start=dateDay(year+'-01-01'),end=dateDay(year+'-12-31');
 if(!Number.isFinite(start)||!Number.isFinite(end))return [];
 let current=sprintForDate(dayString(start)),out=[];
 while(current&&dateDay(current.start)<=end){out.push(current);current=sprintForDate(dayString(dateDay(current.start)+14))}
 return out;
}
function sprintLabel(s){return 'Sprint '+s.number+' · '+s.year+' ('+s.start+' – '+s.end+')'}
function availableYears(){
 const current=Number(today().slice(0,4)),years=new Set([current,current+1]);
 for(const e of state.evidence){
   if(/^\d{4}-/.test(e.date||''))years.add(Number(e.date.slice(0,4)));
   for(const c of e.testCases||[])if(/^\d{4}-/.test(c.date||''))years.add(Number(c.date.slice(0,4)));
 }
 for(const y of Object.keys(state.answersByYear||{}))if(/^\d{4}$/.test(y))years.add(Number(y));
 return [...years].sort((a,b)=>b-a);
}
function objectiveYear(){return String(state.objectiveYear||today().slice(0,4))}
function objectiveBugs(){return state.evidence.filter(e=>e.type==='bug'&&e.date?.slice(0,4)===objectiveYear())}
function objectiveFeatures(){
 const year=objectiveYear();
 return state.evidence.filter(e=>e.type==='feature').map(f=>{
   const cases=(f.testCases||[]).filter(c=>(c.date||f.date||'').slice(0,4)===year);
   const legacy=!(f.testCases||[]).length&&f.date?.slice(0,4)===year?Number(f.cases)||0:0;
   return {...f,testCases:cases,cases:cases.length||legacy};
 }).filter(f=>f.cases>0);
}
function monthKey(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')}
function previousMonth(d){return monthKey(new Date(d.getFullYear(),d.getMonth()-1,1))}
function dueMonth(d){return d.getDate()===new Date(d.getFullYear(),d.getMonth()+1,0).getDate()?monthKey(d):previousMonth(d)}
function monthName(key){const [y,m]=key.split('-').map(Number);return new Date(y,m-1,1).toLocaleString('en-US',{month:'short'})}
function monthlySnapshot(key){
 const snapshot=JSON.parse(JSON.stringify(state));
 const needed=new Set(snapshot.evidence.filter(e=>e.type==='bug'&&e.date?.slice(0,7)===key).map(e=>e.testCaseId).filter(Boolean));
 snapshot.evidence=snapshot.evidence.flatMap(e=>{
   if(e.type==='bug')return e.date?.slice(0,7)===key?[e]:[];
   const cases=(e.testCases||[]).filter(c=>(c.date||e.date||'').slice(0,7)===key||needed.has(c.id));
   if(cases.length)return [{...e,testCases:cases,cases:cases.length}];
   return !(e.testCases||[]).length&&e.date?.slice(0,7)===key?[e]:[];
 });
 snapshot.answers={};snapshot.answersByYear={};snapshot.backupMonth=key;
 return snapshot;
}
function mergeMonthlyBackup(d){
 for(const e of d.evidence){
   const existing=state.evidence.find(x=>x.id===e.id);
   if(!existing){state.evidence.push(e);continue}
   if(e.type==='feature'&&existing.type==='feature'){
     const ids=new Set((existing.testCases||[]).map(c=>c.id));
     existing.testCases=[...(existing.testCases||[]),...(e.testCases||[]).filter(c=>!ids.has(c.id))];
     if(existing.testCases.length)existing.cases=existing.testCases.length;
   }
 }
}
function checkBackupReminder(){
 if(!storageOK||modalKind)return;
 const now=new Date(),due=dueMonth(now);
 if(!state.backupReminder){
   state.backupReminder={lastHandled:now.getDate()===new Date(now.getFullYear(),now.getMonth()+1,0).getDate()?previousMonth(now):due};
   save();
 }
 if(state.backupReminder.lastHandled>=due)return;
 modalKind='monthly-backup';
 modal('Monthly backup reminder','<div class="modal-body"><p>Would you like to download your '+esc(monthName(due))+' '+esc(due.slice(0,4))+' backup?</p><p class="subtle">The backup includes evidence from this month and its screenshots.</p></div>',
 '<div class="modal-footer"><button class="btn secondary" id="backup-no">No</button><button class="btn" id="backup-yes">Yes, download</button></div>');
 function finish(yes){
   closeModal();state.backupReminder.lastHandled=due;save();
   if(yes)backup(due);
 }
 $('#backup-no').onclick=()=>finish(false);
 $('#backup-yes').onclick=()=>finish(true);
}
