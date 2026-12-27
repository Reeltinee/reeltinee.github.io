// The film: one ribbon that leaves the big screen, runs through the four views and ends in the
// letter board's sign. With a mouse, scroll drives the strip; on a touch screen
// it lies in the page. Only the view being read plays. Without WebGL, with reduced
// motion or before it is ready, the page shows the same film standing still.
(() => {
  const root = document.documentElement;
  if (!root.classList.contains('live')) return;
  const $ = (s) => document.querySelector(s);
  const film = $('.film'), gate = $('.gate'), gateImg = $('.gate img'), sign = $('.marquee h2'), canvas = $('#ribbon');
  const shots = [...film.querySelectorAll('.shot')], texts = [...film.querySelectorAll('.text')];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  // Even speed with soft ends: the picture lets go of the page, waits, and lands.
  const glide = (t) => { const e = .22, c = 1 / (1 - e); return t < e ? c * t * t / (2 * e) : t > 1 - e ? 1 - c * (1 - t) ** 2 / (2 * e) : c * (t - e / 2); };
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  const EDGE = .065, PAD = .049, ROWS = 720, FLOATS = 9;
  // Touch screens scroll the page ahead of any script, so a film pinned to the screen shakes against the
  // text. There the film is part of the page: drawn once, scrolled by the browser, and only the
  // picture being read is drawn again.
  const touch = matchMedia('(pointer: coarse)'), narrow = matchMedia('(max-width: 1000px)'), inPage = () => touch.matches || narrow.matches;

  const vs = `#version 300 es
    in float angle; out float twist; in vec3 pos; in vec3 info; in vec2 size; uniform vec2 half_; out vec3 v; out vec2 z;
    void main(){ twist=angle; v=info; z=size; gl_Position=vec4(pos.x/half_.x,-pos.y/half_.y,0.,1.-pos.z/1500.); }`;
  const fs = `#version 300 es
    precision highp float; in vec3 v; in vec2 z; in float twist; out vec4 o;
    uniform vec2 span[4]; uniform vec4 crop[4]; uniform float phase, pitch, edge, dpr, height, reach; uniform vec3 slot;
    uniform sampler2D t0,t1,t2,t3,stock;
    uniform vec2 lamp; uniform vec4 play; // active picture, shutter, translation, camera push
    float box(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
    float band(float x){return exp2(-x*x);}
    float noise(vec2 p){
      vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z)-.5;
    }
    // Use derivatives of the uncut image. The boundaries between pinned and
    // moving rows must never sample another mip level or the next atlas tile.
    vec3 picture(int i,vec2 uv,vec2 dx,vec2 dy){
      bool activeView=float(i)==play.x;
      float offset=activeView?play.z:0., zoom=activeView?play.w:1.;
      vec2 sz=i==3?vec2(1600,900):vec2(1440,900);
      vec2 p=uv*sz;
      vec2 pivot=i==3?vec2(1600,100):vec2(0,750);
      p=mix(pivot,p,1./zoom);
      vec2 ax=dx/zoom,ay=dy/zoom;
      vec2 atlas=vec2(2048,1024), scale=sz/atlas;
      vec3 c;
      if(i==0){
        if(offset>0. && p.y>=456. && p.y<693.)
          c=textureGrad(stock,(p+vec2(offset,-448))/atlas,ax*scale,ay*scale).rgb;
        else c=textureGrad(t0,p/sz,ax,ay).rgb;
      }else if(i==1){
        if(p.y>64.)p.y-=offset;
        if(p.y<64. && uv.y*sz.y>64.)
          c=textureGrad(stock,(p+vec2(0,512))/atlas,ax*scale,ay*scale).rgb;
        else c=textureGrad(t1,p/sz,ax,ay).rgb;
      }else if(i==2){
        if(p.x>=249. && p.y>=431. && p.y<877.)p.x+=offset;
        c=textureGrad(t2,p/sz,ax,ay).rgb;
      }else{
        if(offset>0. && p.x>=1247. && p.x<1590. && p.y>173. && p.y<337.)
          c=textureGrad(stock,(p+vec2(offset-1240.,462.))/atlas,ax*scale,ay*scale).rgb;
        else c=textureGrad(t3,p/sz,ax,ay).rgb;
      }
      return c*(activeView?play.y:1.);
    }
    void main(){
      float y=height+reach-gl_FragCoord.y/dpr;
      if(y<slot.x||(y>slot.y&&y<slot.z)) discard;
      float W=z.x, m=z.y, x=(v.x*.5+.5)*W, side=min(x,W-x);
      float track=v.y+phase;
      float u=(x-m)/(W-2.*m);
      if(cos(twist)<0.)u=1.-u;
      float across=side/max(1.,m);
      float gap=1.e5;
      float number=0., origin=0.;
      for(int i=0;i<4;i++){
        float h=span[i].y-span[i].x;
        float a=v.y-span[i].x;
        float dist=max(-a,a-h);
        vec2 uv=crop[i].xy+vec2(u,a/h)*crop[i].zw;
        vec2 dx=dFdx(uv),dy=dFdy(uv);
        if(side>=m && dist<=0.){
          vec3 c=picture(i,uv,dx,dy);
          o=vec4(c*mix(vec3(.48,.55,.60),vec3(1.),min(1.,v.z)),1.);
          return;
        }
        if(dist<gap){gap=dist;number=float(i);origin=a;}
      }
      float s=track/pitch;
      vec2 h=vec2(side-m*.5,(fract(s)-.5)*pitch);
      float d=box(h,vec2(m*.20,pitch*.27*min(1.,m/edge)),m*.065);
      float aa=max(fwidth(d),.5);
      float holes=m>2.?smoothstep(-.5,.5,d/aa):1.;
      // Red base, denser along the edges and in the narrow frame line.
      float rim=min(abs(across-.11),abs(across-.90));
      float border=max(m-side,gap);
      float bevel=band(side/1.6)+band((d-1.)/1.1)+band(border/1.5);
      float grain=noise(floor(vec2(x,track)*1.12));
      float density=.78+.13*cos(v.x*5.)+.04*noise(vec2(floor(side*1.7),1.));
      vec3 c=mix(vec3(.69,.126,.098),vec3(.99,.34,.24),density-.25);
      c*=1.-.23*band(rim*47.)-.35*band(border/4.);
      c+=.041*grain;
      // An optical soundtrack-like row of registration ticks and printed
      // frame numbers runs with the perforations, never with the viewport.
      float mark=0.;
      if(m>4. && across<1.){
        float tick=fract(s*2.);
        float bar=step(.77,across)*step(across,.77+.105*step(.5,fract(s))+.062)*step(tick,.10);
        float line=band((across-.21)*86.);
        mark=.67*bar+.43*line;
        vec2 label=vec2(origin/m-.5,(across-.854)*sign(v.x*cos(twist)));
        if(label.x>-.1 && label.x<.67)mark=.43*line;
        float code=fract(s*.125);
        if(code<.25 && across<.17 && across>.07)mark+=.8*step(.43,fract(code*56.));
        if(label.x>=0. && label.x<.57 && abs(label.y)<.135){
          vec2 coord=vec2(label.x/.57,.5+label.y/.27);
          mark=max(mark,textureLod(stock,(vec2(1510.,320.+number*72.)+coord*vec2(136.,64.))/vec2(2048,1024),max(0.,log2(238./m))).r);
        }
      }
      c=mix(c,vec3(1.,.81,.46),clamp(mark,0.,1.));
      // A softbox reflected in the turning acetate. The skew across the
      // width and view direction make the reflection travel as the film feeds.
      float reflected=twist*2.+v.x*.46+1.12*((y-lamp.x)/lamp.y-.5);
      float facing=sin(reflected);
      float arc=cos(reflected);
      float spec=(band((facing-.72)*4.)*.22+band((facing-.71)*14.)*.23)*smoothstep(-.28,.45,arc);
      spec+=.20*band((arc+.62)*4.)*smoothstep(.0,.5,-facing);
      spec+=.10*band((facing+.54)*6.)*smoothstep(.0,.75,arc);
      spec*=smoothstep(0.,edge*.6,m);
      float light=clamp(v.z,.0,1.);
      c*=mix(vec3(.29,.32,.37),vec3(1.),light);
      c+=vec3(1.,.92,.79)*(spec+.29*bevel)*(.55+.45*light);
      float alpha=holes*clamp(.70+.16*abs(v.x)+.13*spec+.10*bevel+.1*mark,.0,1.);
      o=vec4(c*alpha,alpha);
    }`;

  // Pack the extra strips once, retaining the original screenshots for the
  // resting frames. All source rectangles are in the kit's native pixels.
  function atlas(tv) {
    const sheet = document.createElement('canvas');
    sheet.width = 2048; sheet.height = 1024;
    const ctx = sheet.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#102b2d';
    ctx.fillRect(0, 0, 2048, 1024);
    // Continue Watching. The TV capture includes both live cards beyond
    // the desktop crop. Cut between cards and scale them uniformly.
    ctx.drawImage(gateImg, 0, 448, 1298, 249, 0, 0, 1298, 249);
    ctx.drawImage(tv, 1081, 432, 519, 208, 1298, 5, 622.8, 249.6);

    // The complete Unfinished series card sits just above Your channels.
    ctx.drawImage(gateImg, 0, 700, 1440, 61, 0, 280, 1440, 61);
    ctx.drawImage(tv, 32, 688, 270, 188, 38, 339, 324, 225.6);

    // Handset row. Keep the device bezel, app bar and tabs stationary.
    const devices = shots[3].querySelector('img');
    ctx.drawImage(devices, 1247, 167, 216, 177, 7, 629, 216, 177);
    for (let i = 1; i <= 3; i++) {
      ctx.drawImage(gateImg, 48 + 314 * i, 467, 300, 211, 20 + 206 * i, 643, 198, 139.26);
    }
    // Small amber edge codes. The four actual frames are counted 01–04.
    ctx.fillStyle = '#000';
    ctx.fillRect(1460, 276, 400, 350);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 60px "DM Sans Variable", sans-serif';
    for (let i = 0; i < 4; i++) {
      const y = 320 + i * 72;
      ctx.fillText('0' + (i + 1), 1518, y + 53);
      ctx.beginPath();
      ctx.moveTo(1606, y + 11); ctx.lineTo(1637, y + 32); ctx.lineTo(1606, y + 53);
      ctx.fill();
    }
    return sheet;
  }
  // The device pixels the film is drawn at, and how much of a screen it reaches past the
  // top and bottom of the window.
  let sharp = 1.75;
  const REACH = .22;
  const rest = [-1, 1, 0, 1];
  let settle = 0;
  let shown = rest;
  let kept = false;
  let gl, u, data, g = null, last = scrollY, speed = 0, running = false, ready = false;

  // One step at a time, so opening the page never holds up a tap or a scroll.
  const breath = () => new Promise((go) => setTimeout(go, 0));
  async function start(tv) {
    gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power', preserveDrawingBuffer: inPage() });
    if (!gl) throw new Error('no WebGL2');
    kept = gl.getContextAttributes().preserveDrawingBuffer;
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh);
    }
    gl.linkProgram(prog);
    // A small screen shows the pictures at under half their size: half as many pixels each way will do.
    const half = shots[0].offsetWidth * Math.min(devicePixelRatio || 1, sharp) < 760;
    const small = (img) => createImageBitmap(img, { resizeWidth: img.naturalWidth / 2, resizeHeight: img.naturalHeight / 2, resizeQuality: 'high' }).catch(() => img);
    const pictures = [gateImg, ...shots.slice(1).map((s) => s.querySelector('img'))];
    for (let i = 0; i < 5; i++) {
      await breath();
      const img = i === 4 ? atlas(tv) : half ? await small(pictures[i]) : pictures[i];
      await breath();
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    await breath();
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('film shader');
    gl.useProgram(prog);
    u = Object.fromEntries(['half_', 'span', 'crop', 'phase', 'pitch', 'edge', 'dpr', 'height', 'reach', 'slot', 'play', 'lamp'].map((n) => [n, gl.getUniformLocation(prog, n)]));
    ['t0', 't1', 't2', 't3', 'stock'].forEach((n, i) => gl.uniform1i(gl.getUniformLocation(prog, n), i));
    data = new Float32Array((ROWS + 1) * 2 * FLOATS);
    const idx = new Uint16Array(ROWS * 6);
    for (let i = 0; i < ROWS; i++) idx.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2], i * 6);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    [['pos', 3, 0], ['info', 3, 12], ['size', 2, 24], ['angle', 1, 32]].forEach(([n, size, at]) => {
      const l = gl.getAttribLocation(prog, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, FLOATS * 4, at);
    });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  let laid = '';
  function measure() {
    if (!ready) return;
    const vw = root.clientWidth, vh = innerHeight, page = inPage(), stacked = narrow.matches;
    // Safari's address bar changes the window's height while scrolling; the film doesn't depend on it.
    const now = [vw, stacked, ...[...shots, sign].map((e) => Math.round(e.getBoundingClientRect().top + scrollY)), devicePixelRatio, sharp, page || vh].join();
    if (now === laid) return;
    laid = now; frames = []; before = 0;
    const dpr = Math.min(devicePixelRatio || 1, sharp), base = film.getBoundingClientRect().top + scrollY;
    const W = shots[0].offsetWidth, edge = W * EDGE, pad = W * PAD;
    const boxes = shots.map((s) => { const r = s.querySelector('img').getBoundingClientRect(); return { top: r.top + scrollY, h: r.height, w: r.width, x: r.left + r.width / 2 - vw / 2 }; });
    // The grown screen, at its full size whatever its scale is right now.
    const tour = gate.parentElement.getBoundingClientRect().top + scrollY, css = getComputedStyle(gate);
    const rim = parseFloat(css.paddingTop) + parseFloat(css.borderTopWidth);
    const screen = { top: tour + rim, h: gate.offsetHeight - 2 * rim, w: gate.offsetWidth - 2 * rim };
    const s = sign.getBoundingClientRect(), end = s.top + scrollY + 18;
    const cover = (img, w, h, fx) => { const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), cw = w / (img.naturalWidth * k), ch = h / (img.naturalHeight * k); return [(1 - cw) * fx, 0, cw, ch]; };
    const crop = shots.flatMap((sh, i) => i ? cover(sh.querySelector('img'), boxes[i].w, boxes[i].h, parseFloat(getComputedStyle(sh.querySelector('img')).objectPosition) / 100) : cover(gateImg, screen.w, screen.h, .5));
    // Where the film is at each height of the page: sideways place, turn, width.
    const T = Math.PI, lip = screen.top + screen.h, keys = [{ s: screen.top, x: 0, a: 0, w: screen.w, m: 0 }, { s: lip + rim * .5, x: 0, a: 0, w: screen.w, m: 0 }];
    boxes.forEach((b, i) => {
      const flat = { x: b.x, a: T * i, w: W, m: edge };
      keys.push({ s: b.top - pad, ...flat }, { s: b.top + b.h + pad, ...flat });
      if (stacked) {
        const t = texts[i].getBoundingClientRect(), turn = parseFloat(getComputedStyle(texts[i]).paddingTop), side = { x: vw * .0667 - vw / 2, a: T * (i + .5), w: W, m: edge };
        keys.push({ s: t.top + scrollY + turn - 10, ...side }, { s: t.bottom + scrollY - turn + 18, ...side });
      }
    });
    const sw = sign.offsetWidth * .84;
    const into = { x: 0, a: T * 4, w: sw, m: sw * EDGE };
    keys.push({ s: end - 20, ...into }, { s: end, ...into });
    const from = tour - 48, to = Math.max(from + 200, boxes[0].top - (stacked ? vh * .17 : (vh - boxes[0].h) / 2));
    if (page) {
      const top = tour + rim + screen.h * .6, h = Math.ceil(end - top), fine = Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(4.2e6 / (vw * h)), gl.getParameter(gl.MAX_TEXTURE_SIZE) / h);
      size(vw, h, fine);
      canvas.style.transform = ''; canvas.style.top = top - base + 'px';
      keys[0].w = keys[1].w = screen.w * .8;
      g = { page, top, h, dpr: fine, reach: 0 };
    } else {
      const reach = Math.round(vh * REACH);
      size(vw, vh + 2 * reach, dpr); canvas.style.top = '';
      // In a tall window the first view shows before any scrolling. There the still film stays until the
      // moving one, already unrolled, takes its place.
      g = { dpr, reach, base, early: boxes[0].top < vh };
    }
    root.classList.toggle('in-page', page);
    root.classList.toggle('early', !!g.early);
    g = { ...g, vw, vh, edge, boxes, crop, keys, screen, lip, rim, end, from, to, bend: stacked ? .3 : 1, deep: stacked ? Math.min(1, 390 / vw) : 1 };
    // A new size empties the canvas: fill it before it is shown.
    if (page) {
      root.classList.remove('unspooling'); root.classList.add('rolling');
      drawn = -1; drawPage(rest);
    } else draw(scrollY, speed, shown);
    wake();
  }
  function size(w, h, dpr) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  }

  // The whole film at once, in the page's own coordinates. `only`: just that view's picture, when the
  // canvas keeps the rest (a window that was wide at first doesn't).
  let drawn = -1;
  function drawPage(motion, only = -1) {
    const { vw, h, dpr, top, boxes, edge } = g, H = h / 2;
    canvas.hidden = false;
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (only < 0) {
      gl.disable(gl.SCISSOR_TEST);
      for (let i = 0; i <= ROWS; i++) {
        const s = top + h * i / ROWS, k = at(s), c = Math.cos(k.a), n = Math.sin(k.a), R = k.w / 2, D = R * n * g.deep;
        const slant = D * .16 * c * c;
        const shade = .45 + .55 * smooth(s, g.lip + g.rim, g.lip + g.rim + 90);
        const light = (.3 + .7 * Math.abs(c) + .34 * Math.max(0, Math.sin(k.a * 2)) ** 5) * shade;
        // Perspective widens the near edge; heights stay the page's.
        const y = s - top - H, l = 1 + D / 1500, q = 1 - D / 1500;
        data.set([k.x - R * c, (y - slant) * l, -D, -1, s - top, light, k.w, k.m, k.a, k.x + R * c, (y + slant) * q, D, 1, s - top, light, k.w, k.m, k.a], i * 2 * FLOATS);
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      gl.uniform2f(u.half_, vw / 2, H);
      gl.uniform2fv(u.span, boxes.flatMap((b) => [b.top - top, b.top + b.h - top]));
      gl.uniform4fv(u.crop, g.crop);
      gl.uniform1f(u.pitch, edge * .78); gl.uniform1f(u.phase, edge * .78 * 400);
      gl.uniform1f(u.edge, edge); gl.uniform1f(u.dpr, dpr); gl.uniform1f(u.height, h); gl.uniform1f(u.reach, 0);
      gl.uniform3f(u.slot, -1e6, 1e6, 1e6);
      gl.uniform2f(u.lamp, 0, g.vw * 2.1);
    } else if (kept) {
      const b = boxes[only];
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, Math.floor((h - (b.top - top + b.h + 2)) * dpr), canvas.width, Math.ceil((b.h + 4) * dpr));
    }
    gl.uniform4fv(u.play, motion);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, ROWS * 6, gl.UNSIGNED_SHORT, 0);
  }

  function at(s) {
    const k = g.keys; let i = 0;
    while (i < k.length - 2 && s > k[i + 1].s) i++;
    const t = smooth(s, k[i].s, k[i + 1].s), p = k[i], q = k[i + 1];
    return { x: mix(p.x, q.x, t), a: mix(p.a, q.a, t), w: mix(p.w, q.w, t), m: mix(p.m, q.m, t) };
  }

  function draw(y, v, motion) {
    const { vw, vh, boxes, screen } = g, first = boxes[0];
    shown = motion;
    const on = y > g.from && y < g.end;
    canvas.hidden = !on;
    root.classList.toggle('unspooling', on);
    root.classList.toggle('rolling', on || !g.early || y > g.from);
    if (!on) return;
    // The canvas lies on the page and scrolls with it, so the film keeps up with a finger even
    // when a frame is late.
    canvas.style.transform = `translate3d(0,${y - g.reach - g.base}px,0)`;
    const t = clamp((y - g.from) / (g.to - g.from)), out = glide(t);
    const top0 = mix(screen.top, first.top, out), h0 = mix(screen.h, first.h, out), shift = top0 - first.top;
    // The loose end runs ahead of the picture until it is out of sight.
    const tip = t < 1 && !g.early ? Math.min(g.end, top0 + h0 + g.edge * .75 * smooth(t, 0, .1) + t * t * vh * 1.5) : g.end;
    const aside = g.early ? 1 : smooth(out, 0, .72);   // the picture glides to its text as a whole, with only a gentle bend
    const a = Math.max(screen.top, y - g.reach - 140), b = Math.min(tip, y + vh + g.reach + 140), H = vh / 2;
    gl.disable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (b <= a) return;
    for (let i = 0; i <= ROWS; i++) {
      const s = a + (b - a) * i / ROWS, yv = s - y - H, k = at(s), free = smooth(s, g.lip, g.lip + 220);
      const far = Math.max(0, Math.abs(yv) / H - .5) * free * (1 - smooth(s, g.end - 260, g.end - 40)), loose = t < 1 && !g.early ? smooth(s, tip - 260, tip) * free * smooth(t, .05, .3) : 0;
      const z = (-far * far * 420 + Math.sin(s * .0062 + 1) * v * 130 * free) * g.bend + loose * loose * 90;
      const x = k.x * aside + Math.sin(s * .0048) * v * k.w * .06 * g.bend * free;
      // Where the film passes the phone copy, hold its edge parallel to
      // the type. Perspective must not pull the next bend over the words.
      const side = g.bend < 1 ? Math.sin(k.a) ** 2 : 0;
      const turn = k.a + (Math.sin(s * .0055 + 2) * v * .4 * free + loose * loose * .3) * (1 - side);
      const c = Math.cos(turn), n = Math.sin(turn), R = k.w / 2, D = R * n * g.deep;
      // In a tall window perspective would fold the turns far from the middle over themselves.
      const tilt = g.bend < 1 ? -D * yv / 1500 * side : D * .21 * Math.exp(-4 * (yv/H) ** 2) - D * (yv - clamp(yv, -450, 450)) / 1500;
      // The screen glows by itself; under its edge the film starts in shadow.
      const shade = s > g.lip ? .45 + .55 * smooth(s, g.lip + g.rim, g.lip + g.rim + 90) : 1;
      const light = (.3 + .7 * Math.abs(c) + .34 * Math.max(0, Math.sin(turn * 2)) ** 5 * Math.min(1, free * 2)) * shade - far * .2;
      data.set([x - R * c, yv - tilt, z - D, -1, s - y, light, k.w, k.m, turn, x + R * c, yv + tilt, z + D, 1, s - y, light, k.w, k.m, turn], i * 2 * FLOATS);
    }
    gl.uniform4fv(u.play, motion); gl.uniform2f(u.lamp, 0, vh);
    gl.uniform2f(u.half_, vw / 2, H + g.reach);
    gl.uniform2fv(u.span, boxes.flatMap((q, i) => i ? [q.top - y, q.top + q.h - y] : [top0 - y, top0 + h0 - y]));
    gl.uniform4fv(u.crop, g.crop);
    const pitch = g.edge * .78;
    gl.uniform1f(u.phase, y - shift + pitch * 400); gl.uniform1f(u.pitch, pitch);
    gl.uniform1f(u.edge, g.edge); gl.uniform1f(u.dpr, g.dpr); gl.uniform1f(u.height, vh); gl.uniform1f(u.reach, g.reach);
    gl.uniform3f(u.slot, screen.top - y, g.lip - y, g.lip + g.rim + 6 - y);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    gl.drawElements(gl.TRIANGLES, ROWS * 6, gl.UNSIGNED_SHORT, 0);
  }

  // A view gets the light only in the reading area. A small dead zone
  // separates adjacent views. Fade the movement back into registration
  // near the boundary so a reversal always meets the original screen.
  const holds = [[3.6,4.72],[2.42,4.18],[3.45,4.05],[3.74,4.5]];
  let current = -1, began = 0, lastDip = -Infinity, timer = 0, dip = false;
  function playback(y, now) {
    const phone = g.bend < 1;
    const vh = g.page ? innerHeight : g.vh;
    const focus = vh * (phone ? .33 : .50);
    let index = -1, distance = Infinity;
    const arrived = g.page ? 1 : smooth(y, g.to - (g.to - g.from) * .22, g.to - (g.to - g.from) * .11);
    if (arrived > 0) g.boxes.forEach((box, i) => {
      const d = Math.abs(box.top + box.h / 2 - y - focus);
      if (d < distance) { index = i; distance = d; }
    });
    const radius = Math.min(vh * (phone ? .33 : .34), g.vw * (phone ? .74 : .235));
    if (distance >= radius) index = -1;
    if (current !== index) {
      current = index;
      began = now + 145;
      dip = false;
    }
    if (index < 0) return rest;
    const t = (now - began) / 1000;
    if (t >= 6.65) return rest;
    if (t < 0) { timer = setTimeout(wake, -t * 1000 + 1); return rest; }
    if (!dip && t < .14 && now - lastDip > 1000) { lastDip = now; dip = true; }
    const weight = (1 - smooth(distance / radius, .72, 1)) * arrived;
    const shutter = dip && t < .28 ? 1 - .21 * Math.sin(Math.PI * t / .28) ** 2 * weight : 1;
    const slide = (start, end) => {
      const p = clamp((t - start) / (end - start));
      return 1 - (1 - p) ** 4 * (1 + 4 * p);
    };
    let offset = 0, zoom = 1;
    if (index === 0) {
      offset = 314 * slide(.28, 1.85) + 164 * slide(2.16, 3.6) - 478 * slide(4.72, 6.65);
    } else if (index === 1) {
      offset = 300 * (slide(.28, 2.42) - slide(4.18, 6.65));
    } else if (index === 2) {
      // Move closer first to expose room for a horizontal pan, even
      // on the wide crop. The time ruler travels with its programs.
      zoom += .29 * (smooth(t, .28, 1.58) - smooth(t, 5.34, 6.65));
      offset = 278 * (slide(1.54, 3.45) - slide(4.05, 5.41));
    } else {
      // Keep the full TV in frame while the handset advances two cards.
      offset = 206 * (slide(.28, 1.92) + slide(2.10, 3.74) - 2 * slide(4.5, 6.65));
    }
    // Project at film speed. Sleep through holds and stop on the source.
    const [hold, resume] = holds[index];
    const delay = t >= hold && t < resume ? (resume - t) * 1000 : 1000 / 24;
    timer = setTimeout(wake, Math.max(1, delay - 8));
    return [index, shutter, offset * weight, mix(1,zoom,weight)];
  }

  // Draw fewer pixels when a device can't keep up while it scrolls, and leave the still film
  // when even that is too slow. A phone's power saving runs at 30 frames a second, which is fine.
  let before = 0, frames = [], calm = false;
  function pace(now, moving) {
    const took = now - before;
    before = moving ? now : 0;
    if (!moving || took > 1000 || took === now) return;
    frames.push(took);
    if (frames.length < 20) return;
    const middle = frames.sort((a, b) => a - b)[10];
    frames = [];
    // In the page only the picture being read is drawn, at 24 frames a second: leave it still.
    if (g.page) { if (middle > 90) { calm = true; drawPage(rest, drawn); } return; }
    if (middle < 42) return;
    if (sharp > 1 && g.dpr > 1) { sharp = g.dpr > 1.25 ? 1.25 : 1; measure(); }
    else stop();
  }

  function tick(now) {
    running = false;
    clearTimeout(timer);
    if (!ready || document.hidden) return;
    const y = scrollY;
    if (g && g.page) {
      if (calm) return;
      const motion = playback(y, now), i = motion[0];
      if (drawn >= 0 && drawn !== i) drawPage(rest, drawn);
      if (i >= 0) drawPage(motion, i);
      drawn = i;
      pace(now, i >= 0 && motion !== rest);
      return;
    }
    speed += (clamp((y - last) / 70, -1, 1) - speed) * .11;
    if (y === last && Math.abs(speed) < .003) speed = 0;
    last = y;
    if (g) draw(y, speed, playback(y, now));
    pace(now, !!speed && !canvas.hidden);
    if (speed) wake();
  }
  function wake() {
    if (!running && ready && !document.hidden) {
      running = true;
      requestAnimationFrame(tick);
    }
  }
  document.addEventListener('visibilitychange', () => {
    clearTimeout(timer);
    if (document.hidden) { current = -1; speed = 0; }
    else wake();
  });
  function stop() { clearTimeout(timer); clearTimeout(settle); ready = false; canvas.hidden = true; root.classList.remove('live', 'running', 'early', 'rolling', 'unspooling', 'in-page'); }

  canvas.addEventListener('webglcontextlost', stop);
  quiet.addEventListener('change', () => { if (quiet.matches) stop(); });
  // In the page nothing follows the scroll: a view starts once the page has come to rest.
  addEventListener('scroll', () => {
    if (!g || !g.page) return wake();
    clearTimeout(settle); settle = setTimeout(wake, 120);
  }, { passive: true });
  addEventListener('load', async () => {
    try {
      const tv = shots[0].querySelector('img');
      const imgs = [tv, gateImg, ...shots.slice(1).map((s) => s.querySelector('img'))];
      imgs.forEach((i) => { i.loading = 'eager'; });
      await Promise.all([document.fonts.ready, ...imgs.map((i) => i.decode())]);
      await new Promise((go) => window.requestIdleCallback ? requestIdleCallback(go, { timeout: 1000 }) : setTimeout(go, 100));
      if (quiet.matches) return;
      await start(tv);
      if (quiet.matches || !root.classList.contains('live')) return stop();
      ready = true; root.classList.add('running'); measure();
      const sizes = new ResizeObserver(measure);
      [document.body, film, gate, ...texts].forEach((e) => sizes.observe(e));
      addEventListener('resize', measure);
    } catch { stop(); }
  });
})();
