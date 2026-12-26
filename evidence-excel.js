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
async function prepareMatrixImage(file){
 if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choose a PNG, JPEG or WebP image.');
 if(file.size>20*1024*1024)throw Error('Choose an image smaller than 20 MB.');
 const url=URL.createObjectURL(file);
 try{
   const img=new Image();img.src=url;await img.decode();
   if(!img.naturalWidth||!img.naturalHeight)throw Error('Unable to read this image.');
   let scale=Math.min(1,640/img.naturalWidth,480/img.naturalHeight),quality=.78;
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
   let data='';
   for(let attempt=0;attempt<12;attempt++){
     canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
     ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
     data=canvas.toDataURL('image/jpeg',quality);
     if(data.length<=90000)return {data,width:canvas.width,height:canvas.height};
     if(quality>.5)quality-=.12;else scale*=.75;
   }
   throw Error('This image could not be reduced enough. Choose a smaller screenshot.');
 }finally{URL.revokeObjectURL(url)}
}
function renderMatrix(){
 const groups=groupedCases(),missing=state.evidence.filter(f=>f.type==='feature'&&!(f.testCases||[]).length&&Number(f.cases)>0);
 const count=allCases().length;
 const cards=groups.map(g=>'<section class="panel matrix-group"><div class="panel-head"><h2>'+esc(g.feature)+'</h2><span class="muted">'+esc(g.project)+'</span></div><div class="matrix-cards">'+
 g.cases.map(c=>{
   const image=matrixImage(c);
   return '<article class="matrix-card" data-matrix-id="'+esc(c.id)+'"><div class="matrix-card-head"><label class="matrix-select"><input type="checkbox" class="matrix-check" value="'+esc(c.id)+'" checked><span><b>'+esc(c.number+' · '+c.title)+'</b><small>'+esc(c.date)+'</small></span></label>'+resultTag(c.result)+'</div>'+
   '<div class="matrix-fields"><div class="field"><label>Screenshot <span class="hint">(optional)</span><input class="matrix-file" type="file" accept="image/png,image/jpeg,image/webp"></label><div class="matrix-image">'+(image?'<img alt="Test case screenshot" src="'+image.data+'"><button type="button" class="btn ghost small matrix-remove">Remove screenshot</button>':'<small>No screenshot added</small>')+'</div></div>'+
   '<div class="field"><label>Comments <span class="hint">(optional)</span><textarea class="matrix-comments" rows="3" placeholder="Add a comment for the Excel export">'+esc(c.matrix?.comments||'')+'</textarea></label></div></div></article>';
 }).join('')+'</div></section>').join('');
 $('#main').innerHTML='<div class="page-heading"><div><h1>Traceability Matrix</h1><p>Prepare test evidence and export a formatted Excel workbook.</p></div><button class="btn" data-action="excel" '+(!count?'disabled':'')+'>'+icon('download')+' Export Excel</button></div>'+
 '<div class="panel panel-body matrix-settings"><div class="field"><label for="matrix-filename">Excel File name</label><input id="matrix-filename" value="'+esc(state.matrixFileName||state.matrixHeading||'')+'" placeholder="e.g. Sprint 12 Traceability Matrix"><small>Each feature name is used as its table heading.</small></div>'+
 '<div id="matrix-layout" class="matrix-layout" hidden><span class="field-label">Excel layout</span><label><input type="radio" name="matrix-layout" value="single" checked> One worksheet with a table per feature</label><label><input type="radio" name="matrix-layout" value="sheets"> Separate worksheet per feature</label></div>'+
 '<div class="export-select-head"><strong id="matrix-count">'+count+' selected</strong><button type="button" class="btn secondary small" id="matrix-toggle" '+(!count?'disabled':'')+'>Deselect all</button></div><p class="hint">Choose test cases to include. Linked defects and severity are added automatically.</p></div>'+
 (missing.length?'<p class="notice">'+missing.length+' older feature(s) need individual test cases before they can be exported.</p>':'')+
 '<div class="section-stack">'+(cards||emptyState('No test cases yet','Log test cases in the evidence log to prepare a matrix.','<button class="btn secondary" data-page="evidence">Open evidence log</button>'))+'</div>';
 const checks=()=>[...document.querySelectorAll('.matrix-check')];
 function sync(){const chosen=new Set(checks().filter(x=>x.checked).map(x=>x.value)),n=chosen.size;$('#matrix-count').textContent=n+' selected';$('#matrix-toggle').textContent=n===count&&n?'Deselect all':'Select all';$('#matrix-layout').hidden=groupedCases().filter(g=>g.cases.some(c=>chosen.has(c.id))).length<2}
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
   input.onchange=async()=>{const file=input.files[0];if(!file)return;matrixUploads++;input.disabled=true;box.textContent='Preparing screenshot…';
     try{const img=await prepareMatrixImage(file);update('screenshot',img)}catch(err){notify(err.message||'Unable to read this image.')}finally{matrixUploads--;input.disabled=false;input.value='';preview()}
   };
 });
}
function exportMatrix(){
 if(matrixUploads){notify('Wait for the screenshot to finish uploading.');return}
 const name=$('#matrix-filename')?.value.trim(),ids=new Set([...document.querySelectorAll('.matrix-check:checked')].map(x=>x.value));
 if(!name||!ids.size){notify('Enter a file name and select at least one test case.');if(!name)$('#matrix-filename')?.focus();return}
 const groups=groupedCases().map(g=>({...g,cases:g.cases.filter(c=>ids.has(c.id))})).filter(g=>g.cases.length);
 const layout=$('input[name="matrix-layout"]:checked')?.value||'single',blob=buildEvidenceWorkbook(groups,layout);
 const file=name.replace(/[<>:"/\\|?*\u0000-\u001F]/g,'').replace(/[. ]+$/g,'').slice(0,180)||'Traze Evidence';
 download(blob,file+'.xlsx');notify('Excel matrix downloaded');
}
function excelText(s){
 return String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
}
function buildEvidenceWorkbook(groups,layout){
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
     rows+='<row r="'+r+'" ht="34" customHeight="1">'+cell('A'+r,g.feature,1)+'</row>';
     merges.push('<mergeCell ref="A'+r+':G'+r+'"/>');r++;
     rows+='<row r="'+r+'" ht="32" customHeight="1">'+labels.map((v,j)=>cell(String.fromCharCode(65+j)+r,v,2)).join('')+'</row>';
     if(blocks.length===1)filters='<autoFilter ref="A'+r+':G'+(r+g.cases.length)+'"/>';
     r++;
     for(const c of g.cases){
       const bugs=state.evidence.filter(b=>b.type==='bug'&&b.testCaseId===c.id);
       const defects=bugs.map(b=>b.link||'').filter(Boolean).join('\n');
       const severity=bugs.map(b=>b.severity||'Not recorded').join('\n');
       const resultStyle=c.result==='Pass'?4:c.result==='Fail'?5:c.result==='In Progress'?6:3;
       const screenshot=matrixImage(c),comments=String(c.matrix?.comments||'');
       const height=Math.min(409,Math.max(screenshot?58:32,16*Math.max(lines(c.title,52),lines(defects,30),lines(severity,15),lines(comments,32))));
       if(screenshot)images.push({row:r-1,cellHeight:height*4/3,...screenshot,media:'image'+(++mediaCount)+'.jpg'});
       const vals=[c.number,c.title,'',c.result,defects,severity,comments];
       rows+='<row r="'+r+'" ht="'+height+'" customHeight="1">'+vals.map((v,j)=>cell(String.fromCharCode(65+j)+r,v,j===3?resultStyle:3)).join('')+'</row>';
       r++;
     }
   }
   if(images.length){
     drawing(images,index);
     xml('xl/worksheets/_rels/sheet'+index+'.xml.rels',relationships([relation('rId1','drawing','../drawings/drawing'+index+'.xml')]));
   }
   const views='<sheetViews><sheetView workbookViewId="0" showGridLines="0">'+(blocks.length===1?'<pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/>':'')+'</sheetView></sheetViews>';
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
 xml('[Content_Types].xml',decl+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+(mediaCount?'<Default Extension="jpg" ContentType="image/jpeg"/>':'')+
 '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+overrides.join('')+'</Types>');
 const font=(bold=false)=>'<font>'+(bold?'<b/>':'')+'<sz val="11"/><name val="Calibri"/><family val="2"/></font>';
 const fill=color=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+color+'"/><bgColor indexed="64"/></patternFill></fill>';
 const xf=(fontId,fillId,borderId,center=false)=>'<xf numFmtId="0" fontId="'+fontId+'" fillId="'+fillId+'" borderId="'+borderId+'" xfId="0" applyAlignment="1" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center" horizontal="'+(center?'center':'left')+'" wrapText="1"/></xf>';
 const edge=n=>'<'+n+' style="thin"><color rgb="FF9CA3AA"/></'+n+'>';
 const styles=decl+'<styleSheet xmlns="'+ns+'"><fonts count="2">'+font()+font(true)+'</fonts>'+
 '<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+['D3E4F4','D3E4F4','DDF2D8','FADDDD','FFF1BA'].map(fill).join('')+'</fills>';
 // The two standard fills plus the five colors above.
 const styleXml=styles.replace('<fills count="6">','<fills count="7">')+
 '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>'+['left','right','top','bottom'].map(edge).join('')+'<diagonal/></border></borders>'+
 '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
 '<cellXfs count="7">'+xf(0,0,0)+xf(1,2,1,true)+xf(1,3,1,true)+xf(0,0,1)+xf(0,4,1,true)+xf(0,5,1,true)+xf(0,6,1,true)+'</cellXfs>'+
 '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 xml('xl/styles.xml',styleXml);
 return new Blob([zipStore(entries)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
