// 3D-Szene der Login-Seite: Gebaeude und Tuersteher kommen als glb aus Blender (build/blender/make_login.py).
// Die Seite spricht dieses Modul ueber window.S3D an: pulse(), pass(), openDoor(), zoom().
import * as THREE from 'three';
import { GLTFLoader } from './GLTFLoader.js';

const cv = document.getElementById('gl');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let R;
try {
  R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
} catch (e) { R = null; }

if (R) {
  R.setPixelRatio(Math.min(devicePixelRatio, 2));
  R.outputEncoding = THREE.sRGBEncoding;
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const BG = 0x07080c;
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.FogExp2(0x0a0b11, 0.032);
  const cam = new THREE.PerspectiveCamera(46, 1, 0.1, 140);

  // Umgebung fuer Metall und Glanz: ein dunkler Raum mit farbigen Leuchtflaechen
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 12), new THREE.MeshBasicMaterial({ color: 0x07080c, side: THREE.BackSide })));
  [[0xff2a3d, -8, 3, 2, 3, 10], [0x9d4dff, 8, 3, 2, 3, 10], [0xdfe9ff, 0, 9, 3, 8, 3], [0x556070, 0, 2, 9, 12, 2]].forEach(([c, x, y, z, w, h]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.2) }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
  });
  scene.environment = new THREE.PMREMGenerator(R).fromScene(env, 0.04).texture;

  // Licht
  scene.add(new THREE.HemisphereLight(0x232a40, 0x040406, 0.28));
  const lamp = new THREE.PointLight(0xdfe9ff, 2.4, 11, 1.8); lamp.position.set(0, 1.9, 1.1); scene.add(lamp);
  const spot = (color, i, x, y, z, tx, ty, tz) => {
    const s = new THREE.SpotLight(color, i, 26, 0.75, 0.7, 1.4);
    s.position.set(x, y, z); s.target.position.set(tx, ty, tz); scene.add(s, s.target); return s;
  };
  const red = spot(0xff1d33, 5.5, -6.5, 3.6, 3.6, -1.6, 1.4, 5.4);
  const vio = spot(0x8f45ff, 5.0, 6.5, 3.6, 3.6, 1.6, 1.4, 5.4);
  const key = spot(0xcfdcff, 2.6, -2.6, 3.6, 9.0, 0, 1.8, 5.8); key.angle = 0.34; key.penumbra = 0.9;          // schwaches Frontlicht, damit die Gesichter lesbar bleiben
  const rimL = spot(0xff1d33, 4.2, -2.6, 2.8, 2.6, -2.1, 1.7, 5.4);    // Gegenlicht auf die Figuren
  const rimR = spot(0x8f45ff, 4.2, 2.6, 2.8, 2.6, 2.1, 1.7, 5.4);

  // Boden-Schatten unter den Figuren
  const sh = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const blob = () => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1), new THREE.MeshBasicMaterial({ map: sh, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.01; return m;
  };

  // Lichtkegel der Tuerlampe und Staub
  const cone = new THREE.Mesh(new THREE.ConeGeometry(3.2, 6.2, 48, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { o: { value: 0.16 } },
    vertexShader: 'varying float h;varying vec3 n;varying vec3 v;void main(){h=position.y/6.2+.5;n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
    fragmentShader: 'uniform float o;varying float h;varying vec3 n;varying vec3 v;void main(){float f=pow(abs(dot(n,v)),1.6);float a=o*f*(1.-h)*(1.-h);gl_FragColor=vec4(vec3(.82,.9,1.)*a,a);}' }));
  cone.position.set(0, 2.0 - 3.1, 0.9); scene.add(cone);
  const DN = 220, dp = new Float32Array(DN * 3), dv = [];
  for (let i = 0; i < DN; i++) {
    dp.set([(Math.random() - 0.5) * 14, Math.random() * 6, 2 + Math.random() * 8], i * 3); dv.push(0.05 + Math.random() * 0.12);
  }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xffb0c0, size: 0.07, map: dot, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(dust);

  // Licht im Gang hinter der Tuer, geht mit dem Oeffnen an
  const corrLight = new THREE.PointLight(0xff2a45, 0, 9, 1.6); corrLight.position.set(0, 2.0, -4.5); scene.add(corrLight);
  // Betonfleck-Textur: senkrechte Laufspuren und Flecken, damit die Fassade nicht wie ein glatter Quader wirkt
  const stain = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
    g.fillStyle = '#9a9a9c'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 90; i++) { const x = Math.random() * 512, w = 2 + Math.random() * 14, a = 0.05 + Math.random() * 0.12, y = Math.random() * 300, h = 90 + Math.random() * 360;
      const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.2, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x, y, w, h); }
    for (let i = 0; i < 28; i++) { const x = Math.random() * 512, y = Math.random() * 512, r = 20 + Math.random() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,255,255,${0.04 + Math.random() * 0.05})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let y = 0; y < 512; y += 64) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y, 512, 2); }   // Plattenfugen
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  })();

  // Modelle laden
  const ld = new GLTFLoader(), tl = new THREE.TextureLoader();
  const load = (u) => new Promise((res, rej) => ld.load(u, g => res(g.scene), undefined, rej));
  const P = {
    glassMats: [], door: null, doorGlow: null, doorGlowMat: null, chimneyLight: null,
    bouncers: {}, ready: false,
  };
  const base = new URL('.', import.meta.url).href;

  Promise.all([load(base + 'login_scene.glb'), load(base + 'man_alex.glb'), load(base + 'man_micha.glb')]).then(([sc, ba, bm]) => {
    sc.traverse(o => {
      if (o.isMesh) {
        o.material.envMapIntensity = 0.6;
        const n = o.material.name;
        if (n === 'glass_red' || n === 'glass_vio') { o.material.emissive = new THREE.Color(n === 'glass_red' ? 0xff1228 : 0x7a38ff); o.material.emissiveIntensity = 0.1; if (!P.glassMats.includes(o.material)) P.glassMats.push(o.material); }
        if (n === 'door_glow') { P.doorGlowMat = o.material; o.material.emissive = new THREE.Color(0xff1428); o.material.emissiveIntensity = 0; }
        const pbr = (pre, rx, ry, tint) => { const mk = (u, srgb) => { const t = tl.load(base + u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.encoding = THREE.sRGBEncoding; return t; }; const m = o.material.clone(); m.map = mk(pre + '_c.jpg', true); m.normalMap = mk(pre + '_n.jpg', false); m.roughnessMap = mk(pre + '_r.jpg', false); m.roughness = 1; m.metalness = 0; m.color.set(tint); m.normalScale.set(1, 1); o.material = m; };
        if (o.name === 'block') pbr('beton', 3.6, 9, 0x9a9ca2); else if (o.name === 'wing_l' || o.name === 'wing_r') pbr('beton', 2.4, 6, 0x6a6c72); else if (o.name === 'ground') pbr('asphalt', 70, 40, 0x55555a);
        if (n === 'asphalt') { o.material.envMapIntensity = 0.5; o.material.metalness = 0; }
      }
      if (o.name === 'door_leaf') P.door = o;
      if (o.name === 'door_glow') o.visible = false;   // ersetzt durch den Gang hinter der Tuer
    });
    sc.updateMatrixWorld(true);
    { let hd = null; sc.traverse(o => { if (o.name === 'door_handle') hd = o; }); if (hd && P.door) P.door.attach(hd); }   // Griff dreht mit der Tuer
    scene.add(sc);
    [['alex', ba, -1], ['micha', bm, 1]].forEach(([who, g, side]) => {
      const grp = new THREE.Group(); grp.add(g); grp.add(blob());
      g.traverse(o => { if (o.isMesh) { o.material.envMapIntensity = 0.5; if (o.material.name === 'Material_0') o.material.color.setScalar(who === 'micha' ? 0.4 : 0.75); if (o.material.name.startsWith('skin')) { const m = o.material; m.roughness = 0.62; m.envMapIntensity = 0.2; m.emissive = new THREE.Color(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = 0.24; const nt = tl.load(base + 'face_' + who + '_n.png'); nt.flipY = false; m.normalMap = nt; m.normalScale.set(0.18, 0.18); } } });
      scene.add(grp);
      let head = null; g.traverse(o => { if (o.name === 'head') head = o; });
      P.bouncers[who] = { grp, side, head, x0: 0, out: 0, tw: Math.random() * 6 };
    });
    P.ready = true; layout(); introT0 = performance.now(); document.body.classList.add('gl-ready');
  }).catch(e => { console.warn('3D-Szene nicht geladen', e); document.body.classList.add('nogl'); });

  // Layout: Hoch- und Querformat
  const CAM = { pos: new THREE.Vector3(), look: new THREE.Vector3(0, 3.4, 0), fov: 46 };
  function layout() {
    const w = innerWidth, h = innerHeight, a = w / h;
    R.setSize(w, h, false); cam.aspect = a;
    const ZB = a >= 1 ? 6.5 : 7.0; P.zb = ZB;   // Standort der Tuersteher: naeher an der Kamera, damit Gesichter lesbar sind
    if (a >= 1) { CAM.fov = 44; CAM.pos.set(0, 1.45, 9.8); CAM.look.set(0, 2.9, 0); }
    else { CAM.fov = 58; CAM.pos.set(0, 1.5, 11.0); CAM.look.set(0, 2.4, 0); }
    cam.fov = CAM.fov; cam.updateProjectionMatrix();
    const d = CAM.pos.z - ZB, hw = Math.tan(THREE.MathUtils.degToRad(CAM.fov / 2)) * d * a;
    const x = Math.min(2.15, hw * 0.66), s = THREE.MathUtils.clamp(x / 1.15, a >= 1 ? 0.85 : 0.72, 1.18);
    for (const k in P.bouncers) { const b = P.bouncers[k]; b.x0 = b.side * x; b.grp.scale.setScalar(s); b.s = s; }
  }
  addEventListener('resize', layout);

  let mx = 0, my = 0;
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });

  // Steuerung durch die Seite
  let pulseV = 0, doorK = 0, doorT0 = -1, zoomT0 = -1, passT0 = -1, introT0 = -1;
  const ease = k => 1 - Math.pow(1 - k, 3), easeIO = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  window.S3D = {
    P, pulse() { pulseV = 1; },
    talk(who, no) { const b = P.bouncers[who]; if (b) b.tk = { t0: performance.now(), no: !!no }; },
    type(n) { P.typeN = n; },
    stop() { alive = false; cancelAnimationFrame(rafId); try { R.dispose(); R.forceContextLoss(); } catch (e) {} },
    pass() { passT0 = performance.now(); },
    openDoor() { doorT0 = performance.now(); },
    zoom() { zoomT0 = performance.now(); },
  };

  // Sprechblasen und Schilder an die Figuren heften
  const el = id => document.getElementById(id);
  const v = new THREE.Vector3();
  function pin(anchor, p, dx = 0, dy = 0) {
    v.copy(p).project(cam);
    const x = (v.x * 0.5 + 0.5) * innerWidth + dx, y = (-v.y * 0.5 + 0.5) * innerHeight + dy;
    anchor.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  }
  function clampBub(a) {
    const b = a.firstElementChild; if (!b.classList.contains('on')) return;
    b.style.translate = '0 0'; const r = b.getBoundingClientRect(); let sx = 0;
    if (r.left < 10) sx = 10 - r.left; else if (r.right > innerWidth - 10) sx = innerWidth - 10 - r.right;
    b.style.translate = `${sx}px 0`;
  }

  const clock = new THREE.Clock(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  let alive = true, rafId = 0;
  function frame() {
    if (!alive) return;
    rafId = requestAnimationFrame(frame);
    const t = clock.getElapsedTime(), now = performance.now();
    pulseV *= 0.9;
    P.glassMats.forEach((m, i) => { m.emissiveIntensity = 0.1 + pulseV * 0.85 + (i % 2) * 0.02; });
    lamp.intensity = 2.4 + Math.sin(t * 7.3) * 0.03 + (Math.random() < 0.004 ? -1.2 : 0);

    // Tuer
    if (doorT0 > 0) { doorK = ease(Math.min(1, (now - doorT0) / 1500)); }
    if (P.door) P.door.rotation.y = -doorK * 1.75;
    corrLight.intensity = doorK * 3.2;
    if (P.doorGlowMat) P.doorGlowMat.emissiveIntensity = doorK * 1.3;

    // Figuren: atmen, Gewicht verlagern, beim Durchlassen zur Seite treten
    const pk = passT0 > 0 ? easeIO(Math.min(1, (now - passT0) / 1100)) : 0;
    for (const k in P.bouncers) {
      const b = P.bouncers[k], s = b.s || 1;
      b.ty = (b.ty || 0) + ((Math.min(5, P.typeN || 0) / 5) - (b.ty || 0)) * 0.06;   // beim Tippen zuwenden und naeher kommen
      let shake = 0, nod = 0, talkY = 0;
      if (b.tk) {
        const e = (now - b.tk.t0) / 1000, env = Math.exp(-e * (b.tk.no ? 3.2 : 1.2));
        if (e > 3) b.tk = null;
        else if (b.tk.no) shake = Math.sin(e * 16) * 0.16 * env;
        else { nod = Math.sin(e * 5.5) * 0.03 * env; talkY = Math.sin(e * 17) * 0.004 * env; }
      }
      b.grp.position.set(b.x0 * (1 + pk * 0.42), 0, (P.zb || 5.4) - pk * 0.9 + b.ty * 0.3);
      b.grp.rotation.y = -b.side * ((0.2 * (1 - 0.55 * b.ty)) + pk * 0.5) + Math.sin(t * 0.5 + b.tw) * 0.025 + shake + (reduce ? 0 : mx * 0.4);
      b.grp.children[0].scale.set(1, 1 + Math.sin(t * 1.5 + b.tw) * 0.004 + talkY, 1);
      b.grp.children[0].rotation.z = Math.sin(t * 0.7 + b.tw) * 0.006;
      b.grp.children[0].rotation.x = nod;
    }
    // Staub treibt langsam nach oben
    const pa = dg.attributes.position;
    for (let i = 0; i < DN; i++) { let y = pa.getY(i) + dv[i] * 0.016; if (y > 6.5) y = 0; pa.setY(i, y); pa.setX(i, pa.getX(i) + Math.sin(t * 0.3 + i) * 0.0008); }
    pa.needsUpdate = true;

    // Kamera: leichte Parallaxe, nach der Eingabe Fahrt durch die Tuer
    const zt = zoomT0 > 0 ? Math.min(1, (now - zoomT0) / 4300) : 0, zk = zt;
    const px = reduce ? 0 : -mx * 0.45, py = reduce ? 0 : -my * 0.25;
    const ik = reduce ? 1 : (introT0 < 0 ? 0 : ease(Math.min(1, (now - introT0) / 3200)));   // Kamerafahrt zu Beginn
    const a1 = easeIO(Math.min(1, zt / 0.5)), a2 = easeIO(Math.max(0, (zt - 0.42) / 0.58));
    tmp.set(CAM.pos.x + px * (1 - a1), CAM.pos.y + py * (1 - a1) + (1 - ik) * 0.35, CAM.pos.z + (1 - ik) * 2.6).lerp(tmp2.set(0, 1.5, 1.9), a1).lerp(tmp2.set(0, 1.55, -6.6), a2);
    cam.position.copy(tmp);
    tmp.set(CAM.look.x, CAM.look.y, CAM.look.z).lerp(tmp2.set(0, 1.5, -3), a1).lerp(tmp2.set(0, 1.45, -9), a2);
    cam.lookAt(tmp);
    cam.fov = CAM.fov + a1 * 4 + (1 - ik) * 5; cam.updateProjectionMatrix();
    R.toneMappingExposure = 1 + zk * 0.35;
    cone.material.uniforms.o.value = 0.16 + doorK * 0.08;

    // Bildschirmposition fuer Blasen und Schilder
    for (const k in P.bouncers) {
      const b = P.bouncers[k], s = b.s || 1;
      tmp.set(0, 2.2 * s, 0).add(b.grp.position); pin(el('a-' + k), tmp, 0, -6);
      tmp.set(0, 1.26 * s, 0.2).add(b.grp.position); pin(el('c-' + k), tmp, k === 'alex' ? 26 : -26, 0);
      clampBub(el('a-' + k));
    }
    R.render(scene, cam);
  }
  layout(); frame();
} else { document.body.classList.add('nogl'); }
