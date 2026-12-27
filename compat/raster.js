// Avoid relying on MSHTML rasterisation of a blob: SVG with embedded images.
  if(width>8192||height>8192||width*height>16000000)throw new Error("此分辨率超出兼容版画布范围，请减小宽度或 DPI，或在 Chrome / Edge 中导出。");
  const out=canvas(width,height),ctx=ctx2d(out);
  const sources=[],pattern=/<image\s[^>]*?\s(?:xlink:)?href="([^"]+)"/g;
  let found;
  while((found=pattern.exec(svg)))sources.push(found[1]);
  const gels=scene.panels?scene.panels.map(panel=>panel.gel):[scene.gel];
  if(!gels.length||gels.length!==sources.length)throw new Error("无法完整读取成图中的胶图，已停止导出。");
  ctx.fillStyle="#fff";ctx.fillRect(0,0,width,height);
  ctx.scale(width/scene.w,height/scene.h);
  for(let i=0;i<gels.length;i++){
    const g=gels[i];
    const img=await loadImage(sources[i]);
    ctx.drawImage(img,g.x,g.y,g.w,g.h);
  }
  for(const o of scene.items){
    ctx.save();
    if(o.type==="line"){
      ctx.strokeStyle=o.color||"#101514";
      ctx.lineWidth=o.weight;
      ctx.beginPath();ctx.moveTo(o.x,o.y);ctx.lineTo(o.x2,o.y2);ctx.stroke();
      if(o.arrow){
        const size=o.arrowSize??7,dx=o.x2<o.x?-size:size;
        ctx.fillStyle="#101514";ctx.beginPath();ctx.moveTo(o.x,o.y);
        ctx.lineTo(o.x+dx,o.y-size/2);ctx.lineTo(o.x+dx,o.y+size/2);
        ctx.closePath();ctx.fill();
      }
    }else{
      ctx.translate(o.x,o.y);ctx.rotate((o.angle||0)*Math.PI/180);
      ctx.font=(o.italic?"italic ":"")+(o.bold?"700 ":"400 ")+o.size+'px "'+o.family+'", "Microsoft YaHei", sans-serif';
      ctx.fillStyle=o.color||"#101514";ctx.textAlign="center";ctx.textBaseline="alphabetic";
      o.lines.forEach((line,i)=>ctx.fillText(line,0,(i-(o.lines.length-1)/2)*o.lineHeight+.34*o.size));
    }
    ctx.restore();
  }
  return out;
