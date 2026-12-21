// The Descent: one fixed WebGL layer behind the archive. It paints the game's own
// dungeon art at its native pixel scale, then adds embers, dust, dithered fog and a
// burning pixel dissolve between paintings. app.js owns which paintings are shown.
import * as THREE from '../vendor/three.module.min.js';

const host = document.getElementById('scene');
const canvas = host?.querySelector('canvas');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const coarse = matchMedia('(pointer: coarse)');

const BG = new THREE.Color('#070b09');
const DWELL = 9000, FADE = 1700, LIBRARY_FPS = 30;

const quadVertex = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const quadFragment = `
precision highp float;
uniform sampler2D tA,tB,sA,sB;
uniform vec2 sizeA,sizeB,res,mouse;
uniform float time,mixv,panA,panB,viewA,viewB,dim,band,bandTop,bandH,px,warmth,shift;
varying vec2 vUv;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+17.1;a*=.5;}return v;}
float bayer2(vec2 a){a=floor(a);return fract(dot(a,vec2(.5,a.y*.75)));}
float bayer(vec2 a){return bayer2(.5*a)*.25+bayer2(a);}
vec2 cover(vec2 uv,vec2 tex,float pan,float view){
  float ra=res.x/res.y,rt=tex.x/tex.y;
  vec2 s=view>0.?vec2(view*ra/rt,view):(ra>rt?vec2(1.,rt/ra):vec2(ra/rt,1.))*.93;
  vec2 depth=vec2(.55+.45*(1.-uv.y));
  uv.x-=shift*max(0.,.5-.5/s.x);
  return (1.-s)*vec2(.5,pan)+uv*s+mouse*.007*depth;
}
float inside(vec2 t){return smoothstep(0.,.28,t.x)*(1.-smoothstep(.97,1.,t.x));}
vec3 paint(sampler2D crisp,sampler2D soft,vec2 uv,float seed){
  vec3 c=texture2D(crisp,uv).rgb;
  vec3 glow=texture2D(soft,uv,4.5).rgb;
  float lum=dot(c,vec3(.299,.587,.114));
  float warm=smoothstep(.42,.85,lum)*smoothstep(.04,.24,c.r-c.b);
  float n=noise(vec2(time*4.3+seed,0.)+floor(uv*28.)*3.7);
  c*=1.+warm*(n-.45)*.55*warmth;
  vec3 halo=max(glow-.38,0.)*vec3(1.,.62,.3);
  c+=halo*(.55+.5*n)*warmth;
  return c;
}
void main(){
  vec2 uv=vUv;
  vec2 ua=cover(uv,sizeA,panA,viewA);
  vec3 a=paint(tA,sA,ua,0.)*inside(ua);
  vec3 col=a;
  if(mixv>0.){
    vec2 ub=cover(uv,sizeB,panB,viewB);
    vec3 b=paint(tB,sB,ub,9.)*inside(ub);
    vec2 cell=floor(gl_FragCoord.xy*px/8.);
    float thr=hash(cell)*.2+(1.-uv.y)*.8,front=mixv*1.1-.05;
    float m=step(thr,front);
    float edge=smoothstep(.06,0.,abs(thr-front));
    col=mix(a,b,m)+edge*vec3(1.,.5,.16)*1.3*(1.-step(1.,mixv));
  }
  float lum=dot(col,vec3(.3,.59,.11));
  col=mix(col,lum*vec3(.93,.97,.86),.22);
  col=(col-.5)*1.05+.5;
  vec2 fp=gl_FragCoord.xy/res.y;
  float f=fbm(fp*vec2(2.6,4.2)+vec2(time*.035,-time*.012));
  f*=.35+.65*smoothstep(.85,.05,uv.y);
  f=floor(f*6.+bayer(gl_FragCoord.xy)-.25)/6.;
  col=mix(col,vec3(.11,.16,.15),clamp(f,0.,1.)*.3);
  float shafts=0.;
  for(int i=0;i<3;i++){
    float fi=float(i),x=uv.x+(1.-uv.y)*.32-(.22+fi*.27);
    shafts+=smoothstep(.07+fi*.02,0.,abs(x))*(.55+.45*sin(time*.21+fi*2.1));
  }
  col+=vec3(.86,.78,.55)*shafts*.05*uv.y;
  vec2 q=uv-.5;q.x*=res.x/res.y*.75;
  col*=1.-dot(q,q)*.6;
  col*=dim;
  if(band>0.){
    float y=(1.-uv.y)*res.y*px;
    float keep=1.-smoothstep(bandTop+bandH*.35,bandTop+bandH,y);
    col=mix(col,mix(vec3(.027,.043,.035),col,keep),band);
  }
  gl_FragColor=vec4(col,1.);
}`;

