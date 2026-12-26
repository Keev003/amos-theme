/* AMOS start screen: an open-plan office after hours. A beige retro computer shows Amos on a white screen,
   a desk lamp is on, and down the aisle a few ceiling lights still burn. Now and then the ceiling lights
   switch on one row at a time, right to left, with a fluorescent flicker, and later switch off again. */
(function () {
  var intro = document.getElementById('AmosIntro');
  if (!intro || !window.THREE) return;
  var T = window.THREE;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var canvasHost = intro.querySelector('[data-ai-canvas]');
  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* Renderer */
  var renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch (e) { return window.amosIntroSkip && window.amosIntroSkip(); }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.physicallyCorrectLights = true;
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  canvasHost.appendChild(renderer.domElement);

  var NIGHT_BG = new T.Color(0x06090b), DAY_BG = new T.Color(0x8e969a);
  var scene = new T.Scene();
  scene.background = NIGHT_BG.clone();
  scene.fog = new T.FogExp2(NIGHT_BG.getHex(), 0.06);
  var camera = new T.PerspectiveCamera(45, 1, 0.05, 60);

  /* Procedural textures, so nothing has to be downloaded */
  function canvasTex(size, draw, repeat) {
    var c = document.createElement('canvas'); c.width = c.height = size;
    draw(c.getContext('2d'), size);
    var t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]);
    t.encoding = T.sRGBEncoding; t.anisotropy = 8;
    return t;
  }
  function noise(x, size, base, spread) {
    var img = x.createImageData(size, size), d = img.data;
    for (var i = 0; i < d.length; i += 4) { var n = (Math.random() - 0.5) * spread; d[i] = base[0] + n; d[i + 1] = base[1] + n; d[i + 2] = base[2] + n; d[i + 3] = 255; }
    x.putImageData(img, 0, 0);
  }
  var carpet = canvasTex(256, function (x, s) { noise(x, s, [118, 116, 110], 30); }, [26, 26]);
  var ceilTiles = canvasTex(256, function (x, s) {
    noise(x, s, [214, 214, 210], 8);
    x.strokeStyle = 'rgba(120,120,116,0.9)'; x.lineWidth = 3; x.strokeRect(0, 0, s, s);
    x.fillStyle = 'rgba(90,90,86,0.35)'; for (var i = 0; i < 260; i++) x.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }, [100, 100]);
  var wood = canvasTex(256, function (x, s) {
    x.fillStyle = '#d6c29b'; x.fillRect(0, 0, s, s);
    for (var i = 0; i < 90; i++) { x.strokeStyle = 'rgba(150,120,75,' + (0.05 + Math.random() * 0.12) + ')'; x.lineWidth = 1 + Math.random() * 2; x.beginPath(); var y = Math.random() * s; x.moveTo(0, y); x.bezierCurveTo(s * 0.3, y + rnd(-6, 6), s * 0.7, y + rnd(-6, 6), s, y + rnd(-3, 3)); x.stroke(); }
  }, [1, 1]);
  var fabric = canvasTex(128, function (x, s) { noise(x, s, [40, 42, 45], 22); }, [2, 2]);
  var deskGrain = canvasTex(256, function (x, s) { noise(x, s, [236, 234, 228], 6); }, [2, 2]);

  function mat(color, rough, metal, map) {
    return new T.MeshStandardMaterial({ color: color, roughness: rough, metalness: metal || 0, map: map || null });
  }
  var M = {
    floor: mat(0xffffff, 0.96, 0, carpet),
    ceiling: mat(0xffffff, 0.92, 0, ceilTiles),
    wall: mat(0xe6e3dc, 0.9),
    pillar: mat(0xeeece6, 0.85),
    wood: mat(0xffffff, 0.62, 0, wood),
    glass: new T.MeshStandardMaterial({ color: 0xdde6ea, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.42 }),
    alu: mat(0xb7bbbe, 0.35, 0.7),
    deskTop: mat(0xe3d3b0, 0.55, 0, wood),
    ourDesk: mat(0xffffff, 0.5, 0, deskGrain),
    lcd: mat(0x0a0b0c, 0.2, 0.3),
    plastic: mat(0x121315, 0.45),
    chair: mat(0x141619, 0.8, 0, fabric),
    metal: mat(0x2b2d2f, 0.4, 0.6),
    door: mat(0x5a3a26, 0.6),
    darkGlass: new T.MeshStandardMaterial({ color: 0x1c2428, roughness: 0.15, metalness: 0.4 })
  };

  var geoCache = {};
  function box(w, h, d, m, x, y, z, shadow, parent) {
    var k = w + '|' + h + '|' + d;
    var g = geoCache[k] || (geoCache[k] = new T.BoxGeometry(w, h, d));
    var o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = shadow !== false; o.receiveShadow = true;
    (parent || scene).add(o);
    return o;
  }

  /* Shape helpers for rounded, bevelled parts */
  function rr(w, h, r) {
    var s = new T.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  function slabGeo(w, h, depth, r, bevel, bendK, hole) {
    var shape = rr(w - 2 * bevel, h - 2 * bevel, Math.max(r - bevel, 0.001));
    if (hole) shape.holes.push(rr(hole[0], hole[1], hole[2]));
    var g = new T.ExtrudeGeometry(shape, { depth: Math.max(depth - 2 * bevel, 0.0005), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 8 });
    g.translate(0, 0, -Math.max(depth - 2 * bevel, 0.0005) / 2);
    if (bendK) { var p = g.attributes.position; for (var i = 0; i < p.count; i++) { var vx = p.getX(i); p.setZ(i, p.getZ(i) + bendK * vx * vx); } }
    g.computeVertexNormals();
    return g;
  }
  function mesh(geo, m) { var o = new T.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; return o; }
  function slab(w, h, depth, r, bevel, m, bendK, hole) { return mesh(slabGeo(w, h, depth, r, bevel, bendK, hole), m); }
  function cyl(rt, rb, h, m, seg) { return mesh(new T.CylinderGeometry(rt, rb, h, seg || 20), m); }
  function tube(pts, radius, m) { return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(function (p) { return new T.Vector3(p[0], p[1], p[2]); })), 32, radius, 10, false), m); }
  function put(o, parent, x, y, z, rx, ry, rz) { o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0); parent.add(o); return o; }

  /* ---------- The room ---------- */
  var floor = new T.Mesh(new T.PlaneGeometry(60, 60), M.floor);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  var ceil = new T.Mesh(new T.PlaneGeometry(60, 60), M.ceiling);
  ceil.rotation.x = Math.PI / 2; ceil.position.y = 2.75; scene.add(ceil);
  box(16.4, 2.75, 0.2, M.wall, 0, 1.375, -17.6, false);
  box(0.2, 2.75, 22, M.wall, -8.1, 1.375, -6.5, false);
  box(0.2, 2.75, 22, M.wall, 8.1, 1.375, -6.5, false);
  /* Back wall: a glass meeting room and a wooden door; a window at the end of the aisle */
  box(3.6, 1.9, 0.04, M.darkGlass, -3.4, 1.25, -17.45, false);
  [-5.2, -4, -2.8, -1.6].forEach(function (x) { box(0.05, 1.9, 0.07, M.alu, x, 1.25, -17.43, false); });
  box(0.9, 2.05, 0.05, M.door, 3.6, 1.03, -17.47, false);
  var windowMat = new T.MeshBasicMaterial({ color: 0x5f7f78, toneMapped: false, fog: false });
  var win = new T.Mesh(new T.PlaneGeometry(1.6, 1.3), windowMat); win.position.set(0.6, 1.45, -17.48); scene.add(win);
  box(1.7, 0.06, 0.1, M.alu, 0.6, 2.13, -17.45, false); box(1.7, 0.06, 0.1, M.alu, 0.6, 0.77, -17.45, false); box(0.05, 1.4, 0.1, M.alu, 0.6, 1.45, -17.45, false);
  [[-2.7, -3.6], [2.7, -3.6], [-2.7, -11], [2.7, -11]].forEach(function (p) { box(0.55, 2.75, 0.55, M.pillar, p[0], 1.375, p[1], false); });

  /* Ceiling: a grid of square light panels with vents between, plus round downlights by the walls */
  var PANELS = [];
  var panelGeo = new T.PlaneGeometry(0.6, 0.6), frameGeo = new T.BoxGeometry(0.66, 0.012, 0.66);
  var ventMat = mat(0x9a9c9a, 0.8);
  for (var pz = 1.8; pz >= -16.2; pz -= 1.8) {
    for (var px = -5.4; px <= 5.41; px += 1.8) {
      var pm = new T.MeshBasicMaterial({ color: 0x14171a, toneMapped: false });
      var p = new T.Mesh(panelGeo, pm); p.rotation.x = Math.PI / 2; p.position.set(px, 2.728, pz); scene.add(p);
      var fr = new T.Mesh(frameGeo, M.alu); fr.position.set(px, 2.742, pz); scene.add(fr);
      /* Down the middle aisle, far back, a few panels never went off: that is all the light there is */
      var night = Math.abs(px) < 0.1 && pz < -4 ? (pz < -9 ? 0.9 : 0.55) : 0;
      PANELS.push({ mesh: p, x: px, z: pz, night: night, level: 0 });
      if (Math.random() < 0.3) box(0.5, 0.01, 0.2, ventMat, px + 0.9, 2.744, pz + 0.9, false);
    }
  }
  var downGeo = new T.CircleGeometry(0.07, 20), downMat = new T.MeshBasicMaterial({ color: 0x1a1c1e, toneMapped: false });
  for (var dz = 1; dz > -17; dz -= 2.2) [-7.4, 7.4].forEach(function (x) { var d = new T.Mesh(downGeo, downMat); d.rotation.x = Math.PI / 2; d.position.set(x, 2.74, dz); scene.add(d); });

  /* Warm pools of light under the panels that stayed on */
  var aisleLights = [];
  [-6.2, -9.8, -13.4].forEach(function (z, i) {
    var l = new T.PointLight(0xffdcae, i === 0 ? 5 : 9, 7, 2); l.position.set(0, 2.55, z); scene.add(l); aisleLights.push(l);
  });
  /* The window at the end throws a cold green-grey light back down the aisle */
  var winLight = T.RectAreaLightUniformsLib ? (T.RectAreaLightUniformsLib.init(), new T.RectAreaLight(0x9ec4b4, 4, 1.6, 1.3)) : null;
  if (winLight) { winLight.position.set(0.6, 1.45, -17.4); winLight.lookAt(0.6, 1.2, 0); scene.add(winLight); }

  /* ---------- Cubicles: light wood below, frosted glass on top, aluminium frame ---------- */
  function partition(len, x, z, alongX) {
    var g = new T.Group();
    box(len, 0.95, 0.045, M.wood, 0, 0.475, 0, true, g);
    box(len - 0.06, 0.3, 0.012, M.glass, 0, 1.11, 0, false, g);
    box(len, 0.03, 0.06, M.alu, 0, 1.275, 0, false, g);
    box(len, 0.025, 0.055, M.alu, 0, 0.955, 0, false, g);
    box(0.035, 1.29, 0.06, M.alu, -len / 2, 0.645, 0, false, g);
    box(0.035, 1.29, 0.06, M.alu, len / 2, 0.645, 0, false, g);
    g.position.set(x, 0, z);
    if (!alongX) g.rotation.y = Math.PI / 2;
    scene.add(g);
    return g;
  }
  function simpleChair(x, z, rotY) {
    var g = new T.Group();
    box(0.5, 0.08, 0.48, M.chair, 0, 0.48, 0, true, g);
    var back = box(0.46, 0.62, 0.06, M.chair, 0, 0.88, 0.24, true, g); back.rotation.x = -0.12;
    box(0.2, 0.12, 0.07, M.chair, 0, 1.25, 0.28, true, g);
    box(0.05, 0.38, 0.05, M.metal, 0, 0.27, 0, true, g);
    for (var i = 0; i < 5; i++) { var a = (i / 5) * Math.PI * 2, leg = box(0.34, 0.035, 0.045, M.metal, Math.cos(a) * 0.17, 0.07, Math.sin(a) * 0.17, true, g); leg.rotation.y = -a; }
    g.position.set(x, 0, z); g.rotation.y = rotY || 0;
    scene.add(g);
  }
  function cell(x, z, opts) {
    opts = opts || {};
    partition(1.8, x, z - 0.45, true);
    if (opts.left !== false) partition(1.5, x - 0.9, z + 0.3, false);
    if (opts.right) partition(1.5, x + 0.9, z + 0.3, false);
    if (opts.ours) return;
    box(1.74, 0.03, 0.75, M.deskTop, x, 0.735, z);
    box(0.4, 0.62, 0.55, M.deskTop, x + 0.62, 0.31, z - 0.05);
    box(0.5, 0.31, 0.02, M.lcd, x - 0.05, 1.02, z - 0.25);
    box(0.04, 0.2, 0.04, M.metal, x - 0.05, 0.84, z - 0.27);
    if (Math.random() > 0.35) simpleChair(x + rnd(-0.25, 0.2), z + 0.7, Math.PI + rnd(-0.6, 0.6));
  }
  /* Our cubicle in the middle, others around it and back into the room */
  cell(0, 0, { ours: true, right: true });
  [-3.6, -1.8, 1.8, 3.6].forEach(function (x) { cell(x, 0, { right: x === 3.6 }); });
  for (var row = 1; row < 6; row++) {
    if (row === 3) continue;
    [-5.4, -3.6, -1.8, 1.8, 3.6, 5.4].forEach(function (x) { cell(x, -row * 2.6, { right: x === 5.4 || x === -1.8 }); });
  }

  /* ---------- Our desk ---------- */
  box(1.76, 0.035, 0.82, M.ourDesk, 0, 0.735, 0);
  box(0.03, 0.72, 0.76, M.ourDesk, -0.86, 0.36, 0);
  box(0.42, 0.6, 0.6, M.ourDesk, 0.62, 0.3, -0.06);
  var TOP = 0.7525;

  /* Materials from the reference photo: aged beige plastic, a mint pen pot, a cream cup */
  var B = {
    beige: mat(0xe4dccb, 0.55),
    beigeDark: mat(0xcfc6b2, 0.6),
    keycap: mat(0xe9e2d1, 0.5),
    keycapDark: mat(0xc9c1ad, 0.55),
    bezel: mat(0xddd4c1, 0.5),
    lampWhite: mat(0xf2f2f0, 0.35),
    lampGrey: mat(0x6e7174, 0.45, 0.2),
    mint: mat(0xa8d8bf, 0.4),
    cream: mat(0xf1e2b8, 0.3),
    mouse: mat(0x151617, 0.35, 0.1),
    pad: mat(0x6b4a30, 0.7),
    rubber: mat(0x0c0d0e, 0.7),
    frame: mat(0x17191b, 0.42, 0.1),
    cushion: mat(0x1d2023, 0.95, 0, fabric),
    chrome: mat(0x9aa0a6, 0.22, 1),
    mesh: new T.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.9, transparent: true, opacity: 0.93, side: T.DoubleSide })
  };

  /* CRT monitor: thick rounded bezel, a bulging back that tapers, a small swivel foot */
  var SC = { x: 0.06, y: 1.03, z: 0.0, w: 0.34, h: 0.26 };
  (function () {
    var g = new T.Group();
    put(slab(0.44, 0.38, 0.07, 0.035, 0.012, B.bezel, 0, [0.35, 0.27, 0.012]), g, 0, 0, -0.035);
    put(slab(0.37, 0.29, 0.03, 0.014, 0.004, B.rubber), g, 0, 0, -0.06);
    var hood = new T.BoxGeometry(0.42, 0.36, 0.32, 4, 4, 4), hp = hood.attributes.position;
    for (var i = 0; i < hp.count; i++) {
      var zz = hp.getZ(i), t = (zz + 0.16) / 0.32, k = 0.55 + 0.45 * t;
      hp.setX(i, hp.getX(i) * k); hp.setY(i, hp.getY(i) * k + (1 - k) * 0.03);
    }
    hood.computeVertexNormals();
    put(mesh(hood, B.beige), g, 0, 0, -0.23);
    put(slab(0.16, 0.06, 0.004, 0.01, 0, B.beigeDark), g, 0, -0.1, -0.395);
    for (var v = 0; v < 6; v++) put(new T.Mesh(new T.BoxGeometry(0.12, 0.004, 0.004), B.beigeDark), g, 0, 0.08 - v * 0.018, -0.385);
    put(slab(0.04, 0.015, 0.012, 0.004, 0.002, B.beigeDark), g, 0.17, -0.172, 0.004);
    var led = put(new T.Mesh(new T.CircleGeometry(0.003, 10), new T.MeshBasicMaterial({ color: 0x5dff8a, toneMapped: false })), g, 0.13, -0.172, 0.002);
    put(cyl(0.1, 0.11, 0.035, B.beige, 32), g, 0, -0.215, -0.15);
    put(cyl(0.05, 0.07, 0.03, B.beigeDark, 24), g, 0, -0.19, -0.15);
    g.position.set(SC.x, SC.y, SC.z);
    scene.add(g);
  })();

  /* The screen: white with the logo in green, slightly darker at the curved edges */
  var sc = document.createElement('canvas'); sc.width = 1020; sc.height = 780;
  var sx = sc.getContext('2d');
  function paintScreen(logo) {
    sx.fillStyle = '#f7f8ff'; sx.fillRect(0, 0, sc.width, sc.height);
    if (logo) {
      var w = sc.width * 0.52, h = (w * logo.height) / logo.width;
      sx.drawImage(logo, (sc.width - w) / 2, (sc.height - h) / 2, w, h);
    }
    var vg = sx.createRadialGradient(sc.width / 2, sc.height / 2, sc.height * 0.3, sc.width / 2, sc.height / 2, sc.width * 0.62);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(40,45,60,0.28)');
    sx.fillStyle = vg; sx.fillRect(0, 0, sc.width, sc.height);
    sx.fillStyle = 'rgba(0,0,0,0.035)'; for (var y = 0; y < sc.height; y += 4) sx.fillRect(0, y, sc.width, 1.5);
  }
  paintScreen(null);
  var screenTex = new T.CanvasTexture(sc); screenTex.encoding = T.sRGBEncoding; screenTex.anisotropy = 8;
  var screenMat = new T.MeshBasicMaterial({ map: screenTex, toneMapped: false });
  var screenGeo = new T.PlaneGeometry(SC.w, SC.h, 16, 12), sp = screenGeo.attributes.position;
  for (var si = 0; si < sp.count; si++) { var ux = sp.getX(si) / SC.w, uy = sp.getY(si) / SC.h; sp.setZ(si, 0.012 - 0.05 * (ux * ux + uy * uy)); }
  screenGeo.computeVertexNormals();
  var screen = new T.Mesh(screenGeo, screenMat);
  screen.position.set(SC.x, SC.y, SC.z - 0.02); scene.add(screen);
  var logoUrl = intro.getAttribute('data-logo');
  if (logoUrl) {
    var limg = new Image();
    limg.crossOrigin = 'anonymous';
    limg.onload = function () {
      var t = document.createElement('canvas'); t.width = limg.width; t.height = limg.height;
      var tx = t.getContext('2d'); tx.drawImage(limg, 0, 0);
      try {
        var px = tx.getImageData(0, 0, t.width, t.height), d = px.data;
        for (var i = 0; i < d.length; i += 4) {
          var a = d[i + 3] / 255, L = ((0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255) * a + (1 - a);
          var k = Math.min(1, Math.max(0, (0.93 - L) / 0.6));
          d[i] = 247 + (16 - 247) * k; d[i + 1] = 248 + (75 - 248) * k; d[i + 2] = 255 + (59 - 255) * k; d[i + 3] = 255;
        }
        tx.putImageData(px, 0, 0);
      } catch (e) {}
      paintScreen(t);
      screenTex.needsUpdate = true;
    };
    limg.src = logoUrl;
  }

  /* Keyboard: beige, full layout, the function and modifier keys a shade darker */
  (function () {
    var kb = new T.Group(), u = 0.0182;
    put(slab(0.46, 0.17, 0.028, 0.01, 0.006, B.beige), kb, 0, 0.012, 0, -Math.PI / 2);
    var capGeo = slabGeo(0.0158, 0.0158, 0.009, 0.0025, 0.002);
    var layout = [
      [0, [1, -1, 1, 1, 1, 1, -0.5, 1, 1, 1, 1, -0.5, 1, 1, 1, 1, -0.5, 1, 1, 1]],
      [1, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, -0.5, 1, 1, 1, -0.5, 1, 1, 1, 1]],
      [2, [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5, -0.5, 1, 1, 1, -0.5, 1, 1, 1, 1]],
      [3, [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25, -4, 1, 1, 1, 1]],
      [4, [2.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.75, -1.5, 1, -1.5, 1, 1, 1, 1]],
      [5, [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25, -0.5, 1, 1, 1, -0.5, 2, 1, 1]]
    ];
    var light = [], dark = [];
    layout.forEach(function (row) {
      var cx = -11.25 * u, rz = -0.062 + row[0] * u + (row[0] > 0 ? 0.35 * u : 0), n = 0;
      row[1].forEach(function (w) {
        if (w < 0) { cx += -w * u; return; }
        var isDark = row[0] === 0 || w > 1.2 || cx > 3.6 * u;
        (isDark ? dark : light).push([cx + (w * u) / 2, rz, (w * u - 0.0024) / 0.0158]);
        cx += w * u; n++;
      });
    });
    var q = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0)), m4 = new T.Matrix4();
    [[light, B.keycap], [dark, B.keycapDark]].forEach(function (set) {
      var keys = new T.InstancedMesh(capGeo, set[1], set[0].length);
      set[0].forEach(function (c, i) { m4.compose(new T.Vector3(c[0], 0.03, c[1]), q, new T.Vector3(c[2], 1, 1)); keys.setMatrixAt(i, m4); });
      keys.castShadow = true; keys.receiveShadow = true; kb.add(keys);
    });
    [0.13, 0.15, 0.17].forEach(function (x) { put(new T.Mesh(new T.CircleGeometry(0.002, 8), new T.MeshBasicMaterial({ color: 0x7dff9a, toneMapped: false })), kb, x, 0.0265, -0.074, -Math.PI / 2); });
    kb.position.set(0.04, TOP, 0.24); kb.rotation.set(0.05, -0.08, 0);
    scene.add(kb);
    put(tube([[0.04, TOP + 0.006, 0.15], [0.03, TOP + 0.004, 0.08], [0.08, TOP + 0.004, -0.05]], 0.0025, B.beigeDark), scene, 0, 0, 0);

    /* Black mouse on a brown clipboard-style pad */
    put(slab(0.22, 0.26, 0.006, 0.012, 0.002, B.pad), scene, 0.5, TOP + 0.003, 0.18, -Math.PI / 2, 0.25);
    var ms = new T.Group();
    var shell = put(mesh(new T.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), B.mouse), ms, 0, 0, 0);
    shell.scale.set(0.033, 0.024, 0.058);
    put(new T.Mesh(new T.BoxGeometry(0.0012, 0.004, 0.045), B.rubber), ms, 0, 0.021, -0.028);
    put(cyl(0.0065, 0.0065, 0.0045, B.rubber, 18), ms, 0, 0.02, -0.027, 0, 0, Math.PI / 2);
    ms.position.set(0.5, TOP + 0.006, 0.2); ms.rotation.y = -0.3;
    scene.add(ms);
    put(tube([[0.5, TOP + 0.015, 0.145], [0.47, TOP + 0.007, 0.06], [0.33, TOP + 0.005, -0.05], [0.2, TOP + 0.005, -0.2]], 0.002, B.rubber), scene, 0, 0, 0);

    /* Cup and saucer, a mint pen pot */
    put(cyl(0.065, 0.06, 0.008, B.cream, 32), scene, -0.24, TOP + 0.006, 0.16);
    put(cyl(0.038, 0.03, 0.06, B.cream, 28), scene, -0.24, TOP + 0.04, 0.16);
    put(mesh(new T.TorusGeometry(0.016, 0.004, 8, 16, Math.PI), B.cream), scene, -0.2, TOP + 0.045, 0.16, 0, 0, -Math.PI / 2);
    var coffee = put(new T.Mesh(new T.CircleGeometry(0.034, 24), mat(0xe9dcc0, 0.2)), scene, -0.24, TOP + 0.066, 0.16, -Math.PI / 2);
    put(slab(0.07, 0.07, 0.1, 0.008, 0.003, B.mint), scene, -0.4, TOP + 0.05, -0.08, -Math.PI / 2);
    [[0, 0.01, 0.15, 0x8fa2c8], [0.015, -0.01, 0.14, 0xe7d8a8], [-0.015, 0.005, 0.16, 0xd9d9de], [0.01, 0.02, 0.13, 0x9fb7a8]].forEach(function (pn) {
      put(cyl(0.004, 0.004, pn[2], mat(pn[3], 0.4), 8), scene, -0.4 + pn[0], TOP + 0.04 + pn[2] / 2, -0.08 + pn[1], rnd(-0.15, 0.15), 0, rnd(-0.15, 0.15));
    });
  })();

  /* Desk lamp: white base, upright arm, a long grey head reaching over the desk, lit underneath */
  var lampHead = new T.Vector3(-0.42, 1.2, 0.05);
  (function () {
    var g = new T.Group();
    put(slab(0.15, 0.26, 0.04, 0.025, 0.012, B.lampWhite), g, 0, 0.02, 0, -Math.PI / 2);
    for (var u = 0; u < 3; u++) put(slab(0.012, 0.006, 0.01, 0.002, 0.001, B.lampGrey), g, -0.03 + u * 0.02, 0.025, 0.131);
    put(slab(0.045, 0.06, 0.03, 0.01, 0.006, B.lampWhite), g, 0, 0.065, -0.09);
    var arm = put(slab(0.05, 0.42, 0.028, 0.012, 0.007, B.lampWhite), g, 0, 0.29, -0.1);
    put(new T.Mesh(new T.PlaneGeometry(0.03, 0.36), new T.MeshBasicMaterial({ color: 0xfffaf2, toneMapped: false })), g, 0, 0.29, -0.0855);
    var head = new T.Group();
    put(slab(0.5, 0.06, 0.024, 0.028, 0.008, B.lampGrey), head, 0.24, 0, 0, Math.PI / 2);
    put(new T.Mesh(new T.PlaneGeometry(0.42, 0.034), new T.MeshBasicMaterial({ color: 0xfff6e8, toneMapped: false })), head, 0.25, -0.0125, 0, Math.PI / 2);
    put(cyl(0.02, 0.02, 0.06, B.lampWhite, 16), head, 0, 0, 0, Math.PI / 2);
    head.position.set(0, 0.5, -0.1); head.rotation.z = -0.2;
    g.add(head);
    g.position.set(-0.66, TOP, -0.12); g.rotation.y = -0.5;
    scene.add(g);
  })();
  var lamp = new T.SpotLight(0xffeedd, 5, 3, 1.05, 0.9, 2);
  lamp.position.copy(lampHead); lamp.target.position.set(-0.2, TOP, 0.12);
  lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.0005; lamp.shadow.radius = 5;
  lamp.shadow.camera.near = 0.05; lamp.shadow.camera.far = 3;
  scene.add(lamp); scene.add(lamp.target);

  /* Office chair, seen from behind: mesh back, lumbar bar, spine, armrests, gas lift, five-star base */
  (function officeChair(x, z, rotY) {
    var g = new T.Group();
    for (var i = 0; i < 5; i++) {
      var leg = new T.Group();
      put(slab(0.3, 0.042, 0.036, 0.012, 0.006, B.frame), leg, 0.16, 0.095, 0, 0, 0, -0.1);
      put(cyl(0.014, 0.019, 0.03, B.frame, 14), leg, 0.31, 0.072, 0);
      put(cyl(0.004, 0.004, 0.05, B.chrome, 8), leg, 0.32, 0.03, 0, Math.PI / 2);
      put(cyl(0.027, 0.027, 0.013, B.rubber, 22), leg, 0.32, 0.028, 0.012, Math.PI / 2);
      put(cyl(0.027, 0.027, 0.013, B.rubber, 22), leg, 0.32, 0.028, -0.012, Math.PI / 2);
      leg.rotation.y = (i / 5) * Math.PI * 2 + 0.35;
      g.add(leg);
    }
    put(cyl(0.05, 0.055, 0.05, B.frame, 28), g, 0, 0.11, 0);
    put(cyl(0.03, 0.032, 0.13, B.frame, 24), g, 0, 0.19, 0);
    put(cyl(0.015, 0.015, 0.16, B.chrome, 20), g, 0, 0.3, 0);
    put(slab(0.2, 0.2, 0.05, 0.03, 0.01, B.frame), g, 0, 0.385, 0.02, -Math.PI / 2);
    put(slab(0.47, 0.45, 0.02, 0.07, 0.006, B.frame), g, 0, 0.415, 0, -Math.PI / 2);
    put(slab(0.5, 0.48, 0.07, 0.09, 0.028, B.cushion), g, 0, 0.455, -0.01, -Math.PI / 2);
    put(tube([[0, 0.4, 0.08], [0, 0.41, 0.2], [0, 0.46, 0.28], [0, 0.58, 0.3], [0, 0.66, 0.3]], 0.024, B.frame), g, 0, 0, 0);
    [-1, 1].forEach(function (s) {
      put(tube([[s * 0.17, 0.405, 0.11], [s * 0.245, 0.43, 0.1], [s * 0.262, 0.52, 0.07], [s * 0.262, 0.62, 0.05]], 0.015, B.frame), g, 0, 0, 0);
      put(slab(0.065, 0.25, 0.028, 0.03, 0.01, B.cushion), g, s * 0.262, 0.645, -0.01, -Math.PI / 2);
    });
    var back = new T.Group();
    put(slab(0.5, 0.56, 0.032, 0.1, 0.012, B.frame, -0.8, [0.43, 0.49, 0.07]), back, 0, 0, 0);
    put(slab(0.44, 0.5, 0.004, 0.075, 0, B.mesh, -0.8), back, 0, 0, -0.004);
    put(slab(0.42, 0.055, 0.026, 0.02, 0.008, B.frame, -0.8), back, 0, -0.085, 0.02);
    put(slab(0.07, 0.16, 0.03, 0.02, 0.008, B.frame), back, 0, -0.24, 0.02);
    put(slab(0.26, 0.1, 0.05, 0.04, 0.015, B.cushion), back, 0, 0.36, 0.01);
    back.position.set(0, 0.82, 0.3); back.rotation.x = 0.12;
    g.add(back);
    g.position.set(x, 0, z); g.rotation.y = rotY || 0;
    scene.add(g);
  })(-0.5, 0.72, 0.35);

  /* ---------- Light from the screen ---------- */
  var area = null;
  if (T.RectAreaLight && T.RectAreaLightUniformsLib) {
    area = new T.RectAreaLight(0xf2f5ff, 7, SC.w, SC.h);
    area.position.set(SC.x, SC.y, SC.z + 0.01); area.lookAt(SC.x, SC.y, 5); scene.add(area);
  }
  var spot = new T.SpotLight(0xeef3ff, 6, 10, 1.2, 1, 2);
  spot.position.set(SC.x, SC.y, SC.z + 0.05); spot.target.position.set(0, 0.4, 3);
  spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0006; spot.shadow.radius = 4;
  spot.shadow.camera.near = 0.05; spot.shadow.camera.far = 10;
  scene.add(spot); scene.add(spot.target);
  var gc = document.createElement('canvas'); gc.width = gc.height = 128;
  var gx = gc.getContext('2d'), grad = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0.5)'); grad.addColorStop(0.35, 'rgba(220,235,255,0.12)'); grad.addColorStop(1, 'rgba(220,235,255,0)');
  gx.fillStyle = grad; gx.fillRect(0, 0, 128, 128);
  var glow = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(gc), blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
  glow.position.set(SC.x, SC.y, SC.z + 0.06); glow.scale.set(1.4, 1.05, 1); scene.add(glow);

  /* ---------- Room light: a cold dim fill at night, the whole ceiling on when the lights come on ---------- */
  var hemi = new T.HemisphereLight(0x3a4a52, 0x0a0c0d, 0.12); scene.add(hemi);
  var roomLights = [];
  if (area) {
    [[-0.9, 1.8], [0.9, 1.8], [-0.9, 0], [0.9, 0], [0, -2.7], [-2.7, -1.8], [2.7, -1.8], [0, -6.3]].forEach(function (p) {
      var l = new T.RectAreaLight(0xf6f4ee, 0, 0.6, 0.6); l.position.set(p[0], 2.72, p[1]); l.lookAt(p[0], 0, p[1]); scene.add(l); roomLights.push(l);
    });
  }
  var NIGHT_HEMI_SKY = new T.Color(0x3a4a52), DAY_HEMI_SKY = new T.Color(0xf3f2ee);
  var NIGHT_HEMI_GND = new T.Color(0x0a0c0d), DAY_HEMI_GND = new T.Color(0x8c8678);
  var NIGHT_WIN = new T.Color(0x4f6e68), DAY_WIN = new T.Color(0xcfe2dc);
  var roomLevel = 0;
  function applyRoom() {
    var sum = 0;
    for (var i = 0; i < PANELS.length; i++) {
      var P = PANELS[i], n = P.night * (1 - roomLevel), v = Math.max(P.level, n), warm = P.level >= n ? 0 : 1;
      if (v < 0.02) P.mesh.material.color.setHex(0x14171a);
      else P.mesh.material.color.setRGB(0.08 + 0.92 * v, 0.08 + (0.9 - 0.08 * warm) * v, 0.09 + (0.86 - 0.26 * warm) * v);
      sum += P.level;
    }
    roomLevel = sum / PANELS.length;
    var k = roomLevel;
    hemi.intensity = 0.12 + 1.9 * k;
    hemi.color.copy(NIGHT_HEMI_SKY).lerp(DAY_HEMI_SKY, k);
    hemi.groundColor.copy(NIGHT_HEMI_GND).lerp(DAY_HEMI_GND, k);
    roomLights.forEach(function (l) { l.intensity = 14 * k; });
    scene.background.copy(NIGHT_BG).lerp(DAY_BG, k);
    scene.fog.color.copy(scene.background);
    scene.fog.density = 0.06 - 0.042 * k;
    windowMat.color.copy(NIGHT_WIN).lerp(DAY_WIN, k);
    renderer.toneMappingExposure = 1.2 - 0.25 * k;
  }
  applyRoom();
  renderer.shadowMap.needsUpdate = true;

  /* The light switching: column by column, right to left, each panel blinking a few times before it holds */
  var timers = [], cycleTimer = null;
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  var COLS = {};
  PANELS.forEach(function (P) { (COLS[P.x.toFixed(1)] = COLS[P.x.toFixed(1)] || []).push(P); });
  var ORDER = Object.keys(COLS).sort(function (a, b) { return parseFloat(b) - parseFloat(a); });
  function flick(P, to, at) {
    var t = at, n = to ? 1 + Math.floor(Math.random() * 3) : Math.floor(Math.random() * 2);
    for (var k = 0; k < n; k++) {
      later(function () { P.level = to ? rnd(0.5, 1) : rnd(0.3, 0.7); applyRoom(); }, t); t += rnd(40, 90);
      later(function () { P.level = to ? rnd(0, 0.15) : 0; applyRoom(); }, t); t += rnd(40, 110);
    }
    later(function () { P.level = to; applyRoom(); }, t);
    return t;
  }
  function sweep(to) {
    var at = 0, end = 0;
    ORDER.forEach(function (key) {
      COLS[key].forEach(function (P) { end = Math.max(end, flick(P, to, at + rnd(0, 120))); });
      at += rnd(120, 320);
    });
    var wait = to ? rnd(3000, 7000) : (Math.random() < 0.25 ? rnd(800, 1600) : rnd(2500, 6000));
    cycleTimer = setTimeout(function () { sweep(to ? 0 : 1); }, end + wait);
  }
  if (!reduce) cycleTimer = setTimeout(function () { sweep(1); }, rnd(2200, 3500));

  /* Camera framing that keeps the desk in view on any screen shape */
  var base = new T.Vector3(0.28, 1.52, 2.45), look = new T.Vector3(0.04, 1.02, -0.45);
  function resize() {
    var w = intro.clientWidth, h = intro.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = Math.max(42, (2 * Math.atan((2.0 / 5.0) / camera.aspect) * 180) / Math.PI);
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  /* Cursor: the view drifts a little; moving fast makes the screen stutter */
  var target = { x: 0, y: 0 }, cur = { x: 0, y: 0 }, dip = 1, lastMove = null;
  intro.addEventListener('pointermove', function (e) {
    target.x = (e.clientX / window.innerWidth - 0.5) * 2;
    target.y = (e.clientY / window.innerHeight - 0.5) * 2;
    var now = performance.now();
    if (lastMove && !reduce) {
      var speed = Math.hypot(e.clientX - lastMove.x, e.clientY - lastMove.y) / Math.max(now - lastMove.t, 1);
      if (Math.random() < Math.min(speed * 0.03, 0.25)) flicker();
    }
    lastMove = { x: e.clientX, y: e.clientY, t: now };
  });
  var flickering = false;
  function flicker() {
    if (flickering) return;
    flickering = true;
    var steps = [0.6, 1, 0.45, 1], i = 0;
    (function next() {
      if (i >= steps.length) { flickering = false; return; }
      dip = steps[i++];
      setTimeout(next, 35 + Math.random() * 80);
    })();
  }

  /* Enter: the camera moves into the screen until it is all white, then the shop appears */
  var entering = null;
  window.amosIntroEnter = function (done) {
    if (entering) return;
    entering = { t0: performance.now(), from: camera.position.clone(), done: done };
    dip = 1;
    if (reduce) done();
  };

  var ready = false, running = true;
  function frame(now) {
    if (!running) return;
    cur.x += (target.x - cur.x) * 0.04; cur.y += (target.y - cur.y) * 0.04;
    var bright = (0.97 + Math.sin(now / 900) * 0.015 + Math.sin(now / 137) * 0.008) * dip;
    if (area) area.intensity = 7 * bright;
    spot.intensity = 6 * bright;
    glow.material.opacity = 0.8 * bright * (1 - roomLevel * 0.6);
    screenMat.color.setScalar(0.85 + 0.15 * bright);
    if (entering && !reduce) {
      var p = Math.min((now - entering.t0) / 1300, 1), e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      camera.position.lerpVectors(entering.from, new T.Vector3(SC.x, SC.y, SC.z + 0.2), e);
      camera.lookAt(look.x + (SC.x - look.x) * e, look.y + (SC.y - look.y) * e, look.z + (SC.z - 0.3 - look.z) * e);
      if (p >= 1 && entering.done) { var d = entering.done; entering.done = null; d(); }
    } else if (!entering) {
      camera.position.set(base.x + cur.x * (reduce ? 0 : 0.16), base.y - cur.y * (reduce ? 0 : 0.07) + Math.sin(now / 2400) * 0.008, base.z);
      camera.lookAt(look);
    }
    renderer.render(scene, camera);
    if (!ready) { ready = true; intro.classList.add('is-ready'); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.amosIntroStop = function () {
    running = false;
    clearTimeout(cycleTimer); timers.forEach(clearTimeout);
    window.removeEventListener('resize', resize);
    renderer.dispose();
  };
  window.__amosIntro = { scene: scene, camera: camera, renderer: renderer, setRoom: function (v) { PANELS.forEach(function (P) { P.level = v; }); clearTimeout(cycleTimer); timers.forEach(clearTimeout); applyRoom(); }, base: base, look: look, lamp: lamp, hemi: hemi, roomLights: roomLights, aisleLights: aisleLights };
})();
