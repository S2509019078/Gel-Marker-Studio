"""Build a second, IE10/11-only classic-script path from the two modern modules."""
import re,subprocess,json,os,sys
from pathlib import Path
from css_legacy import prepare,add_ms_flex

here=Path(__file__).resolve().parent
target=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else here.parent/'index.html'
os.chdir(here)
def load(name): return Path(name).read_text(encoding="utf-8")
def save(name,s): Path(name).write_bytes(s.encode("utf-8"))
s=load(target)
# The modern modules, style and markup remain editable in the released HTML.
# Remove only the generated compatibility block, keeping third-party credits intact.
marker='<!-- Windows compatibility · IE 10 / 11 standard mode · all code included locally -->'
if marker in s:
    if s.count(marker)!=1: raise RuntimeError("Duplicate compatibility block")
    start=s.index(marker)
    end=s.index('\n</body>\n</html>',start)
    s=s[:start]+s[end+1:]
    s=s.replace('<style id="studio-style">\n','<style>\n',1)
    s=s.replace('</style>\n<style>\n/* This page must','/* This page must',1)
    s=s.replace('if (document.getElementById("opening") && document.getElementById("opening").getAttribute("data-boot")==="starting")','if (document.getElementById("opening").getAttribute("data-boot")==="starting")')
    s=s.replace('if (opening && opening.getAttribute("data-boot")==="starting")','if (opening.getAttribute("data-boot")==="starting")')
assert '<!-- Windows compatibility' not in s
css=s.split('<style>',1)[1].split('/* This page must',1)[0]
geo,js=re.findall(r'<script type="module">(.*?)</script>',s,re.S)
def put(a,b,total=1):
    global js
    assert js.count(a)==total,(a[:80],js.count(a))
    js=js.replace(a,b)
def section(a,b,result):
    global js
    start=js.index(a);end=js.index(b,start)
    js=js[:start]+result+js[end:]
put('==="starting"','==="legacy"')
geo=geo.replace('==="starting"','==="legacy"')
put('for(const [name,value] of Object.entries(variables))root.style.setProperty("--"+name,value);','gmsLegacy.theme(variables,dark,v.size==="large");')
put('by("theme-"+id+"-custom").classList.toggle("chosen",custom);','gmsLegacy.toggle(by("theme-"+id+"-custom"),"chosen",custom);')
put('surface.classList.toggle("preview",!edit||working);','gmsLegacy.toggle(surface,"preview",!edit||working);')
put('viewport.classList.toggle("pan",ui.pan||spacePan);','gmsLegacy.toggle(viewport,"pan",ui.pan||spacePan);')
put('board.addEventListener("input",()=>{draft.board=board.value.toUpperCase();sync(invalid());});','''board.addEventListener("input",()=>{
      const value=board.value.trim().replace(/^#?/,"#");
      if(valid(value)){draft.board=value.toUpperCase();sync(invalid());}
      else{by("theme-save").disabled=true;status.textContent="请填写六位十六进制画布色值，如 #222B36。";}
    });
    board.addEventListener("blur",()=>{if(!valid(board.value)){board.value=draft.board;sync(invalid());status.textContent="画布色值无效，已恢复上一个颜色。";}});''')
put('    const request=key instanceof IDBKeyRange?records.getAll(key):records.get(key);','''    if(key instanceof IDBKeyRange&&!records.getAll){
      const rows=[],range=records.openCursor(key);
      range.onsuccess=()=>{const cursor=range.result;if(!cursor){resolve(rows);return;}rows.push(cursor.value);cursor.continue();};
      range.onerror=()=>reject(range.error);return;
    }
    const request=key instanceof IDBKeyRange?records.getAll(key):records.get(key);''')
