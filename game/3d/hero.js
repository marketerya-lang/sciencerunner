/* Loader + runtime for the heroes built by build.py (three.js r128 global THREE + THREE.GLTFLoader, legacy colour workflow).
   Drop-in for the loadHero / makeModel pair of game/3d/runner.js (same call forms, same fields on B), plus update() for the life layer.
   setBase(dir, version)             : folder of mj.glb / mj.json / hy.glb / hy.json (default 'models/') and the ?v= cache-buster (default '5', '' = none)
   loadHero(ch) | loadHero(dir, ch)  -> Promise<[gltf, json]>
   makeModel([gltf, json], bib, cold) | makeModel(gltf, json, opts) -> B
        B.root (Object3D, feet on y=0, facing +Z), B.hips ... B.footR (the 13 game bones, same names and axes), B.len=[thigh, shin, ankle height],
        B.hero=1, B.hy, B.tz (rest thigh spread, 0 here), B.fa, B.lines (outline meshes), B.armOut, and the measured B.sole, B.tp, B.fr, B.lw
        (same formats as the game's fitBody); a soft blob shadow is added in the tuple form.
   update(B, dt, state) : call once per frame AFTER the game's pose call and blend(). Blinking, eye darts, expression, breathing,
        spring bones, the character's own idle stance, outline LOD. It never touches the running form.
        state = { mode: 'run'|'cheer'|'idle'|'ready'|'tired'|'sip'|'rest'|'pain', tired: 0..1, speed: m/s, camera }   (all optional)
        also: hands: 0..1 | {L, R} (0 relaxed open hand .. 1 fist; automatic per mode), thumbs: 0..1 | {L, R} (thumbs-up; automatic for 형님 in idle and cheer),
        stand: false (keep the game's idle), snap: true (no easing)
   setFace(B, {blink, squint, open, grin, grit, effort, frown, browUp, joy, wide}) : manual override of the morph weights named (null = automatic again);
        setFace(B, 'neutral'|'closed'|'breath'|'grimace'|'laugh'|'pain') or setFace(B, FACES.x) holds one of the design-sheet expressions (exported FACES)
   setOutline(B, on), warm(renderer, scene, camera) (pre-compiles the shaders), dispose(B). */
const T = THREE, R = Math.PI / 180;
const ramps = {};
function ramp(name, stops) {      /* stops: [x, r, g, b] ... light multiplier over n.l */
  if (ramps[name]) return ramps[name];
  const N = 64, d = new Uint8Array(N * 3);
  for (let i = 0; i < N; i++) {
    const x = i / (N - 1); let k = 0; while (k < stops.length - 2 && x > stops[k + 1][0]) k++;
    const a = stops[k], b = stops[k + 1], u = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))), s = u * u * (3 - 2 * u);
    for (let c = 0; c < 3; c++) d[i * 3 + c] = Math.round(255 * (a[c + 1] + (b[c + 1] - a[c + 1]) * s));
  }
  const t = new T.DataTexture(d, N, 1, T.RGBFormat); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true;
  return ramps[name] = t;
}
export const softGrad = () => ramp('cloth', LOOK.cloth.ramp);
/* per-surface look: light ramp (shade colour -> terminator -> lit) and a small shader tail (rim, highlight, specular) */
const FR = 'vec3 vN=normalize(vViewPosition);float fr=1.-clamp(dot(vN,normal),0.,1.);float up=clamp(normal.y*.5+.5,0.,1.);float lum=dot(diffuseColor.rgb,vec3(.3,.5,.2));';
const LOOK = {
  /* skin: cool shade, warm red terminator, a second soft step into the light, warm rim from above */
  /* skin: rose shade (not orange), warm red terminator, a second soft step into the light, warm rim from above, a soft wide highlight (nose, cheeks, lip, shoulders) */
  skin: { ramp: [[0, .775, .625, .70], [.18, .81, .645, .69], [.36, .985, .80, .76], [.5, 1, .97, .95], [.72, 1, 1, 1], [1, 1, 1, 1]],
    tail: 'gl_FragColor.rgb+=vec3(.33,.20,.15)*pow(fr,2.5)*(.3+.7*up)+vec3(.085,.075,.07)*pow(max(dot(normal,normalize(normalize(vec3(-.4,.62,.68))+vN)),0.),22.)*smoothstep(.35,.7,lum);' },
  /* cloth: matte, cool shade, soft sheen band so dark fabric still shows its forms */
  cloth: { ramp: [[0, .52, .49, .64], [.14, .54, .51, .66], [.6, 1, 1, 1], [1, 1, 1, 1]], grain: [1500, 1500, 1500, .04],
    tail: 'float dk=1.-smoothstep(.05,.5,lum);gl_FragColor.rgb+=mix(vec3(.10,.10,.11),vec3(.26,.29,.40),dk)*pow(fr,2.2)*(.25+.75*up)'
      + '+vec3(.085,.09,.12)*dk*pow(max(dot(normal,normalize(vec3(-.35,.55,.75))),0.),5.);' },
  /* hair: anisotropic-style band that sits across each lock (uv.x = root..tip, uv.y = per-lock shift) and slides with the surface tilt */
  /* hair: near-black; one broad soft highlight ring round the whole mass, keyed on height in bind space (json.hair.y) and sliding a little with the surface tilt */
  hair: { ramp: [[0, .60, .60, .68], [.15, .62, .62, .70], [.55, 1, 1, 1], [1, 1, 1, 1]], uv: true, p0: true,
    tail: j => { const y = (j.hair && j.hair.y) || [1.8, 2.1]; return 'float hh=(vP0.y-(' + fx(y[0]) + '))/' + fx(y[1] - y[0]) + ';float hb=exp(-pow((hh-.34+.2*normal.y)/.2,2.))*smoothstep(-.5,.3,normal.y)*smoothstep(.0,.12,hh);'
      + 'gl_FragColor.rgb+=vec3(.045,.047,.056)*hb*(.55+.45*fr)+vec3(.07,.075,.095)*pow(fr,2.6)*(.3+.7*up);'; } },
  shoe: { ramp: [[0, .56, .54, .70], [.15, .58, .56, .72], [.55, 1, 1, 1], [1, 1, 1, 1]],
    tail: 'gl_FragColor.rgb+=vec3(.55)*pow(max(dot(normal,normalize(vec3(-.35,.75,.55))),0.),36.)+vec3(.16)*pow(max(dot(normal,normalize(vec3(-.35,.75,.55))),0.),6.)+vec3(.12)*pow(fr,3.)*up;' },
  /* cropped grey hair: matte, no gloss band, salt-and-pepper stubble grain */
  buzz: { ramp: [[0, .62, .61, .72], [.15, .64, .63, .74], [.6, 1, 1, 1], [1, 1, 1, 1]], grain: [760, 760, 760, .15],
    tail: 'gl_FragColor.rgb+=vec3(.16,.17,.22)*pow(fr,2.5)*(.3+.7*up);' },
  stache: { ramp: [[0, .6, .58, .68], [.15, .62, .6, .7], [.6, 1, 1, 1], [1, 1, 1, 1]], grain: [260, 1300, 700, .11],
    tail: 'gl_FragColor.rgb+=vec3(.2,.19,.22)*pow(fr,2.2)*(.4+.6*up);' },
  /* terry towel: warm grey shade, soft wide rim, loop grain */
  towel: { ramp: [[0, .68, .66, .74], [.14, .70, .68, .76], [.62, 1, 1, 1], [1, 1, 1, 1]], grain: [800, 800, 800, .042],
    tail: 'gl_FragColor.rgb+=vec3(.09,.09,.10)*pow(fr,1.6)*(.3+.7*up);' },
  eye: { ramp: [[0, .93, .92, .96], [.4, .97, .97, .99], [.7, 1, 1, 1], [1, 1, 1, 1]], tail: '' },
  bib: { ramp: [[0, .62, .6, .74], [.3, .64, .62, .76], [.7, 1, 1, 1], [1, 1, 1, 1]], tail: '' },
};
/* grain: a little procedural 3D noise in bind-pose space (fabric weave, terry loops, stubble); fades out beyond about 2.5 m so it never shimmers in game */
const NOISE = 'float hN(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}'
  + 'float vN3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hN(i),hN(i+vec3(1,0,0)),f.x),mix(hN(i+vec3(0,1,0)),hN(i+vec3(1,1,0)),f.x),f.y),'
  + 'mix(mix(hN(i+vec3(0,0,1)),hN(i+vec3(1,0,1)),f.x),mix(hN(i+vec3(0,1,1)),hN(i+vec3(1,1,1)),f.x),f.y),f.z);}\n';
