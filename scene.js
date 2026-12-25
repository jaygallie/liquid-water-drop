/* Scene renderer for the roaming lens. It reconstructs supported DOM elements; no third-party capture or requests. */
(()=>{const root=document.getElementById('jg-draft');if(!root||root.jgGlassWorld)return;
const bitmap=document.createElement('canvas'),g=bitmap.getContext('2d',{alpha:false});if(!g)return;
let w=0,h=0,sceneX=0,sceneY=0,sceneQuality=-1,dirty=true,version=0,held=null,lastView=0;const gpu=new WeakMap();
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));const clearColor=c=>!c||c==='transparent'||c==='rgba(0, 0, 0, 0)';
const visible=(e,s)=>s.display!=='none'&&s.visibility!=='hidden'&&Number(s.opacity)>.02&&!e.closest('canvas,[hidden],.jg-water-real,.jg-phase-optics,[inert]');
// Refresh only the rotating specialty strip; the rest of the scene stays cached.
const liveWord=root.querySelector('.jg-line > span');
const wordPatch=document.createElement('canvas'),wordCtx=wordPatch.getContext('2d',{alpha:false});
function syncLiveSpecialty(gl,data,b,x,y){
 if(!liveWord||!wordCtx||!w||!h)return;
 const r=root.getBoundingClientRect(),q=liveWord.getBoundingClientRect();
 const left=q.left-r.left,top=q.top-r.top;
 const dx=b.x+x,dy=b.y+y;
 if(dx+b.dw+30<left-70||dx-30>left+q.width+70||dy+b.dh+30<top-70||dy-30>top+q.height+70)return;
 const s=getComputedStyle(liveWord,'::after'),content=s.content,opacity=Number(s.opacity);
 const word=/^(["'])/.test(content)?content.slice(1,-1):'';
 const shift=parseFloat(s.left)||0,topShift=parseFloat(s.top)||0;
 const sig=[left,top,q.width,q.height,word,shift,topShift,opacity,s.filter,s.textShadow,s.color,s.fontSize,s.fontWeight,s.fontFamily].join('|');
 if(data.liveWord===sig)return;
 const sx=bitmap.width/w,sy=bitmap.height/h;
 const x0=Math.max(0,Math.floor((left-sceneX-74)*sx)),y0=Math.max(0,Math.floor((top-sceneY-74)*sy));
 const x1=Math.min(bitmap.width,Math.ceil((left-sceneX+q.width+110)*sx)),y1=Math.min(bitmap.height,Math.ceil((top-sceneY+q.height+74)*sy));
 const pw=x1-x0,ph=y1-y0;if(pw<1||ph<1)return;
 if(wordPatch.width!==pw||wordPatch.height!==ph){wordPatch.width=pw;wordPatch.height=ph;}
 wordCtx.setTransform(1,0,0,1,0,0);wordCtx.globalAlpha=1;wordCtx.shadowColor='transparent';wordCtx.shadowBlur=0;wordCtx.shadowOffsetX=0;
 wordCtx.drawImage(bitmap,x0,y0,pw,ph,0,0,pw,ph);
 if(word&&opacity>0&&s.display!=='none'&&s.visibility!=='hidden'){
  const fontSize=parseFloat(s.fontSize)||16;
  wordCtx.setTransform(sx,0,0,sy,-x0-sceneX*sx,-y0-sceneY*sy);
  wordCtx.font=s.fontWeight+' '+s.fontSize+' '+s.fontFamily;wordCtx.textBaseline='alphabetic';wordCtx.textAlign='left';
  const m=wordCtx.measureText(word),a=m.fontBoundingBoxAscent||fontSize*.83,d=m.fontBoundingBoxDescent||fontSize*.18;
  const bx=left+shift,by=top+topShift+((parseFloat(s.lineHeight)||q.height)-a-d)/2+a;
  const blur=parseFloat(s.filter.match(/blur\(([\d.]+)/)?.[1])||0;
  wordCtx.globalAlpha=opacity;wordCtx.fillStyle=s.color;
  const far=4096;
  const shadows=s.textShadow==='none'?[]:s.textShadow.split(/,(?![^()]*\))/);
  for(const shadow of shadows.reverse()){
   const color=shadow.match(/rgba?\([^)]*\)|#[\da-f]+/i)?.[0]||s.color;
   const sizes=[...shadow.matchAll(/(-?[\d.]+)px/g)].map(n=>Number(n[1]));
   wordCtx.shadowColor=color;wordCtx.shadowBlur=Math.hypot(sizes[2]||0,blur)*sx;wordCtx.shadowOffsetX=far*sx;
   wordCtx.fillText(word,bx-far,by);
  }
  if(blur>.28){wordCtx.shadowColor=s.color;wordCtx.shadowBlur=blur*sx*1.7;wordCtx.shadowOffsetX=far*sx;wordCtx.fillText(word,bx-far,by);}
  else{wordCtx.shadowColor='transparent';wordCtx.shadowBlur=0;wordCtx.shadowOffsetX=0;wordCtx.fillText(word,bx,by);}
 }
 gl.texSubImage2D(gl.TEXTURE_2D,0,x0,y0,gl.RGBA,gl.UNSIGNED_BYTE,wordPatch);
 data.liveWord=sig;
}
const zoomSceneQuality=(b)=>{const z=Math.max(1,window.visualViewport?.scale||1);return z>1.06||b.highQuality?Math.min(6,Math.max(2,Math.ceil((devicePixelRatio||1)*z*2)/2)):0;};function sceneBounds(b,x,y,pad,r){const dx=b.x+x,dy=b.y+y;const left=clamp(Math.floor(dx-pad),0,Math.max(0,r.width-1)),top=clamp(Math.floor(dy-pad),0,Math.max(0,r.height-1));return {left,top,right:clamp(Math.ceil(dx+b.dw+pad),left+1,r.width),bottom:clamp(Math.ceil(dy+b.dh+pad),top+1,r.height)};}function sceneNeedsCapture(b,x,y){const quality=zoomSceneQuality(b);if(dirty||quality!==sceneQuality)return true;if(!quality)return false;const r=root.getBoundingClientRect(),p=sceneBounds(b,x,y,Math.max(28,b.dw*.24),r);return p.left<sceneX||p.top<sceneY||p.right>sceneX+w+.01||p.bottom>sceneY+h+.01;}function capture(gl,b,x,y){const r=root.getBoundingClientRect();if(r.width<1||r.height<1)return false;sceneQuality=zoomSceneQuality(b);let scale;if(sceneQuality){const p=sceneBounds(b,x,y,Math.max(85,b.dw*.36),r);sceneX=p.left;sceneY=p.top;w=p.right-p.left;h=p.bottom-p.top;const maxTex=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE)||4096);scale=Math.min(sceneQuality,maxTex/w,maxTex/h,Math.sqrt(4500000/(w*h)));}else{sceneX=sceneY=0;w=r.width;h=r.height;scale=Math.min(1.35,2400/w,2800/h);}bitmap.width=Math.max(1,Math.ceil(w*scale));bitmap.height=Math.max(1,Math.ceil(h*scale));g.setTransform(bitmap.width/w,0,0,bitmap.height/h,-sceneX*bitmap.width/w,-sceneY*bitmap.height/h);g.globalAlpha=1;g.fillStyle=getComputedStyle(root).backgroundColor;g.fillRect(sceneX,sceneY,w,h);
for(const e of root.querySelectorAll('header,footer,main,section,article,nav,figure,a,div')){const s=getComputedStyle(e);if(!visible(e,s))continue;const q=e.getBoundingClientRect(),x=q.left-r.left,y=q.top-r.top;if(q.width<1||q.height<1)continue;if(!clearColor(s.backgroundColor)){g.fillStyle=s.backgroundColor;g.fillRect(x,y,q.width,q.height);}if(parseFloat(s.borderTopWidth)>.3&&s.borderTopStyle!=='none'){g.fillStyle=s.borderTopColor;g.fillRect(x,y,q.width,parseFloat(s.borderTopWidth));}if(parseFloat(s.borderBottomWidth)>.3&&s.borderBottomStyle!=='none'){g.fillStyle=s.borderBottomColor;g.fillRect(x,y+q.height-parseFloat(s.borderBottomWidth),q.width,parseFloat(s.borderBottomWidth));}}
for(const i of root.querySelectorAll('img')){const s=getComputedStyle(i),q=i.getBoundingClientRect();if(!visible(i,s)||q.width<1||q.height<1||!i.complete||!i.naturalWidth)continue;let u;try{u=new URL(i.currentSrc||i.src,location.href);}catch{continue;}if(u.origin!==location.origin)continue;const x=q.left-r.left,y=q.top-r.top;g.save();g.beginPath();g.rect(x,y,q.width,q.height);g.clip();let iw=q.width,ih=q.height;if(s.objectFit==='cover'||s.objectFit==='contain'){const k=(s.objectFit==='cover'?Math.max:Math.min)(q.width/i.naturalWidth,q.height/i.naturalHeight);iw=i.naturalWidth*k;ih=i.naturalHeight*k;}g.drawImage(i,x+(q.width-iw)/2,y+(q.height-ih)/2,iw,ih);g.restore();}
for(const svg of root.querySelectorAll('svg')){const q=svg.getBoundingClientRect(),vb=svg.viewBox.baseVal;const style=getComputedStyle(svg);if(!visible(svg,style)||!q.width||!q.height||!vb.width||!vb.height)continue;const scale=Math.min(q.width/vb.width,q.height/vb.height);g.save();g.translate(q.left-r.left+(q.width-vb.width*scale)/2,q.top-r.top+(q.height-vb.height*scale)/2);g.scale(scale,scale);g.translate(-vb.x,-vb.y);const logoLink=svg.closest('a');const isJG=!!logoLink&&(/top of page/i.test(logoLink.getAttribute('aria-label')||'')||/jg-draft$/.test(logoLink.getAttribute('href')||''));const all=[...svg.querySelectorAll('path[d]')],plain=all.filter(p=>!p.closest('defs,clipPath,mask')),masked=all.filter(p=>p.closest('mask,clipPath'));const silhouettes=isJG&&masked.length?masked:isJG&&!plain.length?all:plain;let brand=getComputedStyle(root).color||'#f6f3ed';if(isJG){const stops=[...svg.querySelectorAll('linearGradient stop')];if(stops.length>1){const gradient=g.createLinearGradient(vb.x,vb.y,vb.x+vb.width,vb.y);stops.forEach((stop,i)=>{const raw=stop.getAttribute('offset')||String(i/(stops.length-1));const a=parseFloat(raw);gradient.addColorStop(clamp(a/(raw.includes('%')?100:1),0,1),getComputedStyle(stop).stopColor||'#f6f3ed');});brand=gradient;}}for(const path of silhouettes){const cs=getComputedStyle(path);if(!isJG&&cs.fill==='none')continue;g.fillStyle=isJG?brand:cs.fill.startsWith('url(')?'#f6f3ed':cs.fill;g.save();try{const sm=svg.getCTM(),pm=path.getCTM();if(sm&&pm){const rel=sm.inverse().multiply(pm);g.transform(rel.a,rel.b,rel.c,rel.d,rel.e,rel.f);}g.fill(new Path2D(path.getAttribute('d')),cs.fillRule||'nonzero');}catch{}g.restore();}g.restore();}
const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),range=document.createRange();let node;g.textBaseline='alphabetic';g.textAlign='left';while(node=walker.nextNode()){const e=node.parentElement;if(!e||e===liveWord||!node.data.trim()||e.closest('script,style,svg,[aria-hidden="true"],.screen-reader-text,.sr-only'))continue;const s=getComputedStyle(e);if(!visible(e,s)||s.clipPath==='inset(50%)'||s.clip==='rect(0px, 0px, 0px, 0px)')continue;g.font=(s.fontStyle==='normal'?'':s.fontStyle+' ')+s.fontWeight+' '+s.fontSize+' '+s.fontFamily;g.globalAlpha=Number(s.opacity)||1;const label=e.textContent.trim()==='JAY GALLIE / TORONTO';for(let j=0;j<node.length;j++){let char=node.data[j];if(!char.trim())continue;if(s.textTransform==='uppercase')char=char.toUpperCase();range.setStart(node,j);range.setEnd(node,j+1);const q=range.getBoundingClientRect();if(q.width<.15||q.height<2)continue;const m=g.measureText(char),a=m.fontBoundingBoxAscent||parseFloat(s.fontSize)*.83,d=m.fontBoundingBoxDescent||parseFloat(s.fontSize)*.18;let color=s.color;if(label){const t=j/Math.max(1,node.length-1);color='rgb('+Math.round(255-77*t)+','+Math.round(147+1*t)+','+Math.round(123+132*t)+')';}else if(clearColor(color)||s.webkitTextFillColor==='rgba(0, 0, 0, 0)'){color=getComputedStyle(root).color||'#f6f3ed';}g.fillStyle=color;if(e.classList.contains("jg-type-letter")&&root.jgDrawTiltedLetter)root.jgDrawTiltedLetter(g,char,q,s,r);else g.fillText(char,q.left-r.left,q.top-r.top+(q.height-a-d)/2+a);}}g.globalAlpha=1;dirty=false;version++;return true;}
root.addEventListener('load',e=>{if(e.target instanceof HTMLImageElement)dirty=true},true);new ResizeObserver(()=>{dirty=true}).observe(root);window.addEventListener("jg-theme-change",()=>{dirty=true});document.fonts?.ready.then(()=>{dirty=true});
root.addEventListener('pointerdown',e=>{if(!e.target.classList?.contains('jg-spectrum-pass'))return;held={id:e.pointerId,y:e.clientY};lastView=root.getBoundingClientRect().top;dirty=true;for(const i of root.querySelectorAll('img[loading=lazy]'))i.loading='eager';},true);
root.addEventListener('pointermove',e=>{if(held?.id!==e.pointerId)return;held.y=e.clientY;lastView=root.getBoundingClientRect().top;},true);
for(const type of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(type,e=>{if(held?.id===e.pointerId)held=null},true);
root.jgGlassWorld={advance(dt){if(!held)return 0;const el=document.scrollingElement,margin=64;if(!el)return 0;const low=clamp((held.y-(innerHeight-margin))/margin,0,1),high=clamp((margin-held.y)/margin,0,1);const step=(low*low-high*high)*520*dt;if(Math.abs(step)>.24)el.scrollTop=el.scrollTop+step;const next=root.getBoundingClientRect().top,dy=lastView-next;lastView=next;return dy;},bind(gl,U,base,b,x,y,mode){if(mode){if(sceneNeedsCapture(b,x,y)&&!capture(gl,b,x,y)&&!version){gl.bindTexture(gl.TEXTURE_2D,base);gl.uniform2f(U.size,b.w,b.hh);gl.uniform2f(U.origin,x,y);return;}let data=gpu.get(gl);if(!data){data={tex:gl.createTexture(),version:-1};if(!data.tex)return;gpu.set(gl,data);gl.bindTexture(gl.TEXTURE_2D,data.tex);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);}else gl.bindTexture(gl.TEXTURE_2D,data.tex);if(data.version!==version){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);data.version=version;data.liveWord=null;}syncLiveSpecialty(gl,data,b,x,y);gl.uniform2f(U.size,w,h);gl.uniform2f(U.origin,b.x+x-sceneX,b.y+y-sceneY);}else{gl.bindTexture(gl.TEXTURE_2D,base);gl.uniform2f(U.size,b.w,b.hh);gl.uniform2f(U.origin,x,y);}}};
})();