put('new Intl.DateTimeFormat("zh-CN",{dateStyle:"short",timeStyle:"short"})','window.Intl?new Intl.DateTimeFormat("zh-CN",{year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"}):{format:v=>new Date(v).toLocaleString()}')
put('delete dialog.dataset.anchored;', 'dialog.removeAttribute("data-anchored");dialog.style.left="";dialog.style.top="";',2)
put('dialog.style.setProperty("--editor-x",x+"px");','dialog.style.left=x+"px";')
put('dialog.style.setProperty("--editor-y",clamp(y,margin,window.innerHeight-height-margin)+"px");','dialog.style.top=clamp(y,margin,window.innerHeight-height-margin)+"px";')
put('paper.style.setProperty("--figure-ratio",scene.w/scene.h);','')
put('paper.style.setProperty("--figure-detail-width",clamp(14*scene.w/reg.style.laneSize,270,620)+"px");','paper.setAttribute("data-detail-width",clamp(14*scene.w/reg.style.laneSize,270,620));')
put('exportFigure.replaceChildren(paper);','exportFigure.replaceChildren(paper);gmsLegacy.schedule();')
put('pane.innerHTML=svgFigure(scene,page.entries.map(entry=>reportPreviewImage(session,entry)));','pane.innerHTML=svgFigure(scene,page.entries.map(entry=>reportPreviewImage(session,entry)));gmsLegacy.schedule();')
put('inspector.scrollTop=top;', 'inspector.scrollTop=top;gmsLegacy.fixDetails();gmsLegacy.schedule();')
put('if(!dialog.open) dialog.showModal();','if(!dialog.open) dialog.showModal();gmsLegacy.fixDetails();gmsLegacy.fitPreview();')
put('style="--aspect:${w/h}"','data-aspect="${w/h}"')
put('svg.innerHTML=`<path','gmsLegacy.setSVG(svg,`<path')
put('`).join("");\n    labels.forEach','`).join(""));\n    labels.forEach')
put('surface.querySelector("svg").insertAdjacentHTML("beforeend",','gmsLegacy.setSVG(surface.querySelector("svg"),')
put('stroke-width="2" hidden/></g>\');','stroke-width="2" hidden="hidden"/></g>\',true);')
# Avoid 8-digit CSS colors in CanvasGradient and SVG attributes. A bad stop
# throws before the example project can be opened. Use separate SVG opacity
# so the outlines and the underlying pixels retain their original appearance.
put('g.addColorStop(1,"#e4ecfb00")','g.addColorStop(1,"rgba(228,236,251,0)")')
put('fill="${picked?"#bd80b31d":"transparent"}"','fill="#bd80b3" fill-opacity="${picked?29/255:0}"')
put('fill="${trim?"#8be4d24b":"#ee597469"}"', 'fill="${trim?"#8be4d2":"#ee5974"}" fill-opacity="${(trim?75:105)/255}"')
for rgba in ['38ded030','e45d7752','07141678','8be4d24b']:
    put('fill="#'+rgba+'"','fill="#'+rgba[:6]+'" fill-opacity="'+str(int(rgba[6:],16)/255)+'"')
js=js.replace('stroke="transparent"','stroke="#000000" stroke-opacity="0"')
js=js.replace('fill="transparent"','fill="#000000" fill-opacity="0"')
assert not re.search(r'#[0-9a-f]{8}\b',js,re.I)
put('svg.focus({preventScroll:true});','gmsLegacy.focusImage(svg);',2)
put('svg.setPointerCapture(e.pointerId);','gmsLegacy.capture(svg,e.pointerId);')
put('viewport.setPointerCapture(e.pointerId);','gmsLegacy.capture(viewport,e.pointerId);')
js,n=re.subn(r'if\(viewport\.hasPointerCapture\(pid\)\)\s*viewport.releasePointerCapture\(pid\);','gmsLegacy.release(viewport,pid);',js)
assert n==2
put('  svg.onkeydown=e=>{', '  (svg.focus?svg:svg.parentNode).onkeydown=e=>{')
put('  svg.addEventListener("lostpointercapture",e=>{if(e.pointerId===dragging){dragging=null;refresh();}});','''  for(const type of ["lostpointercapture","pointerup","pointercancel"])
    gmsLegacy.listen(svg,type,e=>{if(e.pointerId===dragging){dragging=null;refresh();}});''')