/* cropped hair drawn on the skull (json.buzz): the hairline is a function of azimuth round the head, so its edge is smooth at any distance */
const fx = v => (+v).toFixed(4);
function buzzGLSL(z) {
  let c = 'float heroBuzzY(vec3 p){return p.y-(' + fx(z.c[1]) + ');}\nfloat heroBuzz(vec3 p){float az=degrees(atan(abs(p.x),p.z-(' + fx(z.c[2]) + ')));float yl=' + fx(z.knots[0][1]) + ';';
  for (let i = 1; i < z.knots.length; i++) c += 'yl=mix(yl,' + fx(z.knots[i][1]) + ',smoothstep(' + fx(z.knots[i - 1][0]) + ',' + fx(z.knots[i][0]) + ',az));';
  const em = z.ear ? '*(1.-smoothstep(' + fx(z.ear[0]) + ',' + fx(z.ear[1]) + ',abs(p.x))*smoothstep(' + fx(z.ear[2]) + ',' + fx(z.ear[3]) + ',heroBuzzY(p)))' : '';      /* no hair on the ears */
  return c + 'return smoothstep(' + fx(-z.fade / 2) + ',' + fx(z.fade / 2) + ',heroBuzzY(p)-yl)' + em + ';}\n';
}
const patch = (tail, g, bz, expo, p0, det) => s => {
  s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + FR + tail
    + (bz ? 'float hb2=heroBuzz(vP0);gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(dot(gl_FragColor.rgb,vec3(.3,.55,.15)))*vec3(.98,.99,1.04),hb2*.85);' : '') + 'gl_FragColor.a=1.;');      /* hair keeps a neutral grey in the shade (the skin ramp is warm) */
  if (g || bz || p0 || det) { s.vertexShader = 'varying vec3 vP0;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP0=position;'); s.fragmentShader = 'varying vec3 vP0;\n' + s.fragmentShader; }
  let c = '';
  /* painted face detail (json.detail): a multiply layer in the atlas, projected from the front in bind space, so it stays crisp whatever the mesh density */
  if (det) { const d = det.d; s.uniforms.heroDet = { value: det.tex }; s.fragmentShader = 'uniform sampler2D heroDet;\n' + s.fragmentShader;
    c += '{vec2 du=vec2((vP0.x-(' + fx(d.x[0]) + '))/' + fx(d.x[1] - d.x[0]) + ',((' + fx(d.y[1]) + ')-vP0.y)/' + fx(d.y[1] - d.y[0]) + ');'
      + 'float dm=step(0.,du.x)*step(du.x,1.)*step(0.,du.y)*step(du.y,1.)*smoothstep(' + fx(d.z) + ',' + fx(d.z + .03) + ',vP0.z);'
      + 'vec3 dt=texture2D(heroDet,vec2(' + fx(d.uv[0]) + ',' + fx(d.uv[1]) + ')+clamp(du,0.,1.)*vec2(' + fx(d.uv[2]) + ',' + fx(d.uv[3]) + ')).rgb;diffuseColor.rgb*=mix(vec3(1.),dt,dm);}'; }
  if (g) c += '{float gf=clamp(2.6-length(vViewPosition),0.,1.);'
      + 'if(gf>0.)diffuseColor.rgb*=1.+' + (2 * g[3]).toFixed(3) + '*gf*(vN3(vP0*vec3(' + g[0] + '.,' + g[1] + '.,' + g[2] + '.))-.5);}';
  /* stubble: grey over the skin, keeping the baked shading; a soft two-octave speckle that fades out before it could alias */
  if (bz) c += '{float hb=heroBuzz(vP0);if(hb>0.){float sh=clamp(dot(diffuseColor.rgb,vec3(.3,.5,.2))/' + fx(.8 * expo) + ',.78,1.06);'
      + 'vec3 hc=mix(vec3(' + bz.side.map(fx) + '),vec3(' + bz.top.map(fx) + '),smoothstep(' + fx(bz.yr[0]) + ',' + fx(bz.yr[1]) + ',heroBuzzY(vP0)))*' + fx(expo) + '*sh;'
      + 'float gf=clamp((2.2-length(vViewPosition))/1.2,0.,1.);hc*=1.+gf*(.16*(vN3(vP0*520.)-.5)+.12*(vN3(vP0.zxy*1150.)-.5));'
      + 'diffuseColor.rgb=mix(diffuseColor.rgb,hc,hb*.94);}}';
  if (c) s.fragmentShader = NOISE + (bz ? buzzGLSL(bz) : '') + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + c);
};
let white = null, blobT = null;
const whiteTex = () => white || (white = Object.assign(new T.DataTexture(new Uint8Array([255, 255, 255]), 1, 1, T.RGBFormat), { needsUpdate: true }));
function blobTex() {
  if (blobT) return blobT;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  r.addColorStop(0, 'rgba(20,24,40,.42)'); r.addColorStop(.6, 'rgba(20,24,40,.2)'); r.addColorStop(1, 'rgba(20,24,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return blobT = new T.CanvasTexture(c);
}
/* Builds one independent instance (own bones and materials, shared geometry); call it as often as you need runners.
   Game form: makeModel([gltf, json], bib, cold)   (bib and cold are accepted and ignored: the number 27 is in the atlas, there are no winter clothes)
   Free form: makeModel(gltf, json, opts)  opts: ink (outline width in metres, default .003, 0 = none), inkColor (fixed colour instead of the darkened local hue),
        exposure (default .76), srgbOutput, shadows (default true), grain (default true), blob (soft ground shadow, default false) */
export function makeModel(gltf, json, opts) {
  if (Array.isArray(gltf)) { const tuple = gltf; gltf = tuple[0]; opts = Object.assign({ blob: true }, typeof opts === 'object' && opts ? opts : {}); json = tuple[1]; }
  opts = opts || {};
  const J = json.J, root = new T.Object3D(), B = { root, len: [J.th, J.sh, J.ankY], armOut: J.armOut, json, lines: [], mats: {}, meshes: [], ch: json.ch,
    hero: 1, hy: json.ch === 'hy', tz: 0, fa: J.fa };
  const meshes = []; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); });
  /* copy the skeleton stored in the GLB: the 13 game bones + helpers (shL/shR, hands, springs); rest pose = arms turned +-A about Z, all else identity */
  const src = meshes[0].skeleton, bones = src.bones.map(b => { const o = new T.Bone(); o.name = b.name; o.position.copy(b.position); o.quaternion.copy(b.quaternion); B[b.name] = o; return o; });
  src.bones.forEach((b, i) => (b.parent && b.parent.isBone ? B[b.parent.name] : root).add(bones[i]));
  const skel = new T.Skeleton(bones, src.boneInverses.map(m => m.clone()));
  B.skeleton = skel;
  /* shL/shR follow armL/armR half-way (smooth shoulders); they drive themselves, the game never touches them */
  for (const S of ['L', 'R']) {
    const h = B['sh' + S], a = B['arm' + S], q0 = h.quaternion.clone();
    h.updateMatrixWorld = function (f) { this.quaternion.copy(q0).slerp(a.quaternion, .5); T.Object3D.prototype.updateMatrixWorld.call(this, f); };
  }
  const w = opts.ink == null ? .003 : opts.ink, expo = opts.exposure == null ? .76 : opts.exposure;
  /* outline: back faces pushed out along the normal; COLOR_0 alpha scales the width per vertex (0 = no line: armpits, eyes, mouth, brows);
     the line takes a darkened version of the colour under it (brown on skin, navy on dark cloth, grey on white) */
  const fixed = opts.inkColor != null;
  const inkMat = morph => {
    const m = new T.MeshBasicMaterial({ color: fixed ? opts.inkColor : 0xffffff, side: T.BackSide, skinning: true, morphTargets: morph });
    m.onBeforeCompile = s => {
      const bz = morph && json.buzz;
      s.vertexShader = 'attribute vec4 color;\nvarying float vInk;varying vec3 vInkC;\n' + (bz ? buzzGLSL(bz) : '') + s.vertexShader.replace('#include <begin_vertex>', 'vInk=color.a;vInkC=color.rgb;'
        + (bz ? 'vInkC=mix(vInkC,vec3(' + bz.side.map(fx) + '),heroBuzz(position));' : '') + 'vec3 transformed=position+normal*(' + w.toFixed(5) + '*color.a);');
      s.fragmentShader = 'varying float vInk;varying vec3 vInkC;\n' + s.fragmentShader.replace('#include <map_fragment>', 'if(vInk<.2)discard;'
        + (fixed ? '' : 'float il=dot(vInkC,vec3(.3,.5,.2));diffuseColor.rgb=mix(vInkC,vec3(il),.25)*vec3(.40,.30,.33)*' + (expo / .76).toFixed(3) + '+vec3(.035,.02,.035);'));
    };
    m.customProgramCacheKey = () => 'hero_ink' + w.toFixed(5) + (fixed ? 'f' : 'v') + expo + (morph && json.buzz ? 'bz' : '');
    return m;
  };
  const inks = {};
  B.infl = null;
  const add = (o, m, shadow) => {
    const q = new T.SkinnedMesh(o.geometry, m); q.frustumCulled = false; q.castShadow = shadow; root.add(q); q.bind(skel, o.bindMatrix);
    if (o.geometry.morphAttributes.position) { if (!B.infl) B.infl = q.morphTargetInfluences; else q.morphTargetInfluences = B.infl; }
    B.meshes.push(q); return q;
  };
  let atlasTex = null; for (const o of meshes) if (o.material.map) { atlasTex = o.material.map; atlasTex.anisotropy = 4; break; }
  for (const o of meshes) {
    const c = o.material, n = c.name, morph = !!o.geometry.morphAttributes.position;
    let m;
    if (n === 'glint') m = new T.MeshBasicMaterial({ color: 0xffffff, skinning: true, morphTargets: morph, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    else {
      const L = LOOK[n] || LOOK.cloth;
      let map = null;
      if (c.map && (n === 'eye' || n === 'bib' || n === 'towel')) {
        map = c.map;
        if (n === 'eye') { map = c.map.clone(); map.needsUpdate = true; B.eyeMap = map; }      /* own copy: its offset is the gaze */
        map.encoding = opts.srgbOutput ? T.sRGBEncoding : T.LinearEncoding; map.anisotropy = 4;
      } else if (L.uv) map = whiteTex();      /* only there so the shader gets vUv */
      m = new T.MeshToonMaterial({ gradientMap: ramp(n in LOOK ? n : 'cloth', L.ramp), skinning: true, vertexColors: true, map, morphTargets: morph });
      m.color.setScalar(n === 'eye' ? Math.min(1, expo * 1.16) : expo);
      if (n === 'bib') { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; m.side = T.DoubleSide; }
      else if (n !== 'eye') m.side = T.DoubleSide;      /* open hems show their inside instead of holes */
      const bz = n === 'skin' && morph && json.buzz ? json.buzz : null;
      const det = n === 'skin' && morph && json.detail && atlasTex ? { d: json.detail, tex: atlasTex } : null;
      m.onBeforeCompile = patch(typeof L.tail === 'function' ? L.tail(json) : L.tail, opts.grain === false ? null : L.grain, bz, expo, L.p0, det);
      m.customProgramCacheKey = () => 'hero_' + (n in LOOK ? n : 'cloth') + (opts.grain === false ? 0 : 1) + (bz ? 'bz' + expo : '') + (det ? 'dt' : '');      /* three keys programs by onBeforeCompile source: without this every surface would share the first tail */
    }
    m.name = n; B.mats[n + (morph ? '_face' : '')] = m;
    const solid = n !== 'glint' && n !== 'eye' && n !== 'bib';
    add(o, m, opts.shadows === false ? false : solid);
    if (solid && w > 0) B.lines.push(add(o, inks[morph] || (inks[morph] = inkMat(morph)), false));
  }
  B.inks = inks;
  fitBody(B, meshes, src, json);
  if (opts.blob) { const g = new T.PlaneGeometry(.8, 1.0); g.rotateX(-Math.PI / 2); g.translate(0, .014, .02);
    B.blob = new T.Mesh(g, new T.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); B.blob.renderOrder = 1; root.add(B.blob); }
  /* morph targets by name */
  B.morph = {}; (json.morphs || []).forEach((k, i) => B.morph[k] = i);
  B.face = {}; (json.morphs || []).forEach(k => B.face[k] = 0); B.faceOver = null;
  B.anim = { t: 0, blinkAt: 1.5 + Math.random() * 2, blinkT: -1, dbl: false, gaze: [0, 0], gazeTo: [0, 0], gazeAt: 1, breath: 0, idle: 0, lineOn: true };
  /* spring bones */
  B.springs = (json.springs || []).filter(s => B[s.bone]).map(s => {
    const b = B[s.bone], tail = new T.Vector3().fromArray(s.tail);
    return Object.assign({}, s, { b, q0: b.quaternion.clone(), len: tail.length(), dir: tail.clone().normalize(), cur: null, prev: null });
  });
  /* hands: two curl bones for the four fingers and one for the thumb per hand. The bind pose is a relaxed half-open hand;
     json.hand gives the rotations that close it into a fist, fold the thumb over the fingers, or stand the thumb up */
  const jh = json.hand;
  B.hands = jh ? ['L', 'R'].filter(S => B['fing' + S] && B['fing2' + S] && B['thumb' + S]).map(S => {
    const f1 = B['fing' + S], f2 = B['fing2' + S], th = B['thumb' + S], ax = k => new T.Vector3().fromArray(jh[k][S].axis);
    return { S, f1, f2, th, q1: f1.quaternion.clone(), q2: f2.quaternion.clone(), q3: th.quaternion.clone(), curlAx: ax('curl'), fist: jh.fist.map(d => d * R),
      tfAx: ax('thumbFist'), tfAng: jh.thumbFist[S].deg * R, tuAx: ax('thumbUp'), tuAng: jh.thumbUp[S].deg * R, curl: 0, up: 0 };
  }) : [];
  return B;
}
/* Measurements the game's poseRun uses for exact ground contact and limb clearance, taken from the bind-pose vertices and skin weights exactly as
   game/3d/runner.js fitBody does (same formats): B.sole = lower outline of the shoe in foot-bone space, B.tp = torso radii round the spine
   (rings every 2.5 cm, 24 directions), B.fr = forearm + hand radius along the forearm [distance from the elbow, radius, ...], B.lw = calf + shoe half width.
   The belly and towel spring bones count as torso. */
function soleOf(z, y) {
  const n = z.length, a = new Float32Array(n); let lo = 0;
  for (let i = 1; i < n; i++) { a[i] = a[i - 1] + Math.hypot(z[i] - z[i - 1], y[i] - y[i - 1]); if (y[i] < y[lo] - 1e-5) lo = i; }
  return { z, y, a, n, ar: a[lo] - z[lo], fh: -y[lo] };
}
function fitBody(B, meshes, skel, json) {
  const P = json.P, nm = skel.bones.map(b => b.name), inv = {}, v = new T.Vector3(), PI2 = Math.PI * 2;
  nm.forEach((n, i) => inv[n] = skel.boneInverses[i]);
  const dy = .025, na = 24, y0 = P.hips[1] - .14 - P.spine[1], nb = Math.max(2, Math.ceil((P.armL[1] - .07 - P.spine[1] - y0) / dy) + 1), tr = new Float32Array(nb * na), pts = [], fd = [], seg = 6, W = {};
  let fmax = 0, wf = 0, wc = 0;
  for (const o of meshes) {
    const mn = o.material.name; if (mn === 'eye' || mn === 'glint' || mn === 'bib') continue;
    const q = o.geometry, p = q.attributes.position, si = q.attributes.skinIndex, sw = q.attributes.skinWeight; if (!si || !sw) continue;
    const wd = sw.normalized ? (sw.array instanceof Uint16Array ? 65535 : 255) : 1;
    for (let i = 0; i < p.count; i++) {
      for (const k in W) W[k] = 0;
      for (let k = 0; k < 4; k++) { const w = sw.array[i * 4 + k] / wd; if (w > 0) { const b = nm[si.array[i * 4 + k]]; W[b] = (W[b] || 0) + w; } }
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      for (const S of ['L', 'R']) {
        if ((W['foot' + S] || 0) >= .5) { v.set(x, y, z).applyMatrix4(inv['foot' + S]); pts.push([v.z, v.y]); wf = Math.max(wf, Math.abs(v.x)); }
        if ((W['shin' + S] || 0) >= .5) { v.set(x, y, z).applyMatrix4(inv['shin' + S]); if (v.y < -.08) wc = Math.max(wc, Math.abs(v.x)); }
        const wa = (W['fore' + S] || 0) + (W['hand' + S] || 0) + (W['fing' + S] || 0) + (W['fing2' + S] || 0) + (W['thumb' + S] || 0);
        if (wa >= .5) { v.set(x, y, z).applyMatrix4(inv['fore' + S]); fd.push(-v.y, Math.hypot(v.x, v.z)); fmax = Math.max(fmax, -v.y); }
      }
      if ((W.hips || 0) + (W.spine || 0) + (W.belly || 0) + (W.towel || 0) + (W.towel2 || 0) >= .6) {
        const b = Math.round((y - P.spine[1] - y0) / dy);
        if (b >= 0 && b < nb) { const dx = x - P.spine[0], dz = z - P.spine[2], k = Math.floor((Math.atan2(dz, dx) / PI2 + 1) % 1 * na + .5) % na; tr[b * na + k] = Math.max(tr[b * na + k], Math.hypot(dx, dz)); }
      }
    }
  }
  if (pts.length > 8) {
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const h = [];
    for (const c of pts) { while (h.length > 1) { const a = h[h.length - 2], b = h[h.length - 1]; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) <= 0) h.pop(); else break; } h.push(c); }
    const k = [h[0]]; for (let i = 1; i < h.length; i++) { const a = k[k.length - 1]; if (i === h.length - 1 || Math.hypot(h[i][0] - a[0], h[i][1] - a[1]) > .006) k.push(h[i]); }
    if (k.length > 1) B.sole = soleOf(k.map(c => c[0]), k.map(c => c[1]));
  }
  if (fd.length > 16) { const fr = []; for (let j = 0; j < seg; j++) { let r = 0, c = 0; for (let i = 0; i < fd.length; i += 2) { const t = Math.min(seg - 1, Math.max(0, Math.floor(fd[i] / fmax * seg))); if (t === j) { r += fd[i + 1]; c++; } } if (c) fr.push((j + .5) / seg * fmax, r / c * 1.1); } B.fr = fr; }
  let any = 0; for (let i = 0; i < tr.length; i++) if (tr[i]) any++;
  if (any > na * 2) {
    for (let b = 0; b < nb; b++) for (let it = 0; it < na; it++) for (let k = 0; k < na; k++) if (!tr[b * na + k]) tr[b * na + k] = Math.max(tr[b * na + (k + 1) % na], tr[b * na + (k + na - 1) % na]);
    for (let b = 1; b < nb; b++) for (let k = 0; k < na; k++) if (!tr[b * na + k]) tr[b * na + k] = tr[(b - 1) * na + k];
    B.tp = { y0, dy, nb, na, r: tr };
  }
  if (wf > 0 && wc > 0) B.lw = wf + wc;
}
/* compiles the hero's shader programs ahead of the first frame (about a dozen programs): call once after adding B.root to the scene */
export function warm(renderer, scene, camera) { if (renderer && renderer.compile) renderer.compile(scene, camera); }
export function setFace(B, f) { B.faceOver = f; }
export function setOutline(B, on) { B.anim.lineOn = on; for (const l of B.lines) l.visible = on; }
export function dispose(B) {
  for (const q of B.meshes) { if (q.parent) q.parent.remove(q); }
  for (const k in B.mats) B.mats[k].dispose();
  for (const k in B.inks) B.inks[k].dispose();
  if (B.eyeMap) B.eyeMap.dispose();
  if (B.blob) { B.root.remove(B.blob); B.blob.geometry.dispose(); B.blob.material.dispose(); }
  if (B.root.parent) B.root.parent.remove(B.root);
}
/* ---- per-frame life ---- */
const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), m1 = new T.Matrix4();
const e1 = new T.Euler(), qa = new T.Quaternion();
/* the character's own standing poses, as bone Euler angles in degrees [x, y, z]; z of the right side is mirrored by the caller */
const STAND = {
  /* 민재: weight on his left leg, left hand on the hip, chest up, head a little cocked */
  mj: { hips: [0, -4, 3.2], spine: [-4, 6, -4.5], head: [-2, -8, 3], armL: [8, 0, 34], foreL: [-56, 0, -76], handL: [-10, 30, -30], armR: [3, 0, -7], foreR: [-14, 0, 2],
    thighL: [0, 0, 1], shinL: [0, 0, 0], footL: [0, 0, 0], thighR: [-9, 0, -7], shinR: [17, 0, 0], footR: [-8, 0, 0] },
  /* 형님: easy stance, arms hanging beside the belly, leaning back a little */
  hy: { hips: [0, 3, -1.5], spine: [-4, -3, 2], head: [10, 5, -2.5], armL: [4, 0, 24], foreL: [-22, 0, -6], armR: [-6, 0, -30], foreR: [-84, -14, 0], handR: [0, 0, 0],
    thighL: [0, 0, 3], shinL: [2, 0, 0], footL: [-2, 0, 0], thighR: [0, 0, -3], shinR: [2, 0, 0], footR: [-2, 0, 0] },
  /* neutral stand used by the viewer turnarounds: arms 12 degrees out, elbows a little bent */
  rest: { armL: [2, 0, 8], foreL: [-12, 0, -2], armR: [2, 0, -8], foreR: [-12, 0, 2] } };