const emberVertex = `
uniform float time,cssScale,spread;
attribute vec4 seed;attribute float kind;
varying float vFade,vSeed,vKind;
void main(){
  float speed=kind>.5?mix(.025,.06,seed.x):mix(.006,.016,seed.x);
  float y=fract(seed.y+time*speed);
  vec3 p=vec3((seed.z-.5)*spread+sin(time*(.4+seed.x)+seed.w*6.283)*.35,(y-.5)*9.,mix(-6.,2.5,seed.w));
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  float size=(kind>.5?mix(1.,2.6,seed.x):1.)*7./-mv.z/cssScale*2.;
  gl_PointSize=max(1.,floor(size));
  vFade=sin(y*3.1416);vSeed=seed.w;vKind=kind;
}`;
const emberFragment = `
uniform float time;
varying float vFade,vSeed,vKind;
void main(){
  float flick=.65+.35*sin(time*(6.+vSeed*9.)+vSeed*40.);
  vec3 ember=mix(vec3(1.,.76,.38),vec3(1.,.42,.12),vSeed);
  vec3 dust=vec3(.72,.78,.66);
  vec3 c=vKind>.5?ember*flick:dust*.32;
  gl_FragColor=vec4(c*vFade,1.);
}`;

function texture(url) {
  return new Promise((resolve, reject) => new THREE.TextureLoader().load(url, crisp => {
    crisp.magFilter = THREE.NearestFilter;
    crisp.minFilter = THREE.LinearFilter;
    crisp.generateMipmaps = false;
    crisp.colorSpace = THREE.NoColorSpace;
    const soft = crisp.clone();
    soft.magFilter = THREE.LinearFilter;
    soft.minFilter = THREE.LinearMipmapLinearFilter;
    soft.generateMipmaps = true;
    soft.needsUpdate = true;
    resolve({crisp, soft, size: new THREE.Vector2(crisp.image.width, crisp.image.height)});
  }, undefined, reject));
}

