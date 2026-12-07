/* Hero 3D scene: a river of particles striped like the club kit, meandering like the
   wavy S in the crest, with the crest minted as a spinning coin above it.
   three.js r149 (global THREE). Falls back to a static crest if WebGL is unavailable. */
(function () {
  "use strict";
  var canvas = document.getElementById("scene");
  var hero = document.querySelector(".hero");
  if (!canvas || !hero) return;

  function fallback() { document.documentElement.classList.add("no-webgl"); }
  if (!window.THREE) return fallback();

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  } catch (e) { return fallback(); }
  if (!renderer.getContext()) return fallback();

  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var small = matchMedia("(max-width: 760px)").matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.6 : 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.setClearColor(0x030813, 1);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);

  /* ---------------- River of stripes ---------------- */
  var COLS = small ? 110 : 190, ROWS = small ? 90 : 150;
  var W = 40, D = 70;
  var count = COLS * ROWS;
  var pos = new Float32Array(count * 3), rnd = new Float32Array(count);
  var k = 0;
  for (var j = 0; j < ROWS; j++) {
    for (var i = 0; i < COLS; i++) {
      pos[k * 3] = (i / (COLS - 1) - 0.5) * W + (Math.random() - 0.5) * 0.08;
      pos[k * 3 + 1] = 0;
      pos[k * 3 + 2] = 8 - (j / (ROWS - 1)) * D;
      rnd[k] = Math.random();
      k++;
    }
  }
  var riverGeo = new THREE.BufferGeometry();
  riverGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  riverGeo.setAttribute("aRand", new THREE.BufferAttribute(rnd, 1));

  var riverMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, -6) },
      uMouseAmp: { value: 0 },
      uSize: { value: (small ? 46 : 58) * renderer.getPixelRatio() },
      uBlue: { value: new THREE.Color(0x2f6bff) },
      uYellow: { value: new THREE.Color(0xffe100) }
    },
    vertexShader: [
      "attribute float aRand;",
      "uniform float uTime; uniform vec2 uMouse; uniform float uMouseAmp; uniform float uSize;",
      "varying float vStripe; varying float vAlpha; varying float vH;",
      "void main(){",
      "  vec3 p = position;",
      "  float t = uTime;",
      // the meander: stripes bend left and right as they flow towards you, like the crest's S
      "  float bend = sin(p.z*0.11 + t*0.45)*2.6 + sin(p.z*0.045 - t*0.25)*1.8;",
      "  float sx = p.x + bend;",
      "  float h = sin(p.x*0.32 + t*0.9)*0.32 + sin(p.z*0.42 + t*1.25)*0.42 + sin((p.x - p.z)*0.18 - t*0.7)*0.38;",
      "  float d = distance(p.xz, uMouse);",
      "  h += sin(d*1.7 - t*5.0) * 0.55 * exp(-d*0.32) * uMouseAmp;",
      "  p.y = h - 2.4;",
      "  float s = fract(sx / 2.4);",
      "  vStripe = smoothstep(0.46, 0.5, s) * (1.0 - smoothstep(0.96, 1.0, s));",
      "  vH = h;",
      "  vec4 mv = modelViewMatrix * vec4(p, 1.0);",
      "  gl_PointSize = uSize * (0.55 + aRand*0.9) / -mv.z;",
      "  gl_Position = projectionMatrix * mv;",
      "  vAlpha = smoothstep(62.0, 10.0, -mv.z) * smoothstep(0.5, 3.0, -mv.z) * (0.55 + 0.45*sin(aRand*40.0 + t*2.0));",
      "}"
    ].join("\n"),
    fragmentShader: [
      "uniform vec3 uBlue; uniform vec3 uYellow;",
      "varying float vStripe; varying float vAlpha; varying float vH;",
      "void main(){",
      "  vec2 c = gl_PointCoord - 0.5; float r = length(c);",
      "  if (r > 0.5) discard;",
      "  float a = smoothstep(0.5, 0.05, r);",
      "  vec3 col = mix(uBlue, uYellow, vStripe) * (0.75 + vH*0.35);",
      "  gl_FragColor = vec4(col, a * vAlpha * mix(0.75, 0.9, vStripe));",
      "}"
    ].join("\n")
  });
  var river = new THREE.Points(riverGeo, riverMat);
  scene.add(river);

  /* ---------------- Dust / sparkles ---------------- */
  var SP = small ? 260 : 520;
  var sp = new Float32Array(SP * 3);
  for (var n = 0; n < SP; n++) {
    sp[n * 3] = (Math.random() - 0.5) * 30;
    sp[n * 3 + 1] = Math.random() * 12 - 2;
    sp[n * 3 + 2] = -Math.random() * 40 + 6;
  }
  var dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  var dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: 0xfff1a0, size: small ? 0.05 : 0.045, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  scene.add(dust);

  /* ---------------- The crest coin ---------------- */
  var coin = new THREE.Group();
  var R = 1.6, T = 0.24;
  var faceTex = new THREE.TextureLoader().load(canvas.getAttribute("data-face") || "assets/img/coin-face.jpg", function () { needsFrame = true; });
  faceTex.encoding = THREE.sRGBEncoding;
  faceTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  var faceMat = new THREE.MeshStandardMaterial({ map: faceTex, metalness: 0.15, roughness: 0.42 });
  var front = new THREE.Mesh(new THREE.CircleGeometry(R * 0.985, 128), faceMat);
  front.position.z = T / 2 + 0.001;
  var back = new THREE.Mesh(new THREE.CircleGeometry(R * 0.985, 128), faceMat);
  back.rotation.y = Math.PI; back.position.z = -T / 2 - 0.001;
  var gold = new THREE.MeshStandardMaterial({ color: 0xffd60a, metalness: 0.9, roughness: 0.26, emissive: 0x3a2a00, emissiveIntensity: 0.6 });
  var edge = new THREE.Mesh(new THREE.CylinderGeometry(R, R, T, 128, 1, true), gold);
  edge.rotation.x = Math.PI / 2;
  var bezelF = new THREE.Mesh(new THREE.TorusGeometry(R, 0.055, 18, 160), gold); bezelF.position.z = T / 2;
  var bezelB = bezelF.clone(); bezelB.position.z = -T / 2;
  coin.add(front, back, edge, bezelF, bezelB);

  // orbit rings
  var ringMat = new THREE.MeshBasicMaterial({ color: 0xffe100, transparent: true, opacity: 0.32 });
  var ring1 = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.008, 8, 200), ringMat);
  var ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.006, 8, 200), new THREE.MeshBasicMaterial({ color: 0x5b8cff, transparent: true, opacity: 0.4 }));
  var rings = new THREE.Group(); rings.add(ring1, ring2);
  ring1.rotation.set(1.2, 0.3, 0); ring2.rotation.set(1.35, -0.4, 0.4);
  // a bead travelling each ring
  var beadGeo = new THREE.SphereGeometry(0.05, 16, 16);
  var bead1 = new THREE.Mesh(beadGeo, new THREE.MeshBasicMaterial({ color: 0xffe100 }));
  var bead2 = new THREE.Mesh(beadGeo, new THREE.MeshBasicMaterial({ color: 0x8fb0ff }));
  ring1.add(bead1); ring2.add(bead2);

  var hero3d = new THREE.Group();
  hero3d.add(coin, rings);
  scene.add(hero3d);

  // glow sprite behind the coin
  var glowCanvas = document.createElement("canvas"); glowCanvas.width = glowCanvas.height = 128;
  var g = glowCanvas.getContext("2d"), grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(80,130,255,0.55)"); grd.addColorStop(0.5, "rgba(40,80,220,0.18)"); grd.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  var glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(glowCanvas), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.set(9, 9, 1); glow.position.z = -1.2;
  hero3d.add(glow);

  /* ---------------- Lights ---------------- */
  scene.add(new THREE.AmbientLight(0x8fa6ff, 0.55));
  var key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(3, 4, 6); scene.add(key);
  var warm = new THREE.PointLight(0xffe100, 2.2, 14); scene.add(warm);
  var cool = new THREE.PointLight(0x3d7bff, 2.6, 14); scene.add(cool);

  /* ---------------- Layout ---------------- */
  // Place the coin by screen position: right of the headline on wide screens,
  // in the space above the headline on portrait ones.
  var base = { x: 0, y: 0, s: 1 };
  var CAM_Y = 1.1, CAM_Z = 9, LOOK = new THREE.Vector3(0, 0.2, -6);
  var zPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  function layout() {
    var w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    var cx, cy, rpx;
    if (window.innerWidth / window.innerHeight > 1) {
      cx = w * 0.72; cy = Math.min(h, window.innerHeight) * 0.46;
      rpx = Math.min(window.innerHeight * 0.22, w * 0.14);
    } else {
      var eb = hero.querySelector(".eyebrow"), nav = document.querySelector(".nav");
      var top = eb ? eb.getBoundingClientRect().top - hero.getBoundingClientRect().top : h * 0.5;
      var navH = nav ? nav.offsetHeight : 76;
      cx = w / 2; cy = (navH + top) / 2;
      rpx = Math.max(56, Math.min(w * 0.26, (top - navH) * 0.36));
    }
    camera.position.set(0, CAM_Y, CAM_Z); camera.lookAt(LOOK); camera.updateMatrixWorld();
    ndc.set(cx / w * 2 - 1, -(cy / h * 2 - 1));
    ray.setFromCamera(ndc, camera);
    if (ray.ray.intersectPlane(zPlane, hit)) {
      base.x = hit.x; base.y = hit.y;
      var dist = camera.position.distanceTo(hit);
      var visH = 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      base.s = rpx / (R * (h / visH));
    }
    riverMat.uniforms.uSize.value = (small ? 46 : 58) * renderer.getPixelRatio() * Math.min(1.25, window.innerHeight / 800 + 0.2);
    needsFrame = true;
  }

  /* ---------------- Input ---------------- */
  var mouse = { x: 0, y: 0, tx: 0, ty: 0, active: 0 };
  var ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 2.4), hit = new THREE.Vector3(), ndc = new THREE.Vector2();
  function onMove(cx, cy) {
    var r = canvas.getBoundingClientRect();
    mouse.tx = ((cx - r.left) / r.width) * 2 - 1;
    mouse.ty = -(((cy - r.top) / r.height) * 2 - 1);
    ndc.set(mouse.tx, mouse.ty);
    ray.setFromCamera(ndc, camera);
    if (ray.ray.intersectPlane(plane, hit)) {
      riverMat.uniforms.uMouse.value.set(hit.x, hit.z);
      mouse.active = 1;
    }
  }
  window.addEventListener("pointermove", function (e) { onMove(e.clientX, e.clientY); }, { passive: true });
  hero.addEventListener("touchmove", function (e) { if (e.touches[0]) onMove(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });

  // device tilt on phones (only where no permission prompt is needed)
  if (small && window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission !== "function") {
    window.addEventListener("deviceorientation", function (e) {
      if (e.gamma == null) return;
      mouse.tx = Math.max(-1, Math.min(1, e.gamma / 30));
      mouse.ty = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
    }, { passive: true });
  }

  /* ---------------- Loop ---------------- */
  var visible = true, needsFrame = true, clock = new THREE.Clock(), t = 0, spin = 0;
  new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) clock.getDelta(); }, { threshold: 0 }).observe(hero);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) clock.getDelta(); });

  function scrollProgress() {
    var h = hero.offsetHeight || 1;
    return Math.min(1, Math.max(0, window.scrollY / h));
  }

  function frame() {
    requestAnimationFrame(frame);
    if (!visible || document.hidden) return;
    if (reduce && !needsFrame) return;
    needsFrame = false;

    var dt = Math.min(clock.getDelta(), 0.05);
    if (!reduce) t += dt;
    var sp = scrollProgress();

    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;
    riverMat.uniforms.uMouseAmp.value += ((mouse.active ? 1 : 0) - riverMat.uniforms.uMouseAmp.value) * 0.04;
    riverMat.uniforms.uTime.value = t;

    // coin: idle spin, follows the pointer, flips through as you scroll away
    spin += dt * (0.35 + sp * 2.2) * (reduce ? 0 : 1);
    coin.rotation.y = spin + mouse.x * 0.6;
    coin.rotation.x = -mouse.y * 0.35 + Math.sin(t * 0.7) * 0.06;
    rings.rotation.z = t * 0.12;
    ring1.rotation.z = t * 0.3; ring2.rotation.z = -t * 0.22;
    bead1.position.set(Math.cos(t * 1.1) * 2.35, Math.sin(t * 1.1) * 2.35, 0);
    bead2.position.set(Math.cos(-t * 0.8 + 2) * 2.75, Math.sin(-t * 0.8 + 2) * 2.75, 0);

    var s = base.s * (1 - sp * 0.35);
    hero3d.scale.setScalar(s);
    hero3d.position.set(base.x + mouse.x * 0.25, base.y + Math.sin(t * 1.2) * 0.1 + sp * 2.6, 0);

    warm.position.set(Math.sin(t * 0.8) * 4 + hero3d.position.x, 2.2, 3);
    cool.position.set(Math.cos(t * 0.6) * -4 + hero3d.position.x, -0.5, 3.5);

    dust.rotation.y = t * 0.02;
    dust.position.y = Math.sin(t * 0.3) * 0.2;

    // camera drifts with the pointer and dips towards the river on scroll
    camera.position.set(mouse.x * 0.6, CAM_Y + mouse.y * 0.3 - sp * 0.6, CAM_Z - sp * 1.5);
    camera.lookAt(LOOK.x, LOOK.y - sp * 1.4, LOOK.z);

    renderer.render(scene, camera);
  }

  window.addEventListener("resize", layout);
  window.addEventListener("scroll", function () { needsFrame = true; }, { passive: true });
  layout();
  requestAnimationFrame(frame);
  window.__severnScene = { renderer: renderer };
})();