js,n=re.subn(r'\b(viewport|svg)\.addEventListener\("(pointerdown|pointermove|pointerup|pointercancel)",',r'gmsLegacy.listen(\1,"\2",',js)
assert n==6,n
put('},{passive:false});','},false);')
put('opening.setAttribute("data-boot","ready");','if(!gmsLegacy.checkLayout())return;opening.setAttribute("data-boot","ready");')
put('  const out = document.createElement("canvas");','''  if(w>8192||h>8192||w*h>16000000)throw new Error("此图像超出 IE 兼容版的画布范围。请用 Edge 或 Chrome 打开，或降低导出分辨率。");
  const out = document.createElement("canvas");''')
put('\'" style="--band:\'+(markerInk(model,size)||"#66708b")+\'"\'','\'" data-band="\'+(highlightedMasses(model).includes(size)?"red":markerInk(model,size)?"blue":"plain")+\'"\'')
put('<i style="--band:','<i style="background-color:',3)
put('<svg xmlns="http://www.w3.org/2000/svg"','<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"',3)
js,n=re.subn(r'(<image [^<>]*?) href=',r'\1 xlink:href=',js)
assert n==3,n
# Do not silently lose content in browsers that save only ArrayBuffers.
put('const count=input.valueAsNumber,','const count=Number(input.value),')
put('if(!input.reportValidity())return;\n  const count=', '''if(!/^\\d+$/.test(input.value.trim())||Number(input.value)<2||Number(input.value)>80)
    input.setCustomValidity("请输入 2 到 80 之间的整数。");
  if(!input.reportValidity())return;
  const count=''')
js=js.replace('.focus({preventScroll:true})','.focus()')
put('w>16384 || h>16384 || w*h>32_000_000 || image.getTileWidth()*image.getTileHeight()>32_000_000','w>8192 || h>8192 || w*h>16_000_000 || image.getTileWidth()*image.getTileHeight()>16_000_000')
put('TIFF 图像过大。请使用不超过 3200 万像素、单边不超过 16384 像素的图像。','此 TIFF 超出 IE 兼容版范围（1600 万像素、单边 8192 像素）。请改用 Edge 或 Chrome 打开。')
# Project, style and library saves do not use the asynchronous figure-export error handler.
put('function download(content,name,type) {','''function trySave(content,name,type,session) {
  try {download(content,name,type);return true;}
  catch(error){
    const message=error.message||"浏览器未完成保存，请在 Edge 或 Chrome 打开。";
    if(session)setReportStatus(session,message);else say(message);
    return false;
  }
}
function download(content,name,type) {''')
put('  download(JSON.stringify(project),fileName(project.image.name)+".gelweb","application/json");','  if(!trySave(JSON.stringify(project),fileName(project.image.name)+".gelweb","application/json"))return;')
put('已导出项目。未采用的候选刻度不会保存。','请在浏览器中保存项目。未采用的候选刻度不会保存。')
put('  download(JSON.stringify(markerLibrary,','  trySave(JSON.stringify(markerLibrary,')
put('  download(JSON.stringify({format:gelStyleFormat,','  trySave(JSON.stringify({format:gelStyleFormat,')
for text in ['reportMarkdown(session),base+"_图注.md","text/markdown;charset=utf-8"','reportCSV(session),base+"_图件清单.csv","text/csv;charset=utf-8"']:
    put('    download('+text+');','    if(!trySave('+text+',session))return;')
put('  a.href=URL.createObjectURL(blob);','''  if(navigator.msSaveBlob||navigator.msSaveOrOpenBlob){
    const ok=navigator.msSaveBlob?navigator.msSaveBlob(blob,name):navigator.msSaveOrOpenBlob(blob,name);
    if(ok===false)throw new Error("浏览器没有完成保存。请检查下载设置或在 Edge / Chrome 中另存。");
    return;
  }
  if(!("download" in a))throw new Error("当前窗口不支持本地保存，请在 Edge 或 Chrome 中打开。");
  a.href=URL.createObjectURL(blob);''')