function start() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({canvas, antialias: false, alpha: false, powerPreference: 'high-performance'});
  } catch {
    return;
  }
  renderer.setPixelRatio(1);
  renderer.autoClear = false;
  renderer.setClearColor(BG);

  const uniforms = {
    tA: {value: null}, tB: {value: null}, sA: {value: null}, sB: {value: null},
    sizeA: {value: new THREE.Vector2(1, 1)}, sizeB: {value: new THREE.Vector2(1, 1)},
    res: {value: new THREE.Vector2(1, 1)}, mouse: {value: new THREE.Vector2()},
    time: {value: 0}, mixv: {value: 0}, panA: {value: .5}, panB: {value: .5}, viewA: {value: 0}, viewB: {value: 0}, dim: {value: 1},
    band: {value: 0}, bandTop: {value: 0}, bandH: {value: 420}, px: {value: 2}, warmth: {value: 1}, shift: {value: 0},
  };
  const backdrop = new THREE.Scene();
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  backdrop.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({uniforms, vertexShader: quadVertex, fragmentShader: quadFragment, depthTest: false, depthWrite: false})));

  const air = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, .1, 40);
  camera.position.set(0, 0, 8);
  const small = innerWidth < 700 || coarse.matches;
  const embers = small ? 70 : 170, motes = small ? 110 : 320;
  const seeds = new Float32Array((embers + motes) * 4), kinds = new Float32Array(embers + motes);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  kinds.fill(1, 0, embers);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((embers + motes) * 3), 3));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  geometry.setAttribute('kind', new THREE.BufferAttribute(kinds, 1));
  const airUniforms = {time: uniforms.time, cssScale: {value: 1}, spread: {value: 14}};
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: airUniforms, vertexShader: emberVertex, fragmentShader: emberFragment,
    blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true,
  }));
  points.frustumCulled = false;
  air.add(points);

  // Two GPU textures per painting: keep only the few in use or about to be, dispose the rest.
  const cache = new Map(), KEEP = 4;
  const load = url => {
    const hit = cache.get(url) || texture(url).catch(() => null);
    cache.delete(url);
    cache.set(url, hit);
    for (const [key, entry] of cache) {
      if (cache.size <= KEEP) break;
      if (key === shown?.url || key === next?.url || key === url) continue;
      cache.delete(key);
      entry.then(tex => { tex?.crisp.dispose(); tex?.soft.dispose(); });
    }
    return hit;
  };
  let state = {mode: 'off', paintings: []}, index = 0, shown = null, next = null;
  let fadeStart = 0, dwellStart = 0, raf = 0, lastFrame = 0, ready = false, token = 0;
  const pointer = new THREE.Vector2(), smooth = new THREE.Vector2();
  const target = {dim: 1, band: 0, warmth: 1, shift: 0};
  const ease = (instant) => {
    for (const key of Object.keys(target)) {
      const u = uniforms[key];
      u.value = instant ? target[key] : u.value + (target[key] - u.value) * .08;
    }
  };

  function size() {
    const px = Math.min(3, Math.max(1, Math.round(innerWidth / 760)));
    const w = Math.ceil(innerWidth / px), h = Math.ceil(innerHeight / px);
    renderer.setSize(w, h, false);
    uniforms.res.value.set(w, h);
    uniforms.px.value = px;
    airUniforms.cssScale.value = px;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    airUniforms.spread.value = 9 * camera.aspect + 2;
    target.shift = framed() ? 1 : 0;
    if (shown) bind('A', shown);
    if (next) bind('B', next);
  }
  // Wide home screens frame the whole painting on the right; elsewhere it covers the view.
  const framed = () => state.mode === 'home' && innerWidth / innerHeight > 1.2;
  function bind(slot, painting) {
    const key = slot === 'A' ? ['tA', 'sA', 'sizeA', 'panA', 'viewA'] : ['tB', 'sB', 'sizeB', 'panB', 'viewB'];
    uniforms[key[0]].value = painting.tex.crisp;
    uniforms[key[1]].value = painting.tex.soft;
    uniforms[key[2]].value.copy(painting.tex.size);
    uniforms[key[3]].value = painting.focus ?? .5;
    uniforms[key[4]].value = framed() ? painting.view || 0 : 0;
  }
  function announce() {
    dispatchEvent(new CustomEvent('nnb:scene-painting', {detail: {index, painting: state.paintings[index]}}));
  }
  async function show(i, instant) {
    const mine = ++token, painting = state.paintings[i];
    if (!painting) return;
    const tex = await load(painting.url);
    if (mine !== token) return;
    if (!tex) {
      // A painting that fails to load is skipped at the next frame instead of stalling the cycle.
      index = i;
      dwellStart = performance.now() - DWELL;
      wake();
      return;
    }
    const entry = {...painting, tex};
    index = i;
    if (!shown || instant || reduced.matches) {
      shown = entry; next = null; bind('A', shown); uniforms.mixv.value = 0;
    } else {
      if (next && uniforms.mixv.value > .5) { shown = next; bind('A', shown); }
      next = entry; bind('B', next); fadeStart = performance.now(); uniforms.mixv.value = 0;
    }
    const upcoming = state.mode === 'home' && state.paintings[(i + 1) % state.paintings.length];
    if (upcoming && state.paintings.length > 1) load(upcoming.url);
    dwellStart = performance.now() + (next ? FADE : 0);
    announce();
    if (!ready) {
      ready = true;
      document.body.classList.add('scene-live');
    }
    wake();
  }
  function pan(painting, t) {
    if (!painting || state.mode !== 'home' || reduced.matches) return painting?.focus ?? .5;
    const top = Math.min(1, (painting.focus ?? .5) + .2), bottom = Math.max(0, (painting.focus ?? .5) - .2);
    return top + (bottom - top) * Math.min(1, Math.max(0, t));
  }
  function frame(now) {
    raf = 0;
    if (state.mode === 'off' || document.hidden) return;
    const paused = !!document.querySelector('dialog[open]') && host.classList.contains('is-drawn');
    const library = state.mode === 'library';
    // Reading views and touch devices draw at 30 fps, 12 once the header painting has scrolled away;
    // the home scene on desktops runs at display rate.
    const away = library && (state.bandTop || 0) - scrollY * .55 + uniforms.bandH.value < 0;
    const fps = away ? 12 : library || small ? LIBRARY_FPS : 0;
    if (!paused && (!fps || reduced.matches || now - lastFrame >= 1000 / fps - 2)) {
      lastFrame = now;
      uniforms.time.value = reduced.matches ? 12 : now / 1000;
      ease(reduced.matches);
      smooth.lerp(pointer, reduced.matches ? 1 : .045);
      uniforms.mouse.value.copy(smooth);
      camera.position.x = smooth.x * .55;
      camera.position.y = -smooth.y * .35;
      camera.lookAt(0, 0, 0);
      if (next) {
        const t = Math.min(1, (now - fadeStart) / FADE);
        uniforms.mixv.value = t;
        uniforms.panB.value = pan(next, 0);
        if (t >= 1) {
          shown = next; next = null; bind('A', shown); uniforms.mixv.value = 0;
        }
      }
      if (shown) uniforms.panA.value = pan(shown, (now - dwellStart) / (DWELL + FADE));
      if (library) {
        const top = (state.bandTop || 0) - scrollY * .55;
        uniforms.bandTop.value = top;
      }
      renderer.clear();
      renderer.render(backdrop, flat);
      renderer.render(air, camera);
      host.classList.add('is-drawn');
      if (state.mode === 'home' && state.paintings.length > 1 && !next && !reduced.matches &&
          now - dwellStart > DWELL && document.activeElement?.id !== 'scene-caption') show((index + 1) % state.paintings.length);
    }
    if (!reduced.matches) raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (!raf && ready && state.mode !== 'off') raf = requestAnimationFrame(frame);
  }
  function apply(request) {
    const previous = state;
    state = {mode: 'off', paintings: [], ...request};
    host.dataset.mode = state.mode;
    Object.assign(target, {dim: state.mode === 'home' ? 1 : .46, band: state.mode === 'library' ? 1 : 0,
      warmth: state.mode === 'home' ? 1 : .6, shift: framed() ? 1 : 0});
    uniforms.bandH.value = state.bandHeight || 420;
    if (!shown) ease(true);
    if (state.mode === 'off') return;
    const same = previous.paintings[0]?.url === state.paintings[0]?.url && previous.mode === state.mode;
    if (!same) show(0, !shown);
    else wake();
  }

  size();
  addEventListener('resize', () => { size(); wake(); });
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    pointer.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1);
  }, {passive: true});
  addEventListener('scroll', wake, {passive: true});
  document.addEventListener('visibilitychange', wake);
  reduced.addEventListener('change', wake);
  document.addEventListener('close', wake, true);
  addEventListener('nnb:scene', e => apply(e.detail));
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; });
  canvas.addEventListener('webglcontextrestored', () => {
    const restore = state;
    cache.clear(); shown = next = null; state = {mode: 'off', paintings: []};
    apply(restore);
  });
  // A route snapshot cannot clone a WebGL canvas; draw now and hand over the frame before compositing clears it.
  function capture() {
    if (!ready || state.mode === 'off' || !host.classList.contains('is-drawn')) return '';
    renderer.clear();
    renderer.render(backdrop, flat);
    renderer.render(air, camera);
    try { return canvas.toDataURL('image/jpeg', .86); } catch { return ''; }
  }
  window.NNBScene = {apply, capture, get state() { return state; }, get index() { return index; }};
  if (window.NNBSceneState) apply(window.NNBSceneState);
}

if (host && canvas) start();