export const stands = STAND;
function standLayer(B, dt, st) {
  const a = B.anim, mode = st.mode || 'run', want = mode === 'idle' && st.stand !== false ? 1 : 0, set = mode === 'rest' ? STAND.rest : STAND[B.ch];
  a.idle = st.snap ? want : a.idle + (want - a.idle) * (1 - Math.exp(-dt * 6));
  const w = mode === 'rest' ? 1 : a.idle * a.idle * (3 - 2 * a.idle);
  if (w < .002 || !set) return;
  const br = Math.sin(a.breath), sw = Math.sin(a.t * .7);
  for (const n in set) {
    const b = B[n], v = set[n]; if (!b) continue;
    let x = v[0] * R, y = v[1] * R, z = v[2] * R;
    if (mode !== 'rest') {
      if (n === 'spine') { x -= br * .014; z += sw * .012; } else if (n === 'head') { x += br * .008; y += Math.sin(a.t * .43 + 1) * .1; }
      else if (n === 'armR' || n === 'armL') z += (n === 'armL' ? 1 : -1) * br * .012;
    }
    qa.setFromEuler(e1.set(x, y, z, 'XYZ')); b.quaternion.slerp(qa, w);
  }
  if (mode !== 'rest') { const base = B.len[0] + B.len[1] + B.len[2] + .03; B.hips.position.x += (.0 - B.hips.position.x) * w + (B.hy ? 0 : .018) * w; B.hips.position.y += (base - .004 + br * .002 - B.hips.position.y) * w; B.hips.position.z *= 1 - w;
    /* stand exactly on the ground: lift (or lower) the hips by the lowest point of the real sole outline under this stance */
    if (B.sole) { B.hips.updateMatrixWorld(true); let lo = 1e9; const s = B.sole;
      for (const f of [B.footL, B.footR]) for (let i = 0; i < s.n; i++) { v1.set(0, s.y[i], s.z[i]).applyMatrix4(f.matrixWorld); B.root.worldToLocal(v1); if (v1.y < lo) lo = v1.y; }
      if (lo < 1e8) B.hips.position.y -= lo * w; } }
}
/* breathing (under 1 degree) is the only thing added on top of the game's pose outside the idle stance */
function breathLayer(B, st) {
  const a = B.anim, mode = st.mode || 'run'; if (mode === 'rest' || (mode === 'idle' && a.idle > .5)) return;
  const br = Math.sin(a.breath) * (mode === 'run' ? .008 : .014), l = a.br || 0, r = B.spine.rotation;
  /* remove last frame's offset if the game did not re-pose the bone, then add the new one */
  r.x += (r.x === a.brX ? -l : 0) - br; a.br = -br; a.brX = r.x;
}
/* adds v to a bone angle on top of whatever the game set this frame (takes last frame's offset back out if the game did not re-pose the bone) */
function nudge(a, key, rot, ax, v) { const s = a[key] || (a[key] = { v: 0, r: NaN }); rot[ax] += (rot[ax] === s.r ? -s.v : 0) + v; s.v = v; s.r = rot[ax]; }
/* (final pass) the head is tipped FORWARD a little in the cheer: the game's poseCheer throws it back, which showed mostly chin and nostrils.
   the cheer gets a little of the character on top of the game's poseCheer: 형님 leans back and his head rocks with the laugh;
   민재 pumps his fists (elbows bend and straighten out of phase), chest up, chin up, head bouncing from side to side */
