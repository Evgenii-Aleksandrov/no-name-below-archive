'use strict';
// Read-only adaptation of tools/talent_planner.html. Uses current native Atlas
// entry_origin / requires / cross_path rules; never contacts editor endpoints.
function setupPlanner(catalog, byId, statText, esc) {
  const el=id=>document.getElementById(id), canvas=el('atlas'), ctx=canvas.getContext('2d');
  const nodes=catalog.records.filter(r=>r.category==='talents'), map=new Map(nodes.map(r=>[r.id,r]));
  const effects=new Map(nodes.map(r=>[r.id,[r.englishEffects||'',...(!r.id.endsWith('_center')&&r.description?[r.description]:[]),...Object.entries(r.data.passive_effects||{}).map(([k,v])=>statText(k,v).join(': ')),...(r.data.grants_skill_id?[t('Grants')+' '+(byId.get(r.data.grants_skill_id)?.name||r.data.grants_skill_id),byId.get(r.data.grants_skill_id)?.description||'']:[])].filter(Boolean).join(' / ')]));
  let origin='warrior_center', selected=origin, allocated=new Set([origin]), history=[], zoom=.8, pan={x:0,y:0}, drag=null, searchCursor=-1;
  let pendingShareHash='',opening=false,imageFrame=0,viewWidth=0,viewHeight=0,dpr=1,atlas=null,atlasPromise=null,artwork=null,detailPromise=null,pendingView=null;
  const ART='engine/idle-game-engine/assets/talent_tree/summons/', WEB_ART='assets/';
  const pointers=new Map();let pinch=null,popupOpen=false,pressed=null;
  const COORDINATE_SHA='c6787479926c331e750ef088196dee3f0f338eaeaabc7640cd604fdd6b158d11';
  const atlasVersion='?v='+COORDINATE_SHA;
  const ownedFetches=new Set(),events=new AbortController(),ignoredPointers=new Set();
  let active=false,disposed=false,activation=0,coordinatesPromise=null,previewPromise=null,viewIntent={kind:'fit',pending:true};
  function current(ticket){return !disposed&&active&&ticket===activation&&!el('planner').hidden&&!el('detail').open;}
  function statusFor(ticket,text,loading=false){if(!current(ticket))return;const status=el('atlas-status');status.textContent=t(text);status.dataset.loading=String(loading);}
  async function ownedBytes(src){
    if(disposed)throw new DOMException('Planner disposed','AbortError');
    const controller=new AbortController();ownedFetches.add(controller);
    try{const response=await fetch(src,{signal:controller.signal});if(!response.ok)throw Error('Atlas resource unavailable');return await response.arrayBuffer();}
    finally{ownedFetches.delete(controller);}
  }
  async function loadBitmap(src){
    const bytes=await ownedBytes(src);if(disposed)throw new DOMException('Planner disposed','AbortError');
    const url=URL.createObjectURL(new Blob([bytes],{type:'image/webp'})),image=new Image();image.decoding='async';
    try{image.src=url;await image.decode();if(disposed)throw new DOMException('Planner disposed','AbortError');return image;}
    finally{URL.revokeObjectURL(url);}
  }
  function validateCoordinates(data){
    const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
    const finite=value=>typeof value==='number'&&Number.isFinite(value),inside=value=>finite(value)&&value>=0&&value<=2048;
    if(!object(data)||!object(data.meta)||!object(data.nodes)||!Array.isArray(data.edges)||!Array.isArray(data.clusters))throw Error('Invalid atlas structure');
    const meta=data.meta,ids=Object.keys(data.nodes);
    if(meta.base_scale!==2048||meta.node_count!==nodes.length||ids.length!==nodes.length||nodes.some(n=>!Object.hasOwn(data.nodes,n.id)))throw Error('Atlas node snapshot mismatch');
    if(!Number.isInteger(meta.edge_count)||meta.edge_count!==data.edges.length||!Number.isInteger(meta.bend_count)||!finite(meta.zoom)||meta.zoom<=0||!Array.isArray(meta.pan)||meta.pan.length!==2||!meta.pan.every(finite))throw Error('Invalid atlas metadata');
    for(const id of ids){const n=data.nodes[id];if(!object(n)||!inside(n.x)||!inside(n.y)||!finite(n.r)||n.r<=0||n.r>2048||!['minor','notable','keystone'].includes(n.kind))throw Error('Invalid atlas node geometry');}
    const pairs=new Set();let bends=0;
    for(const edge of data.edges){
      if(!Array.isArray(edge)||edge.length!==3||typeof edge[0]!=='string'||typeof edge[1]!=='string'||!map.has(edge[0])||!map.has(edge[1])||edge[0]===edge[1])throw Error('Invalid atlas edge');
      const pair=[edge[0],edge[1]].sort().join('\u0000');if(pairs.has(pair))throw Error('Duplicate atlas edge');pairs.add(pair);
      if(edge[2]!==null){if(!Array.isArray(edge[2])||edge[2].length!==2||!edge[2].every(inside))throw Error('Invalid atlas bend');bends++;}
    }
    if(bends!==meta.bend_count)throw Error('Atlas bend count mismatch');
  }
  function loadCoordinates(){
    if(atlas)return Promise.resolve(atlas);
    if(!coordinatesPromise)coordinatesPromise=ownedBytes(ART+'talent_tree_coords.json'+atlasVersion).then(async bytes=>{
      const source=new TextDecoder('utf-8',{fatal:true}).decode(bytes).replaceAll('\r\n','\n');
      const data=JSON.parse(source);validateCoordinates(data);
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source)),hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
      if(hash!==COORDINATE_SHA)throw Error('Stale atlas coordinates');
      if(disposed)throw new DOMException('Planner disposed','AbortError');atlas=data;return data;
    }).finally(()=>{coordinatesPromise=null;});
    return coordinatesPromise;
  }
  function loadDetail(){
    if(artwork?.naturalWidth===4096)return Promise.resolve(true);
    if(!detailPromise)detailPromise=loadBitmap(WEB_ART+'talent-atlas-detail.webp'+atlasVersion).then(image=>{artwork=image;return true;}).catch(()=>false).finally(()=>{detailPromise=null;});
    return detailPromise;
  }
  function loadPreview(){
    if(artwork)return Promise.resolve();
    if(!previewPromise)previewPromise=loadBitmap(WEB_ART+'talent-atlas-preview.webp'+atlasVersion).then(image=>{if(!artwork||artwork.naturalWidth<image.naturalWidth)artwork=image;}).catch(async error=>{if(error.name==='AbortError')throw error;if(!await loadDetail())throw Error('Atlas images unavailable');}).finally(()=>{previewPromise=null;});
    return previewPromise;
  }
  function loadImages(){
    if(disposed)return Promise.resolve(false);
    const ticket=activation;statusFor(ticket,'Loading the game’s Talent Atlas…',true);
    if(!atlasPromise)atlasPromise=Promise.all([loadCoordinates(),loadPreview()]).then(()=>true).catch(()=>false).finally(()=>{atlasPromise=null;});
    return atlasPromise.then(ok=>{
      if(!current(ticket))return ok;
      if(!ok){statusFor(ticket,'Atlas artwork unavailable. Search and choose talents below to keep planning. Reload to retry.',true);return false;}
      const view=pendingView;
      if(view?.ticket===ticket){pendingView=null;if(view.kind==='fit')fit();else focus(view.id);}
      statusFor(ticket,artwork.naturalWidth<4096?'Preview ready. Loading sharper artwork…':'');draw();
      loadDetail().then(sharp=>{if(!current(ticket))return;statusFor(ticket,sharp?'':'Atlas preview shown. Detail artwork is unavailable; reload to retry.');draw();});
      return true;
    });
  }
  function cancelGesture(){
    const held=[...pointers.keys()];held.forEach(id=>ignoredPointers.add(id));pointers.clear();drag=null;pinch=null;pressed=null;draw();
    for(const id of held)if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
  }
  function deactivate(cancelFetches=false){
    active=false;activation++;pendingView=null;closePopup();
    if(imageFrame){cancelAnimationFrame(imageFrame);imageFrame=0;}
    cancelGesture();
    if(cancelFetches===true)for(const controller of ownedFetches)controller.abort();
  }
  function activate(){
    if(disposed)return false;
    if(!active){active=true;activation++;resize();if(!atlas||viewIntent.pending)pendingView={...viewIntent,ticket:activation};}
    loadImages();draw();return true;
  }
  function dispose(){deactivate(true);disposed=true;events.abort();ignoredPointers.clear();atlas=null;artwork=null;}
  function chained(id,set){
    const d=map.get(id)?.data;if(!d)return false;
    if(d.entry_origin&&set.has(d.entry_origin))return true;
    const adj=d.adjacency||[];
    if(!adj.length)return !!d.requires?.length&&d.requires.every(x=>set.has(x));
    return d.cross_path?adj.every(x=>set.has(x)):adj.some(x=>set.has(x));
  }
  function reachable(ids){
    const reached=new Set([origin]);let changed=true;
    while(changed){changed=false;for(const id of ids)if(!reached.has(id)&&chained(id,reached)){reached.add(id);changed=true;}}
    return reached;
  }
  function load(ids){allocated=reachable((ids||[]).filter(id=>map.has(id)));}
  function save(){try{localStorage.setItem('nnb-compendium-plan-'+origin,JSON.stringify([...allocated]));}catch{el('plan-message').textContent=t('Browser storage is unavailable. Use Copy build link to keep this plan.');}}
  function restore(){try{const ids=JSON.parse(localStorage.getItem('nnb-compendium-plan-'+origin)||'[]');if(!Array.isArray(ids)||ids.length>nodes.length||ids.some(id=>typeof id!=='string'))throw Error();load(ids);}catch{allocated=new Set([origin]);}}
  function spent(){return [...allocated].reduce((sum,id)=>sum+(id===origin?0:Number(map.get(id).data.cost??1)),0);}
  function remember(){history.push([...allocated]);if(history.length>50)history.shift();}
  function toggle(id){
    if(!map.has(id)||id===origin)return false;
    if(allocated.has(id)){
      const remaining=[...allocated].filter(x=>x!==id);
      if(reachable(remaining).size!==remaining.length){el('plan-message').textContent=t('Remove the end of this path first. Other choices depend on this talent.');return false;}
      remember();allocated.delete(id);
    }else{
      if(!chained(id,allocated)){el('plan-message').textContent=t('Connect this talent to your class origin first.');return false;}
      remember();allocated.add(id);
    }
    save();update();return true;
  }
  // Native bake coordinates are in a 2048-pixel base; artwork is 4096 square.
  // One CSS-pixel transform is shared by the bitmap, rings, curves and hit test.
  function point(p){return {x:viewWidth/2+pan.x+p.x*2*zoom,y:viewHeight/2+pan.y+p.y*2*zoom};}
  function xy(r){const p=atlas?.nodes[r.id];return p?point(p):null;}
  function radius(id){return (atlas?.nodes[id]?.r||0)*2*zoom;}
  function hitRadius(id){return Math.max(viewWidth<600?22:12,radius(id)+2);}
  function hitNode(e){
    if(!atlas||!artwork?.naturalWidth)return null;
    const rect=canvas.getBoundingClientRect(),p={x:e.clientX-rect.left,y:e.clientY-rect.top};
    const nearest=nodes.map(r=>({r,d:Math.hypot(xy(r).x-p.x,xy(r).y-p.y)})).sort((a,b)=>a.d-b.d)[0];
    return nearest&&nearest.d<=hitRadius(nearest.r.id)?nearest.r.id:null;
  }
  function draw(){const ticket=activation;if(current(ticket)&&!imageFrame)imageFrame=requestAnimationFrame(()=>{imageFrame=0;if(current(ticket))paint();});}
  function bezier(a,c,b,t){const u=1-t;return {x:u*u*a.x+2*u*t*c.x+t*t*b.x,y:u*u*a.y+2*u*t*c.y+t*t*b.y};}
  function trimCurve(a,c,b,ra,rb){
    // Exact subcurve: moving endpoints toward the control point changes the bend.
    let lo=0,hi=1;for(let i=0;i<14;i++){const t=(lo+hi)/2,p=bezier(a,c,b,t);if(Math.hypot(p.x-a.x,p.y-a.y)<ra)lo=t;else hi=t;}const t0=(lo+hi)/2;
    lo=0;hi=1;for(let i=0;i<14;i++){const t=(lo+hi)/2,p=bezier(a,c,b,t);if(Math.hypot(p.x-b.x,p.y-b.y)>rb)lo=t;else hi=t;}const t1=(lo+hi)/2;
    if(t0>=t1)return null;
    const start=bezier(a,c,b,t0),end=bezier(a,c,b,t1),u=1-t0;
    return [start,{x:start.x+(t1-t0)*(u*(c.x-a.x)+t0*(b.x-c.x)),y:start.y+(t1-t0)*(u*(c.y-a.y)+t0*(b.y-c.y))},end];
  }
  function paint(){
    if(!current(activation)||!viewWidth)return;
    placePopup();
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,viewWidth,viewHeight);
    if(!atlas||!artwork?.complete||!artwork.naturalWidth)return;
    ctx.drawImage(artwork,viewWidth/2+pan.x,viewHeight/2+pan.y,4096*zoom,4096*zoom);
    ctx.lineWidth=2;ctx.strokeStyle='#efd48d';
    for(const [aId,bId,bend] of atlas.edges){
      if(!allocated.has(aId)||!allocated.has(bId))continue;
      const a=xy(map.get(aId)),b=xy(map.get(bId)),ra=radius(aId)+2,rb=radius(bId)+2;
      ctx.beginPath();
      if(bend){const c=point({x:bend[0],y:bend[1]}),curve=trimCurve(a,c,b,ra,rb);if(!curve)continue;ctx.moveTo(curve[0].x,curve[0].y);ctx.quadraticCurveTo(curve[1].x,curve[1].y,curve[2].x,curve[2].y);}
      else{const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(len<=ra+rb)continue;ctx.moveTo(a.x+dx*ra/len,a.y+dy*ra/len);ctx.lineTo(b.x-dx*rb/len,b.y-dy*rb/len);}
      ctx.stroke();
    }
    const filter=el('plan-search').value.trim().toLowerCase();
    for(const n of nodes){
      const active=allocated.has(n.id),available=chained(n.id,allocated),match=filter&&effects.get(n.id).toLowerCase().includes(filter);
      if(n.id!==selected&&n.id!==pressed&&!active&&!available&&!match)continue;
      const p=xy(n),r=radius(n.id);
      if(p.x+r<0||p.y+r<0||p.x-r>viewWidth||p.y-r>viewHeight)continue;
      ctx.lineWidth=n.id===selected?2.5:active?2:1;
      ctx.strokeStyle=n.id===selected?'#fff4ce':active?'#e3b761':match?'#e9d19c':'#c8cfad';
      ctx.beginPath();ctx.arc(p.x,p.y,r+2,0,Math.PI*2);ctx.stroke();
      if(n.id===selected){ctx.strokeStyle='#e5bb6855';ctx.lineWidth=1;ctx.beginPath();ctx.arc(p.x,p.y,r+7,0,Math.PI*2);ctx.stroke();}
      if(n.id===pressed){ctx.strokeStyle="#fff1bb";ctx.lineWidth=4;ctx.beginPath();ctx.arc(p.x,p.y,r+5,0,Math.PI*2);ctx.stroke();}
      if(active&&n.id!==origin){ctx.fillStyle='#edcf87';ctx.beginPath();ctx.arc(p.x+r*.75,p.y-r*.75,3,0,Math.PI*2);ctx.fill();}
    }
  }
  function resize(){if(!current(activation))return;const box=canvas.parentElement.getBoundingClientRect();viewWidth=Math.round(box.width);viewHeight=Math.round(box.height);dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(viewWidth*dpr);canvas.height=Math.round(viewHeight*dpr);el('atlas-hint').textContent=t(viewWidth<600||matchMedia('(pointer: coarse)').matches?'Drag to pan · Pinch or + / − to zoom · Tap to allocate / remove':'Drag to explore · Scroll to zoom · Click to allocate / remove');draw();}
  function fit(){
    if(!current(activation))return;viewIntent={kind:'fit'};resize();if(!atlas){viewIntent.pending=true;pendingView={...viewIntent,ticket:activation};loadImages();return;}pendingView=null;
    const ps=Object.values(atlas.nodes),minX=Math.min(...ps.map(p=>p.x-p.r)),maxX=Math.max(...ps.map(p=>p.x+p.r)),minY=Math.min(...ps.map(p=>p.y-p.r)),maxY=Math.max(...ps.map(p=>p.y+p.r));
    zoom=Math.min((viewWidth-30)/((maxX-minX)*2),(viewHeight-30)/((maxY-minY)*2));pan={x:-(maxX+minX)*zoom,y:-(maxY+minY)*zoom};draw();
  }
  function focus(id){
    if(!current(activation))return;viewIntent={kind:'focus',id};if(!atlas){viewIntent.pending=true;pendingView={...viewIntent,ticket:activation};loadImages();return;}pendingView=null;
    const p=atlas.nodes[id];if(!p)return;zoom=viewWidth<600?(id===origin?1.1:Math.max(zoom,1.5)):Math.max(zoom,.8);pan={x:-p.x*2*zoom,y:-p.y*2*zoom};draw();
  }

  function removable(id){return id!==origin&&reachable([...allocated].filter(x=>x!==id)).size===allocated.size-1;}
  function selectionReason(id){
    if(id===origin)return t('Your class origin is free and fixed.');
    if(allocated.has(id))return t(removable(id)?'Allocated. Tap again to remove.':'Other choices depend on this talent. Remove the end of this path first.');
    return t(chained(id,allocated)?'Available. Tap to allocate.':'Connect this talent to your class origin first.');
  }
  function closePopup(){
    const popup=el('plan-selection'),ownsFocus=popup.contains(document.activeElement);
    popupOpen=false;popup.hidden=true;if(ownsFocus&&current(activation))canvas.focus({preventScroll:true});
  }
  function placePopup(){
    const popup=el('plan-selection'),p=xy(map.get(selected)),box=canvas.getBoundingClientRect();
    const top=Math.max(8,8-box.top),bottom=Math.min(viewHeight,innerHeight-box.top)-8;
    if(!popupOpen||!p||p.x<0||p.x>viewWidth||p.y<top||p.y>bottom||bottom-top<90){popup.hidden=true;return;}
    popup.hidden=false;popup.style.maxHeight=Math.min(270,bottom-top)+'px';
    const w=popup.offsetWidth,gap=Math.max(radius(selected),hitRadius(selected))+12;
    if(Math.max(p.x-gap-8,viewWidth-p.x-gap-8)<w){
      const room=Math.max(p.y-gap-top,bottom-p.y-gap);
      if(room<90){popup.hidden=true;return;}
      popup.style.maxHeight=Math.min(270,bottom-top,room)+'px';
    }
    const h=popup.offsetHeight;
    const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
    const nearby=nodes.filter(n=>n.id!==selected&&!allocated.has(n.id)&&chained(n.id,allocated)).map(n=>({p:xy(n),r:hitRadius(n.id)}));
    const candidates=[.25,.5,.75].flatMap(f=>[[p.x+gap,p.y-h*f],[p.x-gap-w,p.y-h*f],[p.x-w*f,p.y-gap-h],[p.x-w*f,p.y+gap]]);
    const ranked=candidates.map(([x,y])=>{
      const left=clamp(x,8,viewWidth-w-8),t=clamp(y,top,bottom-h);
      const overlap=(pt,r)=>pt&&pt.x+r>left&&pt.x-r<left+w&&pt.y+r>t&&pt.y-r<t+h;
      const score=(overlap(p,hitRadius(selected))?100:0)+nearby.filter(n=>overlap(n.p,n.r)).length;
      return {left,top:t,score,distance:Math.hypot(left+w/2-p.x,t+h/2-p.y)};
    }).sort((a,b)=>a.score-b.score||a.distance-b.distance);
    popup.style.left=ranked[0].left+'px';popup.style.top=ranked[0].top+'px';
  }
  function choose(id,{act=false}={}){
    if(!map.has(id))return;selected=id;popupOpen=true;if(act)toggle(id);update();
  }
  function update(){
    const r=map.get(selected)||map.get(origin),d=r.data,reason=selectionReason(r.id);
    const scalarStats=Object.entries(d.passive_effects||{}).map(([k,v])=>html`<p>${esc(statText(k,v).join(': '))}</p>`).join('');
    el('plan-count').textContent=t('{count} talents / {points} points',{count:displayNumber(allocated.size-1),points:displayNumber(spent())});
    el('plan-selection').innerHTML=html`<button id="plan-popup-close" aria-label="Close talent popup">&times;</button><div class="node-popup-heading">${r.image?html`<img src="${rawEsc(r.image)}" alt="" width="40" height="40">`:''}<div><p class="node-popup-meta">${esc(title(d.kind))} / ${esc(t('{count} points',{count:displayNumber(d.cost??1)}))}</p><h2 id="plan-node-title"><a class="node-popup-details" href="#entry/${r.id}" aria-label="${esc(t('{name}: full details',{name:r.name}))}">${esc(r.name)}</a></h2></div></div><div class="plan-stats">${scalarStats}${d.talent_effects?.length||!scalarStats?html`<p>${esc(r.description)}</p>`:''}</div>${d.grants_skill_id?html`<p>Grants <a href="#entry/${d.grants_skill_id}">${esc(byId.get(d.grants_skill_id)?.name||d.grants_skill_id)}</a></p>`:''}<p class="node-popup-reason">${esc(reason)}</p>`;
    el('plan-popup-close').onclick=closePopup;
    el('plan-message').textContent=reason;
    const totals={};for(const id of allocated)for(const [k,v] of Object.entries(map.get(id).data.passive_effects||{}))if(typeof v==='number')totals[k]=(totals[k]||0)+v;
    const behaviors=[...allocated].map(id=>map.get(id)).filter(r=>r.data.talent_effects?.length);
    el('plan-summary').innerHTML=html`${Object.entries(totals).map(([k,v])=>{const [label,value]=statText(k,v);return html`<div class="summary-row"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`;}).join('')||'<p class="summary-empty">Choose a talent to begin.</p>'}${behaviors.map(r=>html`<div class="summary-behavior"><p><strong>${esc(r.name)}</strong></p><p>${esc(r.description)}</p></div>`).join('')}<p class="summary-note">Unlimited planning. Spent costs, not earned points. Additive inputs; equipment and resonance excluded.</p>`;
    el('plan-undo').disabled=!history.length;options();placePopup();draw();
  }
  function effectMatches(){const q=el('plan-search').value.trim().toLowerCase();return q?nodes.filter(r=>effects.get(r.id).toLowerCase().includes(q)).sort((a,b)=>Number(!chained(a.id,allocated))-Number(!chained(b.id,allocated))):[];}
  function options(){
    const matches=effectMatches();
    el('plan-search-status').textContent=el('plan-search').value.trim()?(matches.length?t('{count} matching talents. Press Enter to inspect the next match.',{count:displayNumber(matches.length)}):t('No matching effects.')) : '';
    draw();
  }
  function gesture(){const [a,b]=[...pointers.values()],rect=canvas.getBoundingClientRect();return {distance:Math.hypot(b.x-a.x,b.y-a.y),x:(a.x+b.x)/2-rect.left-viewWidth/2,y:(a.y+b.y)/2-rect.top-viewHeight/2};}
  canvas.addEventListener('pointerdown',e=>{
    if(!current(activation))return;
    if(ignoredPointers.size){if(!e.isPrimary){ignoredPointers.add(e.pointerId);return;}ignoredPointers.clear();}
    closePopup();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);
    if(pointers.size>2){cancelGesture();return;}
    if(pointers.size===1){drag={id:e.pointerId,x:e.clientX,y:e.clientY,px:pan.x,py:pan.y,moved:false};pressed=hitNode(e);draw();}
    else if(pointers.size===2){const g=gesture();pinch={...g,zoom,pan:{...pan}};pressed=null;if(drag)drag.moved=true;draw();}
  },{signal:events.signal});
  canvas.addEventListener('pointermove',e=>{
    if(!current(activation)||!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pinch&&pointers.size===2){const g=gesture(),next=Math.max(.035,Math.min(2.5,pinch.zoom*g.distance/Math.max(1,pinch.distance))),f=next/pinch.zoom;pan={x:g.x-(pinch.x-pinch.pan.x)*f,y:g.y-(pinch.y-pinch.pan.y)*f};zoom=next;draw();return;}
    if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved||=Math.hypot(dx,dy)>5;if(drag.moved)pressed=null;pan={x:drag.px+dx,y:drag.py+dy};draw();
  },{signal:events.signal});
  canvas.addEventListener('pointerup',e=>{
    if(!current(activation)||!pointers.has(e.pointerId)){ignoredPointers.delete(e.pointerId);return;}
    if(drag?.id===e.pointerId&&!drag.moved&&!pinch){const id=hitNode(e);if(id)choose(id,{act:true});}
    pressed=null;draw();
    pointers.delete(e.pointerId);pinch=null;
    if(pointers.size===1){const [id,p]=[...pointers.entries()][0];drag={id,x:p.x,y:p.y,px:pan.x,py:pan.y,moved:true};}else drag=null;
  },{signal:events.signal});
  canvas.addEventListener('pointercancel',e=>{if(pointers.has(e.pointerId))cancelGesture();ignoredPointers.delete(e.pointerId);},{signal:events.signal});
  canvas.addEventListener('lostpointercapture',e=>{if(pointers.has(e.pointerId)){deactivate();if(!el('planner').hidden&&!el('detail').open)activate();}},{signal:events.signal});
  for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>ignoredPointers.delete(e.pointerId),{capture:true,signal:events.signal});
  canvas.addEventListener('wheel',e=>{if(!current(activation))return;e.preventDefault();closePopup();const factor=e.deltaY<0?1.15:1/1.15;const next=Math.max(.035,Math.min(2.5,zoom*factor)),f=next/zoom;const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left-viewWidth/2,y=e.clientY-rect.top-viewHeight/2;pan={x:x-(x-pan.x)*f,y:y-(y-pan.y)*f};zoom=next;draw();},{passive:false,signal:events.signal});
  el('plan-class').onchange=()=>{save();origin=el('plan-class').value;selected=origin;history=[];restore();focus(origin);update();options();};
  el('plan-search').oninput=()=>{searchCursor=-1;options();};
  el('plan-search').onkeydown=e=>{if(e.key!=='Enter'||e.isComposing||e.repeat)return;e.preventDefault();const matches=effectMatches();if(!matches.length)return;searchCursor=(searchCursor+1)%matches.length;choose(matches[searchCursor].id);focus(selected);canvas.focus();};
  canvas.addEventListener('keydown',e=>{if(current(activation)&&(e.key==='Enter'||e.key===' ')){e.preventDefault();if(!e.repeat)choose(selected,{act:true});}},{signal:events.signal});
  document.addEventListener('pointerdown',e=>{if(!el('atlas-stage').contains(e.target)&&!e.target.closest('.planner-picker'))closePopup();},{signal:events.signal});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closePopup();},{signal:events.signal});
  window.addEventListener('scroll',()=>{if(popupOpen)draw();},{passive:true,signal:events.signal});
  el('plan-fit').onclick=fit;el('plan-focus').onclick=()=>{choose(origin);focus(origin);};
  el('plan-zoom-in').onclick=()=>{const f=Math.min(1.35,2.5/zoom);zoom*=f;pan.x*=f;pan.y*=f;draw();};
  el('plan-zoom-out').onclick=()=>{const f=Math.max(1/1.35,.035/zoom);zoom*=f;pan.x*=f;pan.y*=f;draw();};
  el('plan-reset').onclick=()=>{remember();allocated=new Set([origin]);save();update();};
  el('plan-undo').onclick=()=>{if(history.length){load(history.pop());save();update();}};
  function buildHash(){return 'planner?'+new URLSearchParams({v:'1',class:origin,nodes:[...allocated].filter(x=>x!==origin).sort().join(',')});}
  el('plan-share').onclick=async()=>{const url=new URL(location.href);url.searchParams.set('lang',window.NNBI18n.locale);url.hash=buildHash();try{await navigator.clipboard.writeText(url.href);el('plan-import-message').textContent=t('Build link copied.');}catch{if(location.hash!==url.hash){pendingShareHash=url.hash.slice(1);location.hash=url.hash;}el('plan-import-message').textContent=t('Your build is in the address bar. Copy the URL to keep it.');}};
  window.addEventListener('resize',resize,{signal:events.signal});
  window.addEventListener('blur',deactivate,{signal:events.signal});
  window.addEventListener('focus',()=>{if(!el('planner').hidden&&!el('detail').open)activate();},{signal:events.signal});
  window.addEventListener('pagehide',e=>e.persisted?deactivate():dispose(),{signal:events.signal});
  window.addEventListener('pageshow',e=>{if(e.persisted){ignoredPointers.clear();if(!el('planner').hidden&&!el('detail').open)activate();}},{signal:events.signal});
  restore();
  return {open(hash){
    if(!activate())return;
    if(hash===pendingShareHash){pendingShareHash='';el('plan-import-message').textContent=t('Your build is in the address bar. Copy the URL to keep it.');return;}
    opening=true;const params=new URLSearchParams(hash.split('?')[1]||''),classes=['warrior_center','mage_center','rogue_center','cleric_center'];
    const ids=params.has('nodes')?(params.get('nodes')?params.get('nodes').split(','):[]):null;
    let error='';
    if(hash.length>65536)error='This build link is too large.';
    else if(params.has('v')&&params.get('v')!=='1')error='This build link uses an unsupported version.';
    else if(params.has('class')&&!classes.includes(params.get('class')))error='This build link has an unknown class origin.';
    else if(ids&&ids.length>nodes.length)error='This build link contains too many talents.';
    else if([...params.keys()].some(key=>params.getAll(key).length>1))error='This build link contains duplicate fields.';
    if(error){el('plan-import-message').textContent=t(error)+t(' Your saved plan was kept.');el('plan-class').value=origin;selected=map.has(selected)?selected:origin;resize();focus(selected);opening=false;update();return;}
    el('plan-import-message').textContent=t('');
    if(ids||(params.has('class')&&params.get('class')!==origin))history=[];
    if(params.has('class'))origin=params.get('class');
    else if(params.has('node')&&!activeNodeAllocated(params.get('node'))){const target=map.get(params.get('node')),inferred=classes.includes(target?.id)?target.id:target?.data.entry_origin;if(classes.includes(inferred)&&inferred!==origin){origin=inferred;history=[];}}
    el('plan-class').value=origin;
    if(ids){load(ids);save();const dropped=[...new Set(ids)].filter(id=>!allocated.has(id));if(dropped.length)el('plan-import-message').textContent=t('Ignored {count} unknown or disconnected talents. Only connected choices were imported.',{count:displayNumber(dropped.length)});}else restore();
    resize();selected=map.has(params.get('node'))?params.get('node'):viewWidth<600?[...allocated].filter(id=>id!==origin).at(-1)||origin:origin;popupOpen=params.has('node');options();fit();if(viewWidth<600||params.has('node')||allocated.size===1)focus(selected);opening=false;update();
  },activate,deactivate,dispose,chained,reachable,toggle,choose,buildHash,ready:loadImages,nodeGeometry:id=>map.has(id)?{center:xy(map.get(id)),radius:radius(id),hitRadius:hitRadius(id)}:null,projectNode:id=>map.has(id)?xy(map.get(id)):null,getState:()=>({origin,selected,allocated:[...allocated],spent:spent(),view:{zoom,pan:{...pan},width:viewWidth,height:viewHeight,dpr,bakeScale:2},artworkReady:!!artwork?.naturalWidth,artworkResolution:artwork?.naturalWidth||0})};
  function activeNodeAllocated(id){return allocated.has(id);}
}
