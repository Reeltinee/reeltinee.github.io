// One light -> the whole picture -> the room it is in, and the cat. One shader draws the real screenshot's own texels as flat red, green and blue lights.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 700px)');
  if (still.matches) return;
  const $ = s => document.querySelector(s), root = document.documentElement;
  const canvas = $('canvas'), gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) return;
  const FS = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D T; uniform vec2 res, pitch, pin, cell, size; uniform float dpr, near, real, zoom; uniform bool vert; uniform vec4 rect; uniform float floorY;
out vec4 o;
float box(vec2 q, vec2 h, float r){q=abs(q)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
void main(){
  vec2 p=vec2(gl_FragCoord.x,res.y*dpr-gl_FragCoord.y)/dpr;
  vec2 r=(p-pin)/pitch+.5, id=floor(r), f=r-id, tx=cell+id, uv=(cell+r)/size;
  vec3 smoothc=texture(T,uv).rgb;
  float ins=step(0.,tx.x)*step(0.,tx.y)*step(tx.x,size.x-1.)*step(tx.y,size.y-1.);
  vec3 c=texelFetch(T,ivec2(clamp(tx,vec2(0),size-1.)),0).rgb;
  bool me=id==vec2(0);
  vec3 lit=me?mix(vec3(1),c,real):c*near*ins;
  // three lights in every pixel
  float ax=(vert?f.y:f.x)*3., k=min(floor(ax),2.), g=ax-k;
  vec2 sz=vert?vec2(pitch.x,pitch.y/3.):vec2(pitch.x/3.,pitch.y);
  vec2 q=((vert?vec2(f.x,g):vec2(g,f.y))-.5)*sz;
  float m=min(sz.x,sz.y), gap=m*.028; vec2 h=sz*.5-gap; float rad=min(h.x,h.y)*.42;
  float d=box(q,h,rad), aa=.6/dpr;
  float fill=1.-smoothstep(-aa,aa,d);
  vec3 prim=k<.5?vec3(1.,.322,.271):k<1.5?vec3(.18,.878,.435):vec3(.357,.549,1.), ink=vec3(.067,.071,.161);
  float I=k<.5?lit.r:k<1.5?lit.g:lit.b;
  float gain=mix(1.,1.9,1.-smoothstep(6.,60.,m));
  vec3 col=mix(ink,mix(ink,prim,min(1.,I*gain)),fill);
  // the stripes are gone while they are still wide: from here on it is a soft picture, then a sharp one
  col=mix(smoothc,col,smoothstep(36.,250.,pitch.x));
  // around the picture: the set, the wall, the floor. Flat, like the cat.
  vec2 hs=rect.zw*.5, rc=rect.xy+hs, w=p-rc; float bz=(vert?11.:18.)*zoom, cr=(vert?22.:10.)*zoom, px1=.7/dpr;
  float ds=box(w,hs,cr), db=box(w,hs+bz,cr+bz);
  if(!vert) db=min(db,min(box(w-vec2(-hs.x*.76,hs.y+bz+11.*zoom),vec2(42.,11.)*zoom,4.*zoom),box(w-vec2(hs.x*.76,hs.y+bz+11.*zoom),vec2(42.,11.)*zoom,4.*zoom)));
  float fl=vert?floorY:hs.y+bz+22.*zoom+rc.y;
  vec3 room=mix(vec3(1.,.875,.282),vec3(.965,.776,.184),smoothstep(-px1,px1,p.y-fl));
  col=mix(col,mix(ink,room,smoothstep(-px1,px1,db)),smoothstep(-px1,px1,ds));
  o=vec4(col,1);
}`;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(x); return x; };
  const P = gl.createProgram();
  gl.attachShader(P, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0,1);}'));
  gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P);
  const U = new Proxy({}, { get: (t, n) => t[n] ??= gl.getUniformLocation(P, n) });

  const img = $('.app'), pixel = $('.pixel'), scene = $('#scene'), stage = $('.stage'), cat = $('.cat'), face = $('.face'), ear1 = $('.ear1'), ear2 = $('.ear2'), head = $('header'), view = $('.view');
  let W, H, V, low, dpr, vert, R, A0, P0, cell, cur = 0, raf = 0, size, tex, over = false, live = false;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => (x = clamp((x - a) / (b - a))) * x * (3 - 2 * x), mix = (a, b, t) => a + (b - a) * t;

  function measure() {                     // only when the stage changes size, never for the address bar
    W = stage.clientWidth; H = stage.clientHeight; V = view.offsetHeight; cat.style.transform = ''; low = H - (cat.getBoundingClientRect().top - stage.getBoundingClientRect().top) + 20; dpr = Math.min(devicePixelRatio || 1, 2); vert = narrow.matches;
    canvas.width = W * dpr; canvas.height = H * dpr; gl.viewport(0, 0, canvas.width, canvas.height);
    const s = stage.getBoundingClientRect(), r = img.getBoundingClientRect(); R = [r.left - s.left, r.top - s.top, r.width, r.height];
    P0 = [W, pixel.offsetHeight]; A0 = [W / 2, pixel.offsetTop + pixel.offsetHeight / 2];
  }
  function load() {
    size = [img.naturalWidth, img.naturalHeight];
    // naturalWidth of a <picture> source is density-corrected; these are 1x files
    cell = size[0] < 700 ? [190, 206] : [1010, 262];
    gl.bindTexture(gl.TEXTURE_2D, tex ??= gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  const target = () => clamp(-scene.getBoundingClientRect().top / ((scene.offsetHeight - H) * .9));
  let shown = -1, settle = 0;               // Safari can drop the last frame drawn, so three more follow it
  function draw(all) {
    // three beats: back away (0 to .68), the cat comes up (.46 to .7), the cat turns round (.69 to .85); then it holds still
    const p = clamp(all / .68), rise = ss(.46, .7, all), turn = ss(.69, .85, all);
    cat.style.transform = rise < 1 ? `translateY(${(1 - rise) * low}px)` : '';
    // the face comes round the head; the inside of each ear opens where it is
    const open = Math.max(.001, ss(.3, 1, turn)), wide = .7 + .3 * turn;
    face.setAttribute('transform', `translate(${(1 - turn) * -1250 + 720 * (1 - wide)} 0) scale(${wide} 1)`);
    ear1.setAttribute('transform', `translate(${205 * (1 - open)} 0) scale(${open} 1)`); ear2.setAttribute('transform', `translate(${1235 * (1 - open)} 0) scale(${open} 1)`);
    root.classList.toggle('cat-in', rise > 0); root.classList.toggle('near', all > .84); root.classList.toggle('done', p > .999);
    if (p !== shown) settle = 3; else if (settle-- <= 0) { settle = 0; return; } shown = p;
    const t = mix(p, ss(0, 1, p), .55), f = R[2] / size[0], sq = 1 - ss(0, .42, t);
    const px = Math.exp(mix(Math.log(W), Math.log(f), t)), py = px * Math.pow(P0[1] / W, sq);
    const m = ss(.3, 1, t), end = [R[0] + (cell[0] + .5) * f, R[1] + (cell[1] + .5) * f], a = [mix(A0[0], end[0], m), mix(A0[1], end[1], m)];
    gl.uniform2f(U.res, W, H); gl.uniform1f(U.dpr, dpr); gl.uniform2f(U.pitch, px, py); gl.uniform2f(U.pin, ...a); gl.uniform2f(U.cell, ...cell); gl.uniform2f(U.size, ...size);
    gl.uniform1f(U.near, ss(.01, .12, t)); gl.uniform1f(U.real, ss(.08, .3, t)); gl.uniform1i(U.vert, vert); gl.uniform1f(U.zoom, px / f);
    gl.uniform4f(U.rect, a[0] - (cell[0] + .5) * px, a[1] - (cell[1] + .5) * py, size[0] * px, size[1] * py);
    gl.uniform1f(U.floorY, a[1] + (V - 90 - end[1]) * px / f);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // the words are printed on their own three lights, so they shrink with them; the menu leaves before the wall arrives
    const sx = px / W;
    pixel.style.transform = p ? `translate(${a[0] - A0[0]}px,${a[1] - A0[1]}px) scale(${sx},${py / P0[1]})` : '';
    const ink = ss(40, vert ? 200 : 250, px); pixel.style.opacity = ink < 1 ? ink : ''; pixel.style.visibility = ink ? '' : 'hidden'; pixel.inert = sx < .5;
    head.style.transform = p ? `translateY(${-110 * ss(.02, .2, p)}%)` : ''; head.inert = p > .2;
  }
  let last = 0;
  function tick(now) { raf = 0; const k = 1 - Math.exp(-Math.min(.25, last ? (now - last) / 1000 : .016) * 14); last = now; const g = target(), d = g - cur; cur = Math.abs(d) < .0004 ? g : cur + d * k; draw(cur); if (cur !== g || settle) raf = requestAnimationFrame(tick); else last = 0; }
  const ask = () => { if (live) raf ||= requestAnimationFrame(tick); };
  // the page gets longer or shorter above whoever is reading further down: keep their place
  // (after a reload or Back, that is where they left it: the page restores it, not the browser, which doesn't know the scene is coming)
  const fresh = performance.getEntriesByType('navigation')[0]?.type === 'navigate';
  const place = { get y() { try { return +sessionStorage.homeY || 0; } catch { return 0; } }, set y(v) { try { sessionStorage.homeY = v; } catch {} } };
  let back = fresh ? 0 : place.y;
  addEventListener('pagehide', () => { place.y = live ? Math.round(scrollY) : 0; });
  function keep(change) {
    const next = scene.nextElementSibling, y = next.getBoundingClientRect().top; root.style.overflowAnchor = 'none'; change();
    if (back) scrollTo({ top: back, behavior: 'instant' });
    else if (y <= 1) scrollBy({ top: next.getBoundingClientRect().top - y, behavior: 'instant' });
    back = 0;
    requestAnimationFrame(() => requestAnimationFrame(() => root.style.removeProperty('overflow-anchor')));
  }
  function rest() {                         // back to the page as it is without scripts
    live = false; history.scrollRestoration = 'auto'; cancelAnimationFrame(raf); raf = 0; keep(() => root.classList.remove('live', 'near', 'done', 'cat-in'));
    for (const e of [pixel, head]) { e.removeAttribute('style'); e.inert = false; }
    cat.removeAttribute('style'); for (const e of [face, ear1, ear2]) e.removeAttribute('transform');
  }
  function off() { over = true; rest(); }   // the graphics are gone, or motion is unwelcome
  // the pinned scene is one screen high: a shorter one (a phone on its side) would cut its words off
  const ruler = document.createElement('div'); ruler.style.cssText = 'position:absolute;visibility:hidden;width:0;height:100vh;top:0';
  function fits() { document.body.append(ruler); const h = ruler.offsetHeight; ruler.remove(); return h >= 622; }
  function start() {
    live = true; history.scrollRestoration = 'manual'; keep(() => root.classList.add('live')); measure(); load(); shown = -1; cur = target(); draw(cur); requestAnimationFrame(() => requestAnimationFrame(() => { if (live) { shown = -1; draw(cur); } }));
  }
  function resized() {
    if (over) return;
    if (!fits()) { if (live) rest(); return; }
    if (!live) { img.decode().catch(() => {}).then(() => { if (!over && !live && fits()) start(); }); return; }
    if (stage.clientWidth === W && stage.clientHeight === H) return;
    measure(); img.decode().catch(() => {}).then(() => { if (!live) return; load(); shown = -1; draw(cur); });
  }
  img.loading = 'eager';
  Promise.all([img.decode().catch(() => {}), document.fonts.load('700 60px Barlow', 'You')]).then(() => {
    if (still.matches) return;
    if (fits()) start();
    // a link to the end of the scene has to land again: the scene has just moved it
    if (live && ['#continue', '#shelves'].includes(location.hash) && fresh) $(location.hash).scrollIntoView();
    addEventListener('scroll', ask, { passive: true }); addEventListener('resize', resized);
    // "Skip to content" goes to the end of the scene, where the view it leads to is whole
    $('.skip').addEventListener('click', e => { if (!live) return; e.preventDefault(); view.focus({ preventScroll: true }); $('#continue').scrollIntoView(); });
    canvas.addEventListener('webglcontextlost', off); still.addEventListener('change', () => { if (still.matches) off(); });
  });
})();
