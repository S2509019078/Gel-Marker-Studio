/* Offline MSHTML adapters. Executed only in standards document modes 10 and 11. */
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  function by(id) { return doc.getElementById(id); }
  function each(list, fn) { for (var i=0; i<list.length; i++) fn(list[i],i); }
  function method(proto, name, f) {
    if (!proto[name]) Object.defineProperty(proto, name, {value:f, configurable:true, writable:true});
  }
  function reflect(proto, name) {
    if (!(name in proto)) Object.defineProperty(proto, name, {
      configurable:true, get:function(){return this.hasAttribute(name);},
      set:function(v){if(v)this.setAttribute(name,"");else this.removeAttribute(name);}
    });
  }
  function event(el,type) {
    var e=doc.createEvent("Event");
    e.initEvent(type,false,true);
    return el.dispatchEvent(e);
  }
  function utf8(text) {
    var s=String(text), out=new Uint8Array(s.length*3), i=0, j=0, n, l;
    while(i<s.length) {
      n=s.charCodeAt(i++);
      if(n>=55296 && n<=56319 && (l=s.charCodeAt(i))>=56320 && l<=57343) {
        n=(n-55296)*1024+l-56320+65536;
        i++;
      } else if (n>=55296 && n<=57343) n=65533;
      if (n<128) out[j++]=n;
      else {
        if(n<2048) out[j++]=192|(n>>6);
        else {
          if(n<65536) out[j++]=224|(n>>12);
          else {out[j++]=240|(n>>18);out[j++]=128|((n>>12)&63);}
          out[j++]=128|((n>>6)&63);
        }
        out[j++]=128|(n&63);
      }
    }
    return out.slice(0,j);
  }
  if (!window.TextEncoder) {
    window.TextEncoder=function TextEncoder(){};
    window.TextEncoder.prototype.encode=function(s){return utf8(s===undefined?"":s);};
  }
  if (!window.TextDecoder) {
    window.TextDecoder=function TextDecoder(label,options){
      this.fatal=!!(options&&options.fatal);
      this.ignoreBOM=!!(options&&options.ignoreBOM);
    };
    window.TextDecoder.prototype.decode=function(buffer){
      var a=buffer&&buffer.buffer?new Uint8Array(buffer.buffer,buffer.byteOffset,buffer.byteLength):new Uint8Array(buffer||0);
      var result="", i=0, n, left, first, low, high;
      function bad(fatal){if(fatal)throw new TypeError("UTF-8 文本无效。");return 65533;}
      while(i<a.length) {
        first=a[i++]; low=128; high=191;
        if(first<128){n=first;left=0;}
        else if(first>=194&&first<=223){n=first&31;left=1;}
        else if(first>=224&&first<=239){n=first&15;left=2;if(first===224)low=160;if(first===237)high=159;}
        else if(first>=240&&first<=244){n=first&7;left=3;if(first===240)low=144;if(first===244)high=143;}
        else {n=bad(this.fatal);left=0;}
        while(left-->0) {
          if(i>=a.length||a[i]<low||a[i]>high){n=bad(this.fatal);break;}
          n=(n<<6)|(a[i++]&63); low=128;high=191;
        }
        if(n>65535){n-=65536;result+=String.fromCharCode(55296+(n>>10),56320+(n&1023));}
        else result+=String.fromCharCode(n);
      }
      return !this.ignoreBOM&&result.charCodeAt(0)===65279?result.slice(1):result;
    };
  }
  function read(blob,asText){
    return new Promise(function(resolve,reject){
      var r=new FileReader();
      r.onload=function(){resolve(r.result);};
      r.onerror=r.onabort=function(){reject(new Error("读取文件失败。"));};
      if(asText)r.readAsText(blob,"UTF-8");else r.readAsArrayBuffer(blob);
    });
  }
  method(Blob.prototype,"arrayBuffer",function(){return read(this,false);});
  method(Blob.prototype,"text",function(){return read(this,true);});
  method(HTMLCanvasElement.prototype,"toBlob",function(cb,type,quality){
    var url=this.toDataURL(type||"image/png",quality), pos=url.indexOf(","), raw=atob(url.slice(pos+1));
    if(pos<0||!raw.length){cb(null);return;}
    var bytes=new Uint8Array(raw.length);
    for(var i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
    cb(new Blob([bytes.buffer],{type:url.slice(5,url.indexOf(";"))}));
  });
  method(Object.getPrototypeOf(doc.createElement("canvas").getContext("2d")),"ellipse",function(x,y,rx,ry,angle,start,end,anti){
    this.save();this.translate(x,y);this.rotate(angle);this.scale(rx,ry);this.arc(0,0,1,start,end,!!anti);this.restore();
  });
  method(String.prototype,"normalize",function(form){
    var s=String(this);
    return form==="NFKC"?s.replace(/[\uff01-\uff5e]/g,function(c){return String.fromCharCode(c.charCodeAt(0)-65248);}).replace(/\u3000/g," "):s;
  });
  var ep=Element.prototype,hp=HTMLElement.prototype;
  method(ep,"matches",ep.msMatchesSelector||function(s){return Array.prototype.indexOf.call(doc.querySelectorAll(s),this)!==-1;});
  method(ep,"closest",function(s){
    for(var n=this;n&&n.nodeType===1;n=n.parentNode)if(n.matches(s))return n;
    return null;
  });
  method(ep,"append",function(){for(var i=0;i<arguments.length;i++){
    var a=arguments[i];this.appendChild(a&&a.nodeType?a:doc.createTextNode(String(a)));
  }});
  method(ep,"replaceChildren",function(){
    while(this.firstChild)this.removeChild(this.firstChild);
    this.append.apply(this,arguments);
  });
  method(ep,"remove",function(){if(this.parentNode)this.parentNode.removeChild(this);});
  if(!("isConnected" in ep))Object.defineProperty(ep,"isConnected",{get:function(){return root.contains(this);}});
  reflect(hp,"hidden");
  var dataKeys=__DATA_KEYS__;
  function enableDataset(node,proto){
    if(!("dataset" in node))Object.defineProperty(proto,"dataset",{configurable:true,get:function(){
      var obj={},self=this;
      each(dataKeys,function(key){
        var attr="data-"+key.replace(/[A-Z]/g,function(x){return "-"+x.toLowerCase();});
        Object.defineProperty(obj,key,{enumerable:true,get:function(){
          return self.hasAttribute(attr)?self.getAttribute(attr):undefined;
        },set:function(v){self.setAttribute(attr,String(v));}});
      });
      return obj;
    }});
  }
  enableDataset(root,hp);
  if(window.SVGElement)reflect(SVGElement.prototype,"hidden");
  if(window.SVGElement)enableDataset(doc.createElementNS("http://www.w3.org/2000/svg","svg"),SVGElement.prototype);
  if(window.NodeList)method(NodeList.prototype,"forEach",Array.prototype.forEach);
  if(window.HTMLInputElement)method(HTMLInputElement.prototype,"reportValidity",function(){
    var ok=!this.checkValidity||this.checkValidity();
    if(!ok){this.focus();window.alert(this.validationMessage||"请检查输入的内容。");}
    return ok;
  });
  if(!window.ResizeObserver) {
    window.ResizeObserver=function ResizeObserver(callback){
      this.observe=function(el){
        var w=-1,h=-1;
        var measure=function(){
          if(el.clientWidth!==w||el.clientHeight!==h){w=el.clientWidth;h=el.clientHeight;callback();}
        };
        viewCallbacks.push(measure);schedule();
      };
    };
  }
  var frame=0, viewCallbacks=[];
  function schedule(){
    if(!frame)frame=window.requestAnimationFrame(function(){
      frame=0;each(viewCallbacks,function(fn){fn();});fitPreview();
    });
  }
  window.addEventListener("resize",schedule);
  var openModal=null, previous=null, curtain=doc.createElement("div");
  curtain.id="ie-shade";curtain.hidden=true;by("studio").appendChild(curtain);
  function dismiss(){
    var el=openModal;
    if(el&&event(el,"cancel")&&el===openModal)el.close();
  }
  curtain.onclick=dismiss;
  by("dialog").querySelector("form").onsubmit=function(e){e.preventDefault();dismiss();return false;};
  by("dialog").querySelector(".dialog-close").onclick=function(e){e.preventDefault();dismiss();};
  try{by("theme-board").setAttribute("type","text");}catch(ignore){}
  by("theme-board").setAttribute("maxlength","7");
  by("theme-board").setAttribute("placeholder","#222B36");
  try{by("theme-accent").setAttribute("type","text");}catch(ignore){}
  by("file-input").setAttribute("accept",".tif,.tiff,.png,.jpeg,.jpg,.bmp");
  var info=doc.querySelector(".import-copy p");
  if(info)info.innerHTML="兼容版支持 TIFF、PNG 和 JPEG。<br>建议用「保存项目」另存 .gelweb 文件。";
  var system=doc.querySelector('#appearance [data-choice="system"]');
  if(system){
    system.title="旧版 IE 可能无法读取系统配色，此时使用浅色。";
    system.setAttribute("aria-label",system.title);
  }
  var badge=doc.querySelector(".brand .version");
  if(badge){badge.textContent+=" · IE "+doc.documentMode;badge.title="IE 兼容版。部分格式和自动草稿受浏览器限制。";}
  each([by("dialog"),by("appearance")],function(d){
    reflect(d,"open");
    d.setAttribute("aria-modal","true");d.setAttribute("role","dialog");d.setAttribute("tabindex","-1");
    d.showModal=function(){
      if(openModal&&openModal!==d)openModal.close();
      if(d===openModal)return;
      previous=doc.activeElement;
      openModal=d;curtain.hidden=false;
      d.open=true;d.scrollTop=0;
      var item=d.querySelector("button:not([disabled]),input:not([disabled])");
      (item||d).focus();schedule();
    };
    d.close=function(){
      if(!d.open)return;
      d.open=false;curtain.hidden=true;openModal=null;
      var old=previous;previous=null;
      if(old&&root.contains(old))try{old.focus();}catch(ignore){}
      event(d,"close");schedule();
    };
  });
  doc.addEventListener("focusin",function(e){
    if(openModal&&!openModal.contains(e.target))openModal.focus();
  });
  var detailsFallback=!("open" in doc.createElement("details"));
  if(detailsFallback){
    reflect(hp,"open");root.setAttribute("data-manual-details","yes");
    doc.addEventListener("click",function(e){
      var summary=e.target.closest&&e.target.closest("summary");
      if(summary&&summary.parentNode&&!e.defaultPrevented){
        e.preventDefault();var d=summary.parentNode;d.open=!d.open;
        summary.setAttribute("aria-expanded",String(d.open));schedule();
      }
    });
  }
  function fixDetails(){
    if(detailsFallback)each(doc.querySelectorAll("details>summary"),function(s){
      s.tabIndex=0;s.setAttribute("role","button");s.setAttribute("aria-expanded",String(s.parentNode.open));
    });
  }
  function keys(e){
    var map={Esc:"Escape",Left:"ArrowLeft",Up:"ArrowUp",Down:"ArrowDown",Right:"ArrowRight",Del:"Delete",Spacebar:" "};
    var key=map[e.key]||e.key;
    if(key!==e.key)try{Object.defineProperty(e,"key",{value:key});}catch(ignore){}
    if(!e.code&&key===" ")try{Object.defineProperty(e,"code",{value:"Space"});}catch(ignore){}
    if(e.type==="keyup")return;
    if(detailsFallback&&e.target.tagName==="SUMMARY"&&(key===" "||key==="Enter")){
      e.preventDefault();e.target.click();return;
    }
    if(!openModal)return;
    if(key==="Escape"){e.preventDefault();e.stopPropagation();dismiss();return;}
    if(key==="Tab"){
      var items=[];
      each(openModal.querySelectorAll("button,input,textarea,select,a[href],[tabindex]"),function(i){
        if(i.tabIndex>=0&&!i.disabled&&(i.offsetWidth||i.offsetHeight))items.push(i);
      });
      var first=items[0],last=items[items.length-1],current=doc.activeElement;
      if(!first){e.preventDefault();return;}
      if(current===openModal||(e.shiftKey?current===first:current===last)){
        e.preventDefault();(e.shiftKey?last:first).focus();
      }
    }
  }
  doc.addEventListener("keydown",keys,true);
  doc.addEventListener("keyup",keys,true);
  each(doc.querySelectorAll("#appearance [data-choice]"),function(button){
    var c=button.getAttribute("data-choice");
    if(/^#[0-9a-f]{6}$/i.test(c)){
      button.style.backgroundColor=c;
      button.style.color=parseInt(c.substr(1,2),16)*.299+parseInt(c.substr(3,2),16)*.587+parseInt(c.substr(5,2),16)*.114>160?"#101925":"#fff";
    }
  });
  var themes=__LEGACY_THEMES__, sheet=__LEGACY_CSS__;
  function theme(values,dark,large){
    var vars=Object.assign({},themes[0],dark?themes[1]:{},large?themes[2]:{},values);
    var code=sheet.replace(/var\(--([\w-]+)\)/g,function(_,name){return vars[name]||"inherit";});
    var style=by("studio-style");
    if(style.styleSheet)style.styleSheet.cssText=code;else style.textContent=code;
    schedule();
  }
  function fitPreview(){
    var parent=by("export-figure"), paper=parent&&parent.querySelector(".export-paper");
    if(paper&&parent.clientWidth&&parent.clientHeight){
      var svg=paper.querySelector("svg"), detail=parent.getAttribute("data-detail")==="true";
      var ratio=Number(svg.getAttribute("width"))/Number(svg.getAttribute("height"));
      var cw=parent.clientWidth,ch=parent.clientHeight;
      var w=detail?Math.max(cw-24,Number(paper.getAttribute("data-detail-width"))):Math.min(cw-24,(ch-24)*ratio);
      var h=w/ratio;
      if(w>0&&h>0){
        paper.style.width=w+"px";paper.style.height=h+"px";
        paper.style.marginLeft=Math.max(12,(cw-w)/2)+"px";paper.style.marginTop=Math.max(12,(ch-h)/2)+"px";
      }
    }
    var report=doc.querySelector(".report-preview svg, #report-preview svg");
    if(report&&report.parentNode.clientWidth){
      report.style.height=(report.parentNode.clientWidth*Number(report.getAttribute("height"))/Number(report.getAttribute("width")))+"px";
    }
    var stage=doc.querySelector(".photo-stage");
    if(stage)stage.style.height=(stage.clientWidth/Number(stage.getAttribute("data-aspect")))+"px";
  }
  function setSVG(svg,markup,append) {
    var tmp=doc.createElement("div");
    tmp.innerHTML='<svg xmlns="http://www.w3.org/2000/svg">'+markup+'</svg>';
    if(!append)while(svg.firstChild)svg.removeChild(svg.firstChild);
    var group=tmp.firstChild;
    while(group.firstChild)svg.appendChild(group.firstChild);
  }
  function blob(parts,opts){
    var pieces=parts.map(function(part){
      if(typeof part==="string")return utf8(part).buffer;
      if(part&&part.buffer&&part.byteLength!==undefined){
        if(part.byteLength===part.buffer.byteLength)return part.buffer;
        var tmp=new Uint8Array(part.byteLength);tmp.set(new Uint8Array(part.buffer,part.byteOffset,part.byteLength));return tmp.buffer;
      }
      return part;
    });
    return new Blob(pieces,opts);
  }
  var msPointers=!!(window.MSPointerEvent||navigator.msPointerEnabled)&&!window.PointerEvent;
  var pointerNames={pointerdown:"MSPointerDown",pointerup:"MSPointerUp",pointermove:"MSPointerMove",
    pointercancel:"MSPointerCancel",lostpointercapture:"MSLostPointerCapture"};
  function listen(el,name,callback){
    el.addEventListener(msPointers?pointerNames[name]:name,callback,false);
  }
  function capture(el,id){
    try{
      if(el.setPointerCapture)el.setPointerCapture(id);
      else if(el.msSetPointerCapture)el.msSetPointerCapture(id);
    }catch(ignore){}
  }
  function release(el,id){
    try{
      if(el.releasePointerCapture&&(!el.hasPointerCapture||el.hasPointerCapture(id)))el.releasePointerCapture(id);
      else if(el.msReleasePointerCapture)el.msReleasePointerCapture(id);
    }catch(ignore){}
  }
  function focusImage(el){
    var target=el.focus?el:el.parentNode;
    if(!el.focus)target.tabIndex=0;
    try{target.focus();}catch(ignore){}
  }
  function checkLayout(){
    // Verify the modal really disappears before exposing the desktop.
    var shell=by("studio"),dlg=by("dialog"),themePanel=by("appearance");
    if(dlg.offsetWidth||dlg.offsetHeight||themePanel.offsetWidth||themePanel.offsetHeight){
      shell.style.display="none";shell.hidden=true;
      by("opening-title").textContent="请用 Edge 或 Chrome 打开";
      by("opening-reason").textContent="当前窗口无法正确显示编辑器，已暂停启动。";
      by("opening").setAttribute("data-boot","layout");
      return false;
    }
    return true;
  }

  window.gmsLegacy={blob:blob,theme:theme,listen:listen,capture:capture,release:release,focusImage:focusImage,checkLayout:checkLayout,schedule:schedule,fitPreview:fitPreview,setSVG:setSVG,fixDetails:fixDetails,
    toggle:function(el,name,on){el.classList[on?"add":"remove"](name);}
  };
}());
