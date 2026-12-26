'use strict';
// Test cases belong to features. Bugs reference a test case by its stable ID.
const caseResults=['Pass','Fail','In Progress'];
const severities=['Low','Medium','High'];
function allCases(){
 return state.evidence.filter(e=>e.type==='feature').flatMap(f=>(f.testCases||[]).map(c=>({...c,featureId:f.id,feature:f.title,project:f.project})));
}
function groupedCases(){
 const groups=[];
 for(const c of allCases()){
   let g=groups.find(x=>sameName(x.feature,c.feature)&&sameName(x.project,c.project));
   if(!g){g={feature:c.feature,project:c.project,cases:[]};groups.push(g)}
   g.cases.push(c);
 }
 return groups;
}
function options(values,selected,placeholder=''){
 return (placeholder?'<option value="">'+esc(placeholder)+'</option>':'')+values.map(v=>'<option value="'+esc(v)+'" '+(v===selected?'selected':'')+'>'+esc(v)+'</option>').join('');
}
function exportEvidenceModal(){
 modalKind='excel';
 const cases=allCases(),features=state.evidence.filter(e=>e.type==='feature');
 const missing=features.filter(f=>!(f.testCases||[]).length&&Number(f.cases)>0);
 const groups=groupedCases().map(g=>
 '<div class="export-group"><strong>'+esc(g.project+' · '+g.feature)+'</strong>'+
 g.cases.map(c=>'<label class="export-case"><input type="checkbox" class="export-check" value="'+esc(c.id)+'" checked><span>'+esc(c.number+' — '+c.title)+' <small>'+esc(c.result)+'</small></span></label>').join('')+'</div>').join('');
 modal('Export Evidence','<form id="excel-form"><div class="modal-body section-stack">'+
 '<div class="field"><label for="export-heading">Excel heading and file name</label><input id="export-heading" required placeholder="e.g. SIT Validation - Rental Alerts - Sprint 12"><small>Appears above the columns in the workbook.</small></div>'+
 '<div class="export-select-head"><strong>Select test cases</strong><button type="button" class="btn secondary small" id="toggle-cases">Deselect all</button></div>'+
 '<div class="export-list">'+(groups||'<p class="hint">No detailed test cases yet. Use the edit button on those entries to log individual test cases.</p>')+'</div>'+
 (missing.length?'<p class="notice">'+missing.length+' older feature(s) have no individual test case details. Edit those entries to log individual test cases for export.</p>':'')+
 '<p class="hint">Linked bugs and severity are included automatically. Screenshot and Comments cells are left blank for manual entry.</p></div>'+
 '<div class="modal-footer"><button type="button" class="btn secondary" data-action="close">Cancel</button><button type="submit" class="btn" '+(!cases.length?'disabled':'')+'>'+icon('download')+' Download Excel</button></div></form>','');
 const checks=()=>[...document.querySelectorAll('.export-check')];
 function sync(){const n=checks().filter(x=>x.checked).length;$('#toggle-cases').textContent=n===checks().length&&n?'Deselect all':'Select all'}
 $('#toggle-cases').onclick=()=>{const list=checks(),on=!list.every(x=>x.checked);list.forEach(x=>x.checked=on);sync()};
 checks().forEach(x=>x.onchange=sync);
 $('#excel-form').onsubmit=e=>{
   e.preventDefault();
   const heading=$('#export-heading').value.trim(),ids=new Set(checks().filter(x=>x.checked).map(x=>x.value));
   if(!heading||!ids.size){notify('Enter a heading and select at least one test case.');return}
   const selected=cases.filter(c=>ids.has(c.id));
   const blob=buildEvidenceWorkbook(heading,selected);
   const file=heading.replace(/[<>:"/\\|?*\u0000-\u001F]/g,'').replace(/[. ]+$/g,'').slice(0,180)||'Traze Evidence';
   download(blob,file+'.xlsx');closeModal();notify('Excel evidence downloaded');
 };
}
function excelText(s){
 return String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
}
function buildEvidenceWorkbook(heading,cases){
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const pkg='http://schemas.openxmlformats.org/package/2006/relationships';
 const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 function cell(ref,value,style){return '<c r="'+ref+'" s="'+style+'" t="inlineStr"><is><t xml:space="preserve">'+excelText(value)+'</t></is></c>'}
 const labels=['Test Case No.','Test Case Title','Screenshot','Result (Pass, Fail, In Progress)','Defects','Severity','Comments'];
 let rows='<row r="1" ht="34" customHeight="1">'+cell('A1',heading,1)+'</row>'+
 '<row r="2" ht="32" customHeight="1">'+labels.map((v,i)=>cell(String.fromCharCode(65+i)+'2',v,2)).join('')+'</row>';
 cases.forEach((c,i)=>{
   const r=i+3,bugs=state.evidence.filter(b=>b.type==='bug'&&b.testCaseId===c.id);
   const defects=bugs.map(b=>b.link||'').filter(Boolean).join('\n');
   const severity=bugs.map(b=>b.severity||'Not recorded').join('\n');
   const resultStyle=c.result==='Pass'?4:c.result==='Fail'?5:c.result==='In Progress'?6:3;
   const lines=(s,width)=>String(s||'').split('\n').reduce((n,line)=>n+Math.max(1,Math.ceil(line.length/width)),0);
   const height=Math.min(409,Math.max(32,16*Math.max(lines(c.title,52),lines(defects,30),lines(severity,15))));
   const vals=[c.number,c.title,'',c.result,defects,severity,''];
   rows+='<row r="'+r+'" ht="'+height+'" customHeight="1">'+vals.map((v,j)=>cell(String.fromCharCode(65+j)+r,v,j===3?resultStyle:3)).join('')+'</row>';
 });
 const sheet=decl+'<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'+
 '<sheetFormatPr defaultRowHeight="20"/><cols>'+[20,58,24,38,38,18,38].map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols>'+
 '<sheetData>'+rows+'</sheetData><autoFilter ref="A2:G'+(cases.length+2)+'"/><mergeCells count="1"><mergeCell ref="A1:G1"/></mergeCells>'+
 '<pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/></worksheet>';
 const font=(bold=false)=>'<font>'+(bold?'<b/>':'')+'<sz val="11"/><name val="Calibri"/><family val="2"/></font>';
 const fill=color=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+color+'"/><bgColor indexed="64"/></patternFill></fill>';
 const xf=(fontId,fillId,borderId,center=false)=>'<xf numFmtId="0" fontId="'+fontId+'" fillId="'+fillId+'" borderId="'+borderId+'" xfId="0" applyAlignment="1" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center" horizontal="'+(center?'center':'left')+'" wrapText="1"/></xf>';
 const edge=n=>'<'+n+' style="thin"><color rgb="FF9CA3AA"/></'+n+'>';
 const styles=decl+'<styleSheet xmlns="'+ns+'"><fonts count="2">'+font()+font(true)+'</fonts>'+
 '<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+['E5E7EB','D3E4F4','DDF2D8','FADDDD','FFF1BA'].map(fill).join('')+'</fills>';
 // The two standard fills plus the five colors above.
 const styleXml=styles.replace('<fills count="6">','<fills count="7">')+
 '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>'+['left','right','top','bottom'].map(edge).join('')+'<diagonal/></border></borders>'+
 '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
 '<cellXfs count="7">'+xf(0,0,0)+xf(1,2,1,true)+xf(1,3,1,true)+xf(0,0,1)+xf(0,4,1,true)+xf(0,5,1,true)+xf(0,6,1,true)+'</cellXfs>'+
 '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 const files=[
 ['[Content_Types].xml',decl+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
 ['_rels/.rels',decl+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
 ['xl/workbook.xml',decl+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><bookViews><workbookView/></bookViews><sheets><sheet name="Evidence" sheetId="1" r:id="rId1"/></sheets></workbook>'],
 ['xl/_rels/workbook.xml.rels',decl+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>'],
 ['xl/styles.xml',styleXml],['xl/worksheets/sheet1.xml',sheet]
 ];
 return new Blob([zipStore(files.map(([name,xml])=>[name,encoder.encode(xml)]))],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