put('    ui.hint="已生成 "+type.toUpperCase()+" · "+cm+" cm";','''    ui.hint="已生成 "+type.toUpperCase()+" · "+cm+" cm"+(type==="zip"&&!globalThis.crypto?.subtle?" · 当前浏览器不支持 SHA-256，未生成原图校验值":"");''')
section('  const out=canvas(width,height), ctx=ctx2d(out);\n  const url=URL.createObjectURL(new Blob([svg]', '\n}\nasync function pngFigure', '  '+load('raster.js').strip())
js=js.replace('new Blob(', 'gmsLegacy.blob(')
put('c.getContext("2d", opts)','c.getContext("2d")')
put('opening.remove();', 'opening.remove();gmsLegacy.schedule();')
# Keep the app's public input set truthful for the built-in IE codecs.
js=js.replace('image/jpeg,image/webp','image/jpeg').replace('PNG、JPEG 或 WebP','PNG 或 JPEG')
# Apply an IE-specific URL label to Safari-incompatible data when FileReader lacks a system MIME association.
put('reader.onload = () => resolve(reader.result);','''reader.onload = () => resolve(String(reader.result).replace(/^data:(?:application\/octet-stream)?;base64,/i,()=>{
      const ext=String(file.name||"").split(".").pop().toLowerCase();
      return "data:"+({png:"image/png",jpeg:"image/jpeg",jpg:"image/jpeg",bmp:"image/bmp",tif:"image/tiff",tiff:"image/tiff"}[ext]||"application/octet-stream")+";base64,";
    }));''')
save('legacy-app.js',js);save('legacy-geo.js',geo)
themes,converted=prepare(css)
converted=add_ms_flex(converted+'\n'+load('ie.css'))
# Include properties read via destructuring, as well as .dataset.foo.
keys=sorted(set(re.findall(r'\.dataset\.(\w+)',js))|{'reportCaption','reportInclude'})
bridge=load("bridge.js").replace('__LEGACY_THEMES__',json.dumps(themes)).replace('__LEGACY_CSS__',json.dumps(converted,ensure_ascii=False)).replace('__DATA_KEYS__',json.dumps(keys))
save('legacy-bridge.js',bridge);save('legacy.css',converted)
subprocess.check_call(['node','compile.cjs','legacy-geo','legacy-app'])
license_text='\n'.join([n+'\n'+load('node_modules/'+n+'/LICENSE') for n in ('core-js-bundle','@babel/helpers')])
assert '*/' not in license_text
def wrap(contents):
    assert '</script' not in contents.lower()
    return '''<script>
if (document.getElementById("opening") && document.getElementById("opening").getAttribute("data-boot")==="legacy") {
(function(){
'''+contents+'''
}).call(window);
}
</script>'''
fallback=marker+'\n'+'\n'.join([
    wrap('/*\n'+license_text+'*/\n'+load('out-poly.js')+'\n'+bridge),
    wrap(load('out-legacy-geo.js')),wrap(load('out-legacy-app.js'))])
s=s.replace('<style>\n','<style id="studio-style">\n',1).replace('/* This page must','</style>\n<style>\n/* This page must',1)
s=s.replace('if (document.getElementById("opening").getAttribute("data-boot")==="starting")', 'if (document.getElementById("opening") && document.getElementById("opening").getAttribute("data-boot")==="starting")')
s=s.replace('if (opening.getAttribute("data-boot")==="starting")','if (opening && opening.getAttribute("data-boot")==="starting")')
s=s.replace('</body>\n</html>',fallback+'\n</body>\n</html>')
assert s.count('<!-- Windows compatibility')==1
subprocess.run(['node','-e',r"""const fs=require("fs"),a=require("acorn"),s=fs.readFileSync(0,"utf8");
let classic=0,modern=0;
for(const [,attr,code] of s.matchAll(/<script( type="module")?>([\s\S]*?)<\/script>/g)){
  if(attr){a.parse(code,{ecmaVersion:"latest",sourceType:"module"});modern++;}
  else{a.parse(code,{ecmaVersion:5,sourceType:"script"});classic++;}
}
if(classic!==4||modern!==2)throw Error("Missing script");
console.log("ES5 classic scripts verified:",classic,"Modern modules verified:",modern);
"""],input=s.encode("utf-8"),check=True)
save(target,s)
print("Offline HTML",len(s.encode("utf-8")),"bytes")
