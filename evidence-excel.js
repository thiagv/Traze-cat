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
function storedCase(id){
 for(const f of state.evidence){if(f.type==='feature'){const c=(f.testCases||[]).find(x=>x.id===id);if(c)return c}}
 return null;
}
function matrixImage(c){
 const s=c.matrix?.screenshot;
 return s&&typeof s.data==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(s.data)&&s.width>0&&s.height>0?s:null;
}
let matrixUploads=0;
// Keep full resolution images in browser storage; only thumbnails go into workspace JSON.
let imageDbPromise;
function imageDb(){
 if(!imageDbPromise)imageDbPromise=new Promise((resolve,reject)=>{
   const req=indexedDB.open('traze.matrix.images',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('images');
   req.onsuccess=()=>resolve(req.result);
   req.onerror=()=>reject(req.error||Error('Image storage is unavailable.'));
 });
 return imageDbPromise;
}
async function imageStore(action,key,value){
 const db=await imageDb();
 return new Promise((resolve,reject)=>{
   const tx=db.transaction('images',action==='get'?'readonly':'readwrite');
   const store=tx.objectStore('images'),req=action==='get'?store.get(key):action==='delete'?store.delete(key):store.put(value,key);
   tx.oncomplete=()=>resolve(req.result);
   tx.onerror=tx.onabort=()=>reject(tx.error||Error('Image storage is unavailable.'));
 });
}
function blobDataUrl(blob){
 return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(blob)});
}
async function prepareMatrixImage(file){
 if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choose a PNG, JPEG or WebP image.');
 if(file.size>20*1024*1024)throw Error('Choose an image smaller than 20 MB.');
 const url=URL.createObjectURL(file);
 try{
   const img=new Image();img.src=url;await img.decode();
   const width=img.naturalWidth,height=img.naturalHeight;
   if(!width||!height)throw Error('Unable to read this image.');
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
   // Excel supports PNG and JPEG. Convert WebP without reducing its dimensions.
   let original=file;
   if(file.type==='image/webp'){
     canvas.width=width;canvas.height=height;ctx.drawImage(img,0,0);
     original=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
     if(!original)throw Error('Unable to convert this image.');
   }
   const scale=Math.min(1,220/width,110/height);
   canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const data=canvas.toDataURL('image/jpeg',.78),originalId=newId();
   await imageStore('put',originalId,{blob:original,width,height});
   return {data,width,height,originalId};
 }finally{URL.revokeObjectURL(url)}
}
async function fullMatrixImage(c){
 const preview=matrixImage(c);
 if(!preview)return null;
 if(!preview.originalId)return preview;
 const original=await imageStore('get',preview.originalId);
 if(!original?.blob)throw Error('An original screenshot is missing. Please upload it again.');
 return {data:await blobDataUrl(original.blob),width:original.width,height:original.height};
}
async function backupMatrixImages(workspace){
 const originals={};
 for(const f of workspace.evidence)for(const c of f.testCases||[]){
   const id=c.matrix?.screenshot?.originalId;
   if(id&&!originals[id]){
     const original=await imageStore('get',id);
     if(!original?.blob)throw Error('An original screenshot is missing.');
     originals[id]={data:await blobDataUrl(original.blob),width:original.width,height:original.height};
   }
 }
 return originals;
}
async function restoreMatrixImages(workspace){
 for(const f of workspace.evidence)for(const c of f.testCases||[]){
   const id=c.matrix?.screenshot?.originalId;if(!id)continue;
   const o=workspace.matrixOriginals?.[id];
   if(!o||!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(o.data)||!(o.width>0&&o.height>0))throw Error('Invalid screenshot backup.');
   const bytes=decode64(o.data.split(',')[1]),mime=o.data.startsWith('data:image/png')?'image/png':'image/jpeg';
   await imageStore('put',id,{blob:new Blob([bytes],{type:mime}),width:o.width,height:o.height});
 }
 delete workspace.matrixOriginals;
}
function renderMatrix(){
 const groups=groupedCases(),missing=state.evidence.filter(f=>f.type==='feature'&&!(f.testCases||[]).length&&Number(f.cases)>0);
 const count=allCases().length;
 const cards=groups.map(g=>'<details class="panel matrix-group"><summary class="matrix-group-summary"><label class="matrix-feature-select"><input type="checkbox" class="matrix-feature-check" aria-label="Select all test cases for '+esc(g.feature)+'"></label><span class="matrix-group-title"><strong>'+esc(g.feature)+'</strong><small>'+esc(g.project)+' · '+g.cases.length+' test case'+(g.cases.length===1?'':'s')+'</small></span><span class="matrix-group-arrow" aria-hidden="true">'+icon('down')+'</span></summary><div class="matrix-cards">'+
 g.cases.map(c=>{
   const image=matrixImage(c);
   return '<article class="matrix-card" data-matrix-id="'+esc(c.id)+'"><div class="matrix-card-head"><label class="matrix-select"><input type="checkbox" class="matrix-check" value="'+esc(c.id)+'"><span><b>'+esc(c.number+' · '+c.title)+'</b><small>'+esc(c.date)+'</small></span></label>'+resultTag(c.result)+'</div>'+
   '<div class="matrix-fields"><div class="field"><label>Screenshot <span class="hint">(optional)</span><input class="matrix-file" type="file" accept="image/png,image/jpeg,image/webp"></label><button type="button" class="btn secondary small matrix-paste">Paste screenshot</button><small class="matrix-paste-hint">PNG, JPEG or WebP, up to 20 MB per image. Focus Paste screenshot and press Ctrl+V / ⌘V to paste.</small><div class="matrix-image">'+(image?'<img alt="Test case screenshot" src="'+image.data+'"><button type="button" class="btn ghost small matrix-remove">Remove screenshot</button>':'<small>No screenshot added</small>')+'</div></div>'+
   '<div class="field"><label>Comments <span class="hint">(optional)</span><textarea class="matrix-comments" rows="3" placeholder="Add a comment for the Excel export">'+esc(c.matrix?.comments||'')+'</textarea></label></div></div></article>';
 }).join('')+'</div></details>').join('');
 $('#main').innerHTML='<div class="page-heading"><div><h1>Traceability Matrix</h1><p>Prepare test evidence and export a formatted Excel workbook.</p></div><button class="btn" data-action="excel" '+(!count?'disabled':'')+'>'+icon('download')+' Export Excel</button></div>'+
 '<div class="panel panel-body matrix-settings"><div class="field"><label for="matrix-filename">Excel File name</label><input id="matrix-filename" value="'+esc(state.matrixFileName||state.matrixHeading||'')+'" placeholder="e.g. Sprint 12 Traceability Matrix"><small>Each feature name is used as its table heading.</small></div>'+
 '<div id="matrix-layout" class="matrix-layout" hidden><span class="field-label">Excel layout</span><label><input type="radio" name="matrix-layout" value="single" checked> One worksheet with a table per feature</label><label><input type="radio" name="matrix-layout" value="sheets"> Separate worksheet per feature</label></div>'+
 '<div class="export-select-head"><strong id="matrix-count">0 selected</strong><button type="button" class="btn secondary small" id="matrix-toggle" '+(!count?'disabled':'')+'>Select all</button></div><p class="hint">Select a feature to include all its test cases, or expand it to select individual cases. Linked defects and severity are added automatically.</p></div>'+
 (missing.length?'<p class="notice">'+missing.length+' older feature(s) need individual test cases before they can be exported.</p>':'')+
 '<div class="section-stack">'+(cards||emptyState('No test cases yet','Log test cases in the evidence log to prepare a matrix.','<button class="btn secondary" data-page="evidence">Open evidence log</button>'))+'</div>';
 const panels=[...document.querySelectorAll('details.matrix-group')];
 panels.forEach(panel=>panel.addEventListener('toggle',()=>{if(panel.open)panels.forEach(other=>{if(other!==panel)other.open=false})}));
 const checks=()=>[...document.querySelectorAll('.matrix-check')];
 function sync(){
   const chosen=new Set(checks().filter(x=>x.checked).map(x=>x.value)),n=chosen.size;
   $('#matrix-count').textContent=n+' selected';
   $('#matrix-toggle').textContent=n===count&&n?'Deselect all':'Select all';
   $('[data-action="excel"]').disabled=!n;
   panels.forEach(panel=>{
     const cases=[...panel.querySelectorAll('.matrix-check')],feature=panel.querySelector('.matrix-feature-check');
     const selected=cases.filter(c=>c.checked).length;
     feature.checked=selected===cases.length&&selected>0;feature.indeterminate=selected>0&&selected<cases.length;
   });
   $('#matrix-layout').hidden=groupedCases().filter(g=>g.cases.some(c=>chosen.has(c.id))).length<2;
 }
 panels.forEach(panel=>{
   const label=panel.querySelector('.matrix-feature-select'),feature=panel.querySelector('.matrix-feature-check');
   label.onclick=e=>e.stopPropagation();
   feature.onchange=()=>{panel.querySelectorAll('.matrix-check').forEach(c=>c.checked=feature.checked);sync()};
 });
 $('#matrix-filename').oninput=e=>{state.matrixFileName=e.target.value;save()};
 $('#matrix-toggle').onclick=()=>{const list=checks(),on=!list.every(x=>x.checked);list.forEach(x=>x.checked=on);sync()};
 checks().forEach(x=>x.onchange=sync);
 sync();
 document.querySelectorAll('.matrix-card').forEach(card=>{
   const c=storedCase(card.dataset.matrixId),box=card.querySelector('.matrix-image'),input=card.querySelector('.matrix-file');
   const update=(key,val)=>{const previous=c.matrix;c.matrix={...(c.matrix||{}),[key]:val};if(save())return true;c.matrix=previous;return false};
   function preview(){const img=matrixImage(c);box.innerHTML=img?'<img alt="Test case screenshot" src="'+img.data+'"><button type="button" class="btn ghost small matrix-remove">Remove screenshot</button>':'<small>No screenshot added</small>';const remove=box.querySelector('.matrix-remove');if(remove)remove.onclick=()=>{if(update('screenshot',null))preview()}}
   preview();
   card.querySelector('.matrix-comments').oninput=e=>{if(!update('comments',e.target.value))e.target.value=c.matrix?.comments||''};
   async function acceptImage(file){
     if(!file)return;
     if(input.disabled)return;matrixUploads++;input.disabled=true;box.textContent='Preparing screenshot…';
     try{
       const img=await prepareMatrixImage(file),old=c.matrix?.screenshot?.originalId;
       if(update('screenshot',img)){if(old)imageStore('delete',old).catch(()=>{})}
       else imageStore('delete',img.originalId).catch(()=>{});
     }catch(err){notify(err.message||'Unable to read this image.')}
     finally{matrixUploads--;input.disabled=false;input.value='';preview()}
   }
   input.onchange=()=>acceptImage(input.files[0]);
   const paste=card.querySelector('.matrix-paste');
   paste.onclick=()=>{paste.focus();notify('Press Ctrl+V or ⌘V to paste your screenshot.')};
   card.addEventListener('paste',e=>{
     const file=[...(e.clipboardData?.items||[])].find(i=>i.kind==='file'&&i.type.startsWith('image/'))?.getAsFile();
     if(file){e.preventDefault();acceptImage(file)}
   });
 });
}
async function exportMatrix(){
 if(matrixUploads){notify('Wait for the screenshot to finish uploading.');return}
 const name=$('#matrix-filename')?.value.trim(),ids=new Set([...document.querySelectorAll('.matrix-check:checked')].map(x=>x.value));
 if(!name||!ids.size){notify('Enter a file name and select at least one test case.');if(!name)$('#matrix-filename')?.focus();return}
 const groups=groupedCases().map(g=>({...g,cases:g.cases.filter(c=>ids.has(c.id))})).filter(g=>g.cases.length);
 const layout=$('input[name="matrix-layout"]:checked')?.value||'single';
 let blob;
 try{
   const originals=new Map();
   for(const g of groups)for(const c of g.cases){const img=await fullMatrixImage(c);if(img)originals.set(c.id,img)}
   blob=buildEvidenceWorkbook(groups,layout,originals);
 }catch(err){notify(err.message||'Unable to export screenshots.');return}
 const file=name.replace(/[<>:"/\\|?*\u0000-\u001F]/g,'').replace(/[. ]+$/g,'').slice(0,180)||'Traze Evidence';
 download(blob,file+'.xlsx');notify('Excel matrix downloaded');
}
function excelText(s){
 return String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
}
function buildEvidenceWorkbook(groups,layout,originals=new Map()){
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const pkg='http://schemas.openxmlformats.org/package/2006/relationships';
 const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const relationships=items=>decl+'<Relationships xmlns="'+pkg+'">'+items.join('')+'</Relationships>';
 const relation=(id,type,target)=>'<Relationship Id="'+id+'" Type="'+rel+'/'+type+'" Target="'+target+'"/>';
 const cell=(ref,value,style)=>'<c r="'+ref+'" s="'+style+'" t="inlineStr"><is><t xml:space="preserve">'+excelText(value)+'</t></is></c>';
 const labels=['Test Case No.','Test Case Title','Screenshot','Result (Pass, Fail, In Progress)','Defects','Severity','Comments'];
 const lines=(s,width)=>String(s||'').split('\n').reduce((n,line)=>n+Math.max(1,Math.ceil(line.length/width)),0);
 const entries=[],overrides=[],usedNames=new Set(),sheetBounds=[];
 const xml=(name,body)=>entries.push([name,encoder.encode(body)]);
 function sheetName(feature){
   const base=String(feature||'Feature').replace(/[\[\]:*?\/\\]/g,' ').replace(/^'+|'+$/g,'').trim().slice(0,31)||'Feature';
   let name=base,n=2;
   while(usedNames.has(name.toLowerCase())){const suffix=' ('+n+++')';name=base.slice(0,31-suffix.length)+suffix}
   usedNames.add(name.toLowerCase());return name;
 }
 function drawing(images,index){
   const drawingNs='http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing';
   const artNs='http://schemas.openxmlformats.org/drawingml/2006/main',emu=9525;
   const anchors=images.map((img,i)=>{
     const scale=Math.min(145/img.width,64/img.height,1),w=Math.max(1,Math.round(img.width*scale)),h=Math.max(1,Math.round(img.height*scale));
     const from='<xdr:from><xdr:col>2</xdr:col><xdr:colOff>'+Math.round((170-w)/2*emu)+'</xdr:colOff><xdr:row>'+img.row+'</xdr:row><xdr:rowOff>'+Math.round(Math.max(4,(img.cellHeight-h)/2)*emu)+'</xdr:rowOff></xdr:from>';
     const ext='<xdr:ext cx="'+w*emu+'" cy="'+h*emu+'"/>';
     return '<xdr:oneCellAnchor>'+from+ext+'<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="'+(i+1)+'" name="Screenshot '+(i+1)+'"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId'+(i+1)+'"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+w*emu+'" cy="'+h*emu+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>';
   }).join('');
   xml('xl/drawings/drawing'+index+'.xml',decl+'<xdr:wsDr xmlns:xdr="'+drawingNs+'" xmlns:a="'+artNs+'" xmlns:r="'+rel+'">'+anchors+'</xdr:wsDr>');
   xml('xl/drawings/_rels/drawing'+index+'.xml.rels',relationships(images.map((img,i)=>relation('rId'+(i+1),'image','../media/'+img.media))));
   images.forEach(img=>entries.push(['xl/media/'+img.media,decode64(img.data.split(',')[1])]));
   overrides.push('<Override PartName="/xl/drawings/drawing'+index+'.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>');
 }
 let mediaCount=0;
 function makeSheet(blocks,index){
   let rows='',r=1;const merges=[],images=[];
   for(const [blockIndex,g] of blocks.entries()){
     if(blockIndex>0){rows+='<row r="'+r+'" ht="36" customHeight="1"/>';r++}
     rows+='<row r="'+r+'" ht="34" customHeight="1">'+Array.from({length:7},(_,j)=>cell(String.fromCharCode(65+j)+r,j===0?g.feature:'',j===0?7:j===6?9:8)).join('')+'</row>';
     merges.push('<mergeCell ref="A'+r+':G'+r+'"/>');r++;
     rows+='<row r="'+r+'" ht="32" customHeight="1">'+labels.map((v,j)=>cell(String.fromCharCode(65+j)+r,v,2)).join('')+'</row>';
     if(blocks.length===1)filters='<autoFilter ref="A'+r+':G'+(r+g.cases.length)+'"/>';
     r++;
     for(const c of g.cases){
       const bugs=state.evidence.filter(b=>b.type==='bug'&&b.testCaseId===c.id);
       const defects=bugs.map(b=>b.link||'').filter(Boolean).join('\n');
       const severity=bugs.map(b=>b.severity||'Not recorded').join('\n');
       const resultStyle=c.result==='Pass'?4:c.result==='Fail'?5:c.result==='In Progress'?6:3;
       const screenshot=originals.get(c.id)||matrixImage(c),comments=String(c.matrix?.comments||'');
       const height=Math.min(409,Math.max(screenshot?58:32,16*Math.max(lines(c.title,52),lines(defects,30),lines(severity,15),lines(comments,32))));
       if(screenshot)images.push({row:r-1,cellHeight:height*4/3,...screenshot,media:'image'+(++mediaCount)+(screenshot.data.startsWith('data:image/png')?'.png':'.jpg')});
       const vals=[c.number,c.title,'',c.result,defects,severity,comments];
       rows+='<row r="'+r+'" ht="'+height+'" customHeight="1">'+vals.map((v,j)=>cell(String.fromCharCode(65+j)+r,v,j===3?resultStyle:3)).join('')+'</row>';
       r++;
     }
   }
   if(images.length){
     drawing(images,index);
     xml('xl/worksheets/_rels/sheet'+index+'.xml.rels',relationships([relation('rId1','drawing','../drawings/drawing'+index+'.xml')]));
   }
   const views='<sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews>';
   const lastRow=r-1;sheetBounds[index-1]=lastRow;
   const sheet=decl+'<worksheet xmlns="'+ns+'" xmlns:r="'+rel+'"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:G'+lastRow+'"/>'+views+
   '<sheetFormatPr defaultRowHeight="20"/><cols>'+[20,58,24,38,38,18,38].map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols>'+
   '<sheetData>'+rows+'</sheetData>'+filters+'<mergeCells count="'+merges.length+'">'+merges.join('')+'</mergeCells>'+
   '<pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>'+(images.length?'<drawing r:id="rId1"/>':'')+'</worksheet>';
   xml('xl/worksheets/sheet'+index+'.xml',sheet);
   overrides.push('<Override PartName="/xl/worksheets/sheet'+index+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>');
 }
 let filters='';
 const sheets=layout==='sheets'?groups.map(g=>({name:sheetName(g.feature),blocks:[g]})):[{name:'Traceability Matrix',blocks:groups}];
 sheets.forEach((s,i)=>{filters='';makeSheet(s.blocks,i+1)});
 const printAreas=sheets.map((s,i)=>'<definedName name="_xlnm.Print_Area" localSheetId="'+i+'">'+excelText("'"+s.name.replace(/'/g,"''")+"'!$A$1:$G$"+sheetBounds[i])+'</definedName>').join('');
 xml('xl/workbook.xml',decl+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><bookViews><workbookView/></bookViews><sheets>'+sheets.map((s,i)=>'<sheet name="'+excelText(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets><definedNames>'+printAreas+'</definedNames></workbook>');
 xml('xl/_rels/workbook.xml.rels',relationships([...sheets.map((s,i)=>relation('rId'+(i+1),'worksheet','worksheets/sheet'+(i+1)+'.xml')),relation('rId'+(sheets.length+1),'styles','styles.xml')]));
 xml('_rels/.rels',relationships([relation('rId1','officeDocument','xl/workbook.xml')]));
 xml('[Content_Types].xml',decl+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+(mediaCount?'<Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/>':'')+
 '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+overrides.join('')+'</Types>');
 const font=(bold=false)=>'<font>'+(bold?'<b/>':'')+'<sz val="11"/><name val="Calibri"/><family val="2"/></font>';
 const fill=color=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+color+'"/><bgColor indexed="64"/></patternFill></fill>';
 const xf=(fontId,fillId,borderId,center=false)=>'<xf numFmtId="0" fontId="'+fontId+'" fillId="'+fillId+'" borderId="'+borderId+'" xfId="0" applyAlignment="1" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center" horizontal="'+(center?'center':'left')+'" wrapText="1"/></xf>';
 const edge=n=>'<'+n+' style="thin"><color rgb="FF9CA3AA"/></'+n+'>';
 const styles=decl+'<styleSheet xmlns="'+ns+'"><fonts count="2">'+font()+font(true)+'</fonts>'+
 '<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+['D3E4F4','D3E4F4','DDF2D8','FADDDD','FFF1BA'].map(fill).join('')+'</fills>';
 // The two standard fills plus the five colors above.
 const styleXml=styles.replace('<fills count="6">','<fills count="7">')+
 '<borders count="5"><border><left/><right/><top/><bottom/><diagonal/></border><border>'+['left','right','top','bottom'].map(edge).join('')+'<diagonal/></border>'+
 [['left','top','bottom'],['top','bottom'],['right','top','bottom']].map(sides=>'<border>'+['left','right','top','bottom'].map(n=>sides.includes(n)?edge(n):'<'+n+'/>').join('')+'<diagonal/></border>').join('')+'</borders>'+
 '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
 '<cellXfs count="10">'+xf(0,0,0)+xf(1,2,1,true)+xf(1,3,1,true)+xf(0,0,1)+xf(0,4,1,true)+xf(0,5,1,true)+xf(0,6,1,true)+xf(1,2,2,true)+xf(1,2,3,true)+xf(1,2,4,true)+'</cellXfs>'+
 '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 xml('xl/styles.xml',styleXml);
 return new Blob([zipStore(entries)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