function cheerLayer(B, dt, st) {
  const a = B.anim, want = (st.mode || 'run') === 'cheer' ? 1 : 0; a.cheer = st.snap ? want : (a.cheer || 0) + (want - (a.cheer || 0)) * (1 - Math.exp(-dt * 7));
  const tk = B.hy ? ((st.mode || 'run') === 'tired' ? 1 : (st.mode || 'run') === 'run' ? (st.tired || 0) * .6 : 0) : 0; a.tiredK = st.snap ? tk : (a.tiredK || 0) + (tk - (a.tiredK || 0)) * (1 - Math.exp(-dt * 5));
  const w = a.cheer; if (w < .002 && !a.nHx && a.tiredK < .002) return;
  if (B.hy) { nudge(a, 'nHx', B.head.rotation, 'x', .14 * w + .16 * (a.tiredK || 0)); nudge(a, 'nHz', B.head.rotation, 'z', .075 * w * Math.sin(a.t * 6.3)); nudge(a, 'nSx', B.spine.rotation, 'x', -.045 * w); return; }
  const p = a.t * 7.5;
  nudge(a, 'nHx', B.head.rotation, 'x', .2 * w); nudge(a, 'nHz', B.head.rotation, 'z', .09 * w * Math.sin(a.t * 5.2)); nudge(a, 'nSx', B.spine.rotation, 'x', -.05 * w);
  nudge(a, 'nFL', B.foreL.rotation, 'x', -(.42 + .3 * Math.sin(p)) * w); nudge(a, 'nFR', B.foreR.rotation, 'x', -(.3 + .3 * Math.sin(p + 2.1)) * w);
}
/* Expressions after the six faces of the design sheets (mj_expr.png / hy_expr.png), as weights of the morph targets.
   The rest shape of the mesh (all weights 0) is the sheet's neutral closed-mouth smile.  setFace(B, 'pain') or setFace(B, FACES.laugh) holds one. */
export const FACES = {
  neutral: {},
  closed: { blink: 1 },                                              /* eyes closed */
  breath: { open: 1, effort: 1, squint: .3, browUp: .25 },           /* out of breath: mouth wide open, brows pinched up */
  grimace: { grit: 1, frown: 1, squint: .65 },                       /* tired: clenched teeth, brows down */
  laugh: { grin: 1, joy: 1, browUp: .8 },                            /* the finish: big open laugh, eyes shut into arcs */
  pain: { open: .62, wide: 1, effort: .9, browUp: 1 } };             /* pain / surprise: eyes wide, brows up, mouth open */
function faceLayer(B, dt, st) {
  if (!B.infl) return;
  const a = B.anim, f = B.face, mode = st.mode || 'run', tired = Math.min(1, Math.max(0, st.tired || 0)), k = st.snap ? 1 : 1 - Math.exp(-dt * 11), pant = .5 + .5 * Math.sin(a.breath);
  let tg;
  if (mode === 'cheer') tg = FACES.laugh;
  else if (mode === 'pain') tg = FACES.pain;
  else if (mode === 'tired') tg = { grit: .82 + .18 * pant, frown: 1, squint: .65 };
  else if (mode === 'sip') tg = { blink: .25, browUp: .3 };
  else if (mode === 'run') tg = { open: (.06 + .1 * pant) * (1 - tired) + tired * (.72 + .28 * pant), effort: tired, squint: .1 + .22 * tired, browUp: .25 * tired };      /* fresh: the calm smile, breathing through a slightly open mouth; worn out: the out-of-breath face */
  else if (mode === 'ready') tg = { squint: .2, frown: .25 };
  else tg = FACES.neutral;
  for (const n in f) f[n] += ((tg[n] || 0) - f[n]) * k;
  /* blink: every 2-5 s, 60 ms down, 90 ms up, sometimes twice; heavier lids when tired */
  a.blinkAt -= dt;
  if (a.blinkAt <= 0 && a.blinkT < 0 && st.blink !== false) { a.blinkT = 0; a.blinkAt = (a.dbl = !a.dbl && Math.random() < .22) ? .22 : 2 + Math.random() * 3; }
  let bl = 0;
  if (a.blinkT >= 0) { a.blinkT += dt; const t = a.blinkT; bl = t < .06 ? t / .06 : t < .15 ? 1 - (t - .06) / .09 : 0; if (t >= .15) a.blinkT = -1; }
  const o = typeof B.faceOver === 'string' ? FACES[B.faceOver] : B.faceOver, I = B.infl, M = B.morph, held = o && (o === FACES[B.faceOver] || Object.values(FACES).includes(o));
  const joy = f.joy || 0, blink = Math.max(f.blink || 0, bl * (1 - joy), mode === 'run' ? .3 * tired * (1 - bl) : 0);
  for (const n in f) if (M[n] != null) {
    let v = n === 'blink' ? blink : n === 'squint' || n === 'wide' ? f[n] * (1 - blink) * (1 - joy) : f[n];
    if (o) v = o[n] != null ? o[n] : held ? (n === 'blink' ? bl * (1 - (o.joy || 0)) : 0) : v;      /* a preset replaces the whole face (it still blinks); a plain object overrides only the targets it names */
    I[M[n]] = v;
  }
  /* eye darts: small quick gaze shifts, the iris texture slides under the lids */
  if (B.eyeMap) {
    a.gazeAt -= dt;
    if (a.gazeAt <= 0 && st.blink !== false) { a.gazeAt = .6 + Math.random() * 2.2; const c = Math.random() < .45; a.gazeTo = c ? [0, 0] : [(Math.random() - .5) * .05, (Math.random() - .5) * .018]; }
    /* look at the camera while it is in front of the face (the irises slide; small darts stay on top) */
    let cx = 0, cy = 0;
    if (st.camera && st.look !== false) { B.head.getWorldQuaternion(q1); v1.setFromMatrixPosition(st.camera.matrixWorld).sub(v2.setFromMatrixPosition(B.head.matrixWorld)).normalize().applyQuaternion(q1.invert());
      if (v1.z > .3) { cx = Math.max(-.034, Math.min(.034, v1.x * .07)); cy = Math.max(-.012, Math.min(.016, (v1.y + .08) * .05)); } }
    const g = st.gaze || [cx + a.gazeTo[0] * (cx || cy ? .4 : 1), cy + a.gazeTo[1] * (cx || cy ? .4 : 1)], kk = 1 - Math.exp(-dt * 30);
    a.gaze[0] += (g[0] - a.gaze[0]) * kk; a.gaze[1] += (g[1] - a.gaze[1]) * kk;
    B.eyeMap.offset.set(-a.gaze[0], a.gaze[1]);
  }
}
/* verlet spring bones, fixed 1/120 s substeps, soft angle limit (free up to 60% of max, then a tanh shoulder: nothing ever rides a hard stop) */
function springLayer(B, dt, st) {
  const sp = B.springs; if (!sp.length || dt <= 0) return;
  B.root.updateMatrixWorld(true);
  const wind = Math.min(st.speed || 0, 6), n = Math.max(1, Math.min(8, Math.ceil(dt * 120 - 1e-6))), h = dt / n, back = v3.set(0, 0, -1).transformDirection(B.root.matrixWorld).clone();
  for (const s of sp) {
    const b = s.b, par = b.parent;
    par.updateWorldMatrix(true, false);
    const o1 = v1.copy(b.position).applyMatrix4(par.matrixWorld).clone();
    par.matrixWorld.decompose(v2, q1, v3);
    const sc = v3.x, restDir = v2.copy(s.dir).applyQuaternion(s.q0).applyQuaternion(q1).clone(), L = s.len * sc;
    const rest1 = restDir.clone().multiplyScalar(L).add(o1);
    if (!(rest1.x + rest1.y + rest1.z < 1e9)) { s.cur = null; continue; }      /* the pose under us is not finite this frame: wait, never keep a NaN */
    if (!s.cur || dt > .2 || !(s.cur.distanceToSquared(rest1) <= 1)) { s.cur = rest1.clone(); s.prev = rest1.clone(); s.o = o1.clone(); }
    const o0 = s.o, mx = s.max * R, free = .6 * mx, gust = 1 + .25 * Math.sin(B.anim.t * 9 + s.len * 90);
    let dir = restDir;
    for (let it = 1; it <= n; it++) {
      const u = it / n, o = v1.copy(o0).lerp(o1, u), rest = v2.copy(restDir).multiplyScalar(L).add(o);      /* the anchor moves smoothly through the frame */
      const cur = s.cur, vel = cur.clone().sub(s.prev).multiplyScalar(Math.exp(-s.drag * h));
      const nxt = cur.clone().add(vel).addScaledVector(rest.sub(cur), s.stiff * h * h);
      nxt.y -= 9.8 * s.grav * h * h; nxt.addScaledVector(back, s.wind * wind * 1.5 * gust * h * h);
      dir = nxt.sub(o).normalize();
      const ang = dir.angleTo(restDir);
      if (ang > free) dir = restDir.clone().lerp(dir, (free + (mx - free) * Math.tanh((ang - free) / (mx - free))) / ang).normalize();
      s.prev.copy(cur); cur.copy(dir).multiplyScalar(L).add(o);
    }
    s.o.copy(o1);
    const dl = dir.clone().applyQuaternion(q1.clone().invert()), rl = s.dir.clone().applyQuaternion(s.q0);
    if (s.nrm) { const nn = v2.fromArray(s.nrm).normalize(), kk = dl.clone().sub(rl).dot(nn); if (kk < 0) dl.addScaledVector(nn, -kk).normalize(); }      /* cloth lying on the body never swings into it */
    b.quaternion.setFromUnitVectors(rl, dl).multiply(s.q0);
    b.updateMatrix();
  }
}
/* hands. curl 0 = relaxed open hand (as modelled), 1 = fist; up 0..1 = thumbs-up (on a fist).
   Defaults per mode: run loose fist, cheer fist, idle / rest / ready open; 민재's hip hand stays open, 형님 shows a thumb in his idle stance and both in the cheer.
   state.hands = 0..1 | {L, R} overrides the curl, state.thumbs = 0..1 | {L, R} the thumbs-up */
const CURL = { run: .78, cheer: 1, idle: .12, rest: 0, ready: .45, tired: .3, sip: .55 };
function handLayer(B, dt, st) {
  if (!B.hands.length) return;
  const mode = st.mode || 'run', k = st.snap ? 1 : 1 - Math.exp(-dt * 9), own = mode === 'idle' && st.stand !== false, pick = (o, S) => typeof o === 'number' ? o : o[S] || 0;
  for (const h of B.hands) {
    let up = st.thumbs != null ? pick(st.thumbs, h.S) : B.hy && (mode === 'cheer' || (own && h.S === 'R')) ? 1 : 0;
    let curl = st.hands != null ? pick(st.hands, h.S) : CURL[mode] != null ? CURL[mode] : .5;
    if (st.hands == null && own && !B.hy && h.S === 'L') curl = .3;       /* the hand on his hip */
    if (up > 0) curl = Math.max(curl, up);
    h.curl += (curl - h.curl) * k; h.up += (up - h.up) * k;
    const c = h.curl, u = h.up * h.up * (3 - 2 * h.up);
    h.f1.quaternion.copy(h.q1).multiply(q2.setFromAxisAngle(h.curlAx, h.fist[0] * c));
    h.f2.quaternion.copy(h.q2).multiply(q2.setFromAxisAngle(h.curlAx, h.fist[1] * c));
    h.th.quaternion.copy(h.q3).multiply(q2.setFromAxisAngle(h.tfAx, h.tfAng * c * (1 - u))).multiply(q1.setFromAxisAngle(h.tuAx, h.tuAng * u));
  }
}
const cp = new T.Vector3();
const GB = ['hips', 'spine', 'head', 'armL', 'armR', 'foreL', 'foreR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'];
export function update(B, dt, st = {}) {
  dt = Math.min(Math.max(dt || 0, 0), .1);
  /* the game's poseRun can return a non-finite pose on its very first frames: skip the frame (and restart the springs) instead of building on NaN */
  for (const n of GB) { const b = B[n]; if (b && !(Math.abs(b.quaternion.x + b.quaternion.y + b.quaternion.z + b.quaternion.w + b.position.y) < 1e6)) { for (const s of B.springs) s.cur = null; return false; } }
  const a = B.anim, mode = st.mode || 'run'; a.t += dt; a.breath += dt * 2 * Math.PI * (mode === 'run' ? 1.1 + .5 * (st.tired || 0) : mode === 'tired' ? 1.2 : .28);
  standLayer(B, dt, st); breathLayer(B, st); cheerLayer(B, dt, st); faceLayer(B, dt, st); handLayer(B, dt, st); springLayer(B, dt, st);
  /* outline LOD: beyond 8 m the line is thinner than a pixel on a phone, so the shell (half of the triangles) is skipped */
  if (st.camera && a.lineOn) { const far = cp.setFromMatrixPosition(st.camera.matrixWorld).distanceToSquared(v1.setFromMatrixPosition(B.root.matrixWorld)) > 64; if (far !== a.far) { a.far = far; for (const l of B.lines) l.visible = !far; } }
}
let BASE = 'models/', VER = '5';
export function setBase(dir, v) { BASE = dir; if (v != null) VER = String(v); }
const cache = {};
export function loadHero(dir, ch) {
  if (ch == null) { ch = dir; dir = BASE; }
  const Q = VER ? '?v=' + VER : '';
  return cache[dir + ch] || (cache[dir + ch] = Promise.all([new Promise((ok, no) => new T.GLTFLoader().load(dir + ch + '.glb' + Q, ok, null, no)), fetch(dir + ch + '.json' + Q).then(r => r.json())])
    .catch(e => { cache[dir + ch] = null; throw e; }));
}
