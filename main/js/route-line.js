/* 아이소메트릭 물류 라인 — 원료가 오는 길: 해외 생산공장 → 수출항 선적 → 바다 → 국내 항만 하역 · 통관 → 내륙 운송 → 제강사.
   제강 라인(steel-line.js)과 같은 카메라 각도 · 조명 · 재질을 써서 한 그림체로 보이게 한다.
   필요: three r147 + examples/js BufferGeometryUtils · RoomEnvironment, gsap
   RouteLine.mount(container, labelLayer, opts) → { focus(i), steps, scene, camDir, target, setView({ size, fx, fy }) } */
(function () {
  const PI = Math.PI;
  function hash(n) { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }
  function rng(seed) { let s = seed % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
  const ss = u => u * u * (3 - 2 * u);
  function track(keys, t) {
    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i], b = keys[i + 1];
      if (t >= a[0] && t <= b[0]) { const e = ss((t - a[0]) / (b[0] - a[0] || 1)); return a.slice(1).map((v, k) => v + (b[k + 1] - v) * e); }
    }
    return keys[keys.length - 1].slice(1);
  }

  function mount(container, labelLayer, opts = {}) {
    const lowPower = innerWidth < 760;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, lowPower ? 1.5 : 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.78;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new THREE.RoomEnvironment(), 0.06).texture;
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
    const camDir = new THREE.Vector3(1, 0.95, 1.15).normalize();
    const target = new THREE.Vector3();
    scene.add(new THREE.HemisphereLight(0xd6dde6, 0x0e1116, 0.25));
    const sun = new THREE.DirectionalLight(0xfff2e2, 1.4);
    sun.position.set(34, 58, 26); sun.target.position.set(4, 0, 0); scene.add(sun.target);
    sun.castShadow = true;
    sun.shadow.mapSize.set(lowPower ? 2048 : 4096, lowPower ? 2048 : 4096);
    Object.assign(sun.shadow.camera, { left: -66, right: 66, top: 46, bottom: -46, near: 1, far: 180 });
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    scene.add(sun);

    // ── 재질 (제강 라인과 같은 값)
    const defs = {
      concrete: [0x8A9198, 0.95, 0], concreteDk: [0x737A82, 0.95, 0], lane: [0xD8A12C, 0.8, 0], laneW: [0xC9CDD1, 0.8, 0],
      steel: [0x59636E, 0.5, 0.55], steelDk: [0x353B43, 0.55, 0.5], steelLt: [0x8D98A4, 0.42, 0.6],
      panel: [0x4A565E, 0.55, 0.45], yellow: [0xD7981F, 0.55, 0.2], black: [0x15171A, 0.7, 0.1],
      bag: [0xE2E4E1, 1, 0], house: [0x8B949C, 0.8, 0.2], blue: [0x3F5E7C, 0.55, 0.3], glass: [0x1C262E, 0.15, 0.7],
      refr: [0x6C4232, 0.9, 0], hullRed: [0x7A2E26, 0.6, 0.2], hull: [0x23272C, 0.55, 0.3], white: [0xD9DDE1, 0.6, 0.1],
      cRed: [0x8E3B2E, 0.6, 0.3], cBlue: [0x2F5378, 0.6, 0.3], cGreen: [0x3D6A4C, 0.6, 0.3], cOrange: [0xB8742E, 0.6, 0.3], cGray: [0x7C848C, 0.6, 0.3]
    };
    const MAT = {};
    function getMat(k) {
      if (MAT[k]) return MAT[k];
      if (k === 'glow') return MAT[k] = new THREE.MeshStandardMaterial({ color: 0x120400, emissive: 0xFF4A00, emissiveIntensity: 1.7, roughness: 1, metalness: 0, envMapIntensity: 0 });
      if (k === 'sea') return MAT[k] = new THREE.MeshStandardMaterial({ color: 0x1B3247, roughness: 0.22, metalness: 0.35, envMapIntensity: 0.6 });
      const d = defs[k];
      return MAT[k] = new THREE.MeshStandardMaterial({ color: d[0], roughness: d[1], metalness: d[2], envMapIntensity: 0.35 });
    }

    // ── 정적 지오메트리는 재질별로 합친다
    const _o = new THREE.Object3D(), _o2 = new THREE.Object3D();
    function Batch(parent) {
      let lists = {};
      function add(g, k, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
        _o.position.set(x, y, z); _o.rotation.set(rx, ry, rz); _o.scale.set(1, 1, 1); _o.updateMatrix();
        g.applyMatrix4(_o.matrix);
        if (g.index) g = g.toNonIndexed();
        Object.keys(g.attributes).forEach(a => { if (a !== 'position' && a !== 'normal' && a !== 'uv') g.deleteAttribute(a); });
        (lists[k] || (lists[k] = [])).push(g);
      }
      return {
        add,
        box: (w, h, d, k, x, y, z, rx, ry, rz) => add(new THREE.BoxGeometry(w, h, d), k, x, y, z, rx, ry, rz),
        cyl: (rt, rb, h, k, x, y, z, rx, ry, rz, s = 20) => add(new THREE.CylinderGeometry(rt, rb, h, s), k, x, y, z, rx, ry, rz),
        flush() {
          Object.keys(lists).forEach(k => {
            const mesh = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(lists[k]), getMat(k));
            mesh.castShadow = !['concrete', 'concreteDk', 'lane', 'laneW', 'sea'].includes(k); mesh.receiveShadow = true; parent.add(mesh);
          });
          lists = {};
        }
      };
    }
    function beam(b, k, a, c, t = 0.18) {
      const len = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), g = new THREE.BoxGeometry(t, t, len);
      _o2.position.set((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2); _o2.lookAt(c[0], c[1], c[2]); _o2.updateMatrix();
      g.applyMatrix4(_o2.matrix); b.add(g, k);
    }
    function jumboBag(b, x, z, s = 1, y = 0) {
      b.add(new THREE.CylinderGeometry(0.5 * s, 0.56 * s, 1.0 * s, 8), 'bag', x, y + 0.5 * s, z, 0, PI / 8);
      b.add(new THREE.ConeGeometry(0.5 * s, 0.22 * s, 8), 'bag', x, y + 1.1 * s, z, 0, PI / 8);
    }
    function shed(b, x, z, w, d, h, k = 'house', roof = 'panel') {
      b.box(w, h, d, k, x, h / 2, z);
      b.box(w + 0.3, 0.25, d + 0.3, roof, x, h + 0.12, z);
      for (let i = 0; i < Math.floor(w / 1.6); i++) b.box(0.9, 0.5, 0.04, 'glass', x - w / 2 + 0.9 + i * 1.6, h * 0.7, z + d / 2 + 0.02);
    }
    const CCOL = ['cRed', 'cBlue', 'cGreen', 'cOrange', 'cGray'];
    function containers(b, x, z, nx, nz, layers, seed) {
      const R = rng(seed);
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const n = 1 + Math.floor(R() * layers);
        for (let l = 0; l < n; l++) b.box(2.4, 0.95, 0.95, CCOL[Math.floor(R() * CCOL.length)], x + i * 2.55, 0.48 + l * 0.97, z + j * 1.0);
      }
    }
    function heap(parent, o) {
      const R = rng(o.seed), n = o.n;
      const im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.3, envMapIntensity: 0.4 }), n);
      const c = new THREE.Color();
      for (let i = 0; i < n; i++) {
        const a = R() * PI * 2, d = Math.sqrt(R()) * o.r, hm = o.h * Math.pow(1 - d / o.r, 1.1);
        _o.position.set(o.x + Math.cos(a) * d * (o.sx || 1), (o.y0 || 0) + hm * (0.5 + 0.5 * R()), o.z + Math.sin(a) * d);
        _o.rotation.set(R() * PI, R() * PI, R() * PI); const s = o.s * (0.6 + R() * 0.6); _o.scale.set(s, s * 0.8, s); _o.updateMatrix();
        im.setMatrixAt(i, _o.matrix);
        c.set(o.colors[Math.floor(R() * o.colors.length)]).multiplyScalar(0.8 + R() * 0.4); im.setColorAt(i, c);
      }
      im.castShadow = true; im.receiveShadow = true; parent.add(im);
      const core = new THREE.Mesh(new THREE.ConeGeometry(o.r * 0.92, o.h * 0.88, 14), new THREE.MeshStandardMaterial({ color: o.core, roughness: 1 }));
      core.scale.x = o.sx || 1; core.position.set(o.x, (o.y0 || 0) + o.h * 0.44, o.z); core.receiveShadow = true; parent.add(core);
    }

    const S = Batch(scene);
    // ── 바닥: 수출 쪽(A 공장 · B 항만) | 바다 | 국내 쪽(C 항만 · D 제강사)
    S.box(34, 0.6, 16, 'concrete', -25, -0.3, 0);
    S.box(34, 0.6, 16, 'concrete', 33, -0.3, 0);
    S.box(8, 0.6, 3, 'concreteDk', -4, -0.3, -3.6);   // 수출 부두
    S.box(8, 0.6, 3, 'concreteDk', 12, -0.3, -3.6);   // 국내 부두
    S.add(new THREE.BoxGeometry(24, 0.2, 16), 'sea', 4, -0.55, 0);
    // 도로
    S.box(34, 0.02, 0.14, 'lane', -25, 0.01, 4.6); S.box(34, 0.02, 0.14, 'lane', 33, 0.01, 4.6);
    for (let i = 0; i < 16; i++) { S.box(0.9, 0.02, 0.1, 'laneW', -40.5 + i * 2.1, 0.01, 6.2); S.box(0.9, 0.02, 0.1, 'laneW', 17.5 + i * 2.1, 0.01, 6.2); }

    // ═════════ A. 해외 생산공장 (x -42 ~ -26)
    shed(S, -36.5, -3.2, 9, 6, 5.2);
    S.box(4, 3, 4, 'panel', -31, 1.5, -4.5); S.box(4.3, 0.2, 4.3, 'steelDk', -31, 3.1, -4.5);
    S.cyl(0.55, 0.75, 12, 'steelLt', -40.2, 6, -5.6); S.cyl(0.62, 0.62, 0.5, 'cRed', -40.2, 11.2, -5.6);
    S.cyl(0.4, 0.5, 8, 'steelLt', -33.6, 4, -6.2);
    beam(S, 'steelDk', [-31, 3.2, -2.5], [-28, 4.4, 0.2], 0.5);           // 컨베이어
    beam(S, 'yellow', [-31, 3.0, -2.3], [-28, 4.2, 0.4], 0.12);
    heap(scene, { x: -27.4, z: 1.2, r: 2.4, h: 2.2, n: 160, s: 0.22, seed: 11, colors: [0x2B2A2A, 0x3A3633, 0x1C1C1D], core: 0x232120 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) jumboBag(S, -38 + i * 1.3, 2.4 + j * 1.3, 0.95);

    // ═════════ B. 수출항 (x -22 ~ -8)
    shed(S, -17.5, -4.6, 7, 5, 4, 'house', 'cBlue');
    containers(S, -22, 0.2, 3, 2, 3, 21);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) jumboBag(S, -12.6 + i * 1.3, 1.6 + j * 1.3, 0.95);
    // 선적기: 부두 위 탑 + 배 위로 뻗은 팔
    S.box(1.4, 6.5, 1.4, 'yellow', -4.5, 3.25, -4.4);
    beam(S, 'yellow', [-4.5, 6.4, -4.4], [-4.5, 5.4, 0.6], 0.55);
    S.cyl(0.25, 0.25, 1.2, 'steelDk', -4.5, 4.7, 0.6);
    beam(S, 'steelDk', [-8.5, 0.8, -4.4], [-4.5, 6.2, -4.4], 0.45);

    // ═════════ C. 국내 항만 (x 16 ~ 30) — 하역 크레인 · 통관
    [[9.6, -5], [9.6, -2.4], [14.4, -5], [14.4, -2.4]].forEach(([x, z]) => S.box(0.4, 7, 0.4, 'cRed', x, 3.5, z));
    S.box(5.4, 0.6, 0.5, 'cRed', 12, 7.1, -5); S.box(5.4, 0.6, 0.5, 'cRed', 12, 7.1, -2.4);
    beam(S, 'cRed', [12, 7.6, -6.5], [12, 7.6, 2.2], 0.6);
    shed(S, 22, -5, 5, 3.6, 3.2, 'white', 'blue');                     // 통관 · 사무동
    S.box(3, 0.08, 0.6, 'blue', 22, 2.2, -3.18);
    containers(S, 18.4, 0.0, 3, 2, 2, 37);
    for (let i = 0; i < 3; i++) jumboBag(S, 26 + i * 1.3, -1.6, 0.95);

    // ═════════ D. 제강사 (x 32 ~ 50)
    shed(S, 42, -3.4, 12, 7, 8, 'house', 'steelDk');
    S.box(12.3, 1.6, 3.6, 'panel', 42, 9, -3.4);
    S.cyl(0.6, 0.8, 14, 'steelLt', 47.2, 7, -6.4);
    S.box(2.4, 2.6, 0.1, 'glow', 39, 1.3, 0.13);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) jumboBag(S, 33.6 + i * 1.3, 1.6 + j * 1.3, 0.95);
    S.flush();
    const doorLight = new THREE.PointLight(0xFF6A1A, 3, 9, 2); doorLight.position.set(39, 1.4, 1.6); scene.add(doorLight);

    // ── 움직이는 것
    // 벌크선: 수출 부두(x -3) ↔ 국내 부두(x 12), 갈 때만 화물
    const ship = new THREE.Group(); scene.add(ship);
    const SB = Batch(ship);
    SB.box(9, 0.9, 2.4, 'hullRed', 0, -0.15, 0); SB.box(9, 0.9, 2.4, 'hull', 0, 0.75, 0);
    SB.add(new THREE.CylinderGeometry(1.2, 1.2, 1.8, 3, 1, false, 0, PI), 'hull', 4.5, 0.3, 0, 0, 0, PI / 2);
    SB.box(1.8, 1.8, 2.1, 'white', -3.4, 2.1, 0); SB.box(1.2, 0.6, 1.6, 'white', -3.6, 3.3, 0);
    SB.cyl(0.18, 0.18, 1.2, 'cRed', -3.9, 3.9, 0);
    for (let i = 0; i < 4; i++) SB.box(1.3, 0.12, 1.8, 'cGray', -1.5 + i * 1.6, 1.26, 0);
    SB.flush();
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.5, 1.5), new THREE.MeshStandardMaterial({ color: 0x2B2928, roughness: 1 }));
    cargo.position.set(0.9, 1.45, 0); cargo.castShadow = true; ship.add(cargo);
    ship.position.set(-3, 0, 0.2);
    // 트럭: 공장 → 수출항, 국내 항만 → 제강사
    function truck(col) {
      const g = new THREE.Group(), b = Batch(g);
      b.box(1.1, 1.0, 1.0, col, 1.5, 0.75, 0); b.box(0.5, 0.4, 0.9, 'glass', 1.85, 1.0, 0);
      b.box(2.4, 0.3, 1.0, 'steelDk', -0.3, 0.45, 0);
      [[1.4, 0.55], [1.4, -0.55], [-0.8, 0.55], [-0.8, -0.55], [0.1, 0.55], [0.1, -0.55]].forEach(([x, z]) => b.add(new THREE.CylinderGeometry(0.25, 0.25, 0.2, 12), 'black', x, 0.25, z, PI / 2));
      jumboBag(b, -0.8, 0, 0.7, 0.6); jumboBag(b, 0.2, 0, 0.7, 0.6);
      b.flush(); scene.add(g); return g;
    }
    const truckA = truck('cBlue'), truckD = truck('yellow');
    const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.9), getMat('steelDk')); trolley.castShadow = true; scene.add(trolley);
    const hoist = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1, 0.05), getMat('black')); scene.add(hoist);
    const grab = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.8), getMat('yellow')); grab.castShadow = true; scene.add(grab);

    // 연기
    const smokeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    const pointMats = [];
    function stream(n, color, size, extra) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const m = new THREE.PointsMaterial(Object.assign({ color, size, sizeAttenuation: false }, extra || {})); m.userData.base = size; pointMats.push(m);
      const p = new THREE.Points(g, m); p.frustumCulled = false; scene.add(p); return p;
    }
    const smokes = [[-40.2, 11.6, -5.6], [47.2, 14.2, -6.4], [-3.9, 4.6, 0]].map(() => stream(18, 0xC9CED4, 22, { map: smokeTex, transparent: true, opacity: 0.2, depthWrite: false }));
    const SMOKE_AT = [[-40.2, 11.6, -5.6], [47.2, 14.2, -6.4]];

    // ── 라벨 (제강 라인과 같은 st / in / out)
    const L = (labelLayer ? [
      { k: 'st', text: '생산공장', p: [-36.5, 6.2, -3.2], step: 1 },
      { k: 'in', text: '중국 · 러시아 · 중동 · 미국 · 유럽', p: [-27.4, 3.0, 1.2], step: 1 },
      { k: 'st', text: '수출항 선적', p: [-4.5, 7.4, -4.4], step: 2 },
      { k: 'in', text: '벌크선 · FCL 컨테이너', p: [-19, 3.4, 0.6], step: 2 },
      { k: 'st', text: '국내 항만 하역', p: [12, 8.4, -4], step: 3 },
      { k: 'in', text: '통관 · B/L · COO · COA', p: [22, 4.2, -5], step: 3 },
      { k: 'st', text: '내륙 운송', p: [26, 2.6, 5.4], step: 4 },
      { k: 'out', text: '제강사 · 합금사 납품', p: [42, 10.6, -3.4], step: 4 }
    ] : []).map(l => {
      const el = document.createElement('div');
      el.className = 'sl-label sl-' + l.k; el.textContent = l.text; el.dataset.step = l.step;
      labelLayer.appendChild(el);
      return Object.assign(l, { el, v: new THREE.Vector3(...l.p) });
    });

    // 단계: 0 전체 · 1 계약(생산공장) · 2 선적 · 3 하역 · 통관 · 4 납품
    const steps = [
      { t: [4, 0, 0], size: 50, fx: 0.62, fy: 0.56 },
      { t: [-33, 2, -1], size: 19 },
      { t: [-6, 2, -1], size: 22 },
      { t: [17, 2, -2], size: 20 },
      { t: [36, 2, -1], size: 22 }
    ];
    if (opts.view) steps[0] = opts.view;
    const cur = { tx: steps[0].t[0], ty: steps[0].t[1], tz: steps[0].t[2], size: steps[0].size, fx: steps[0].fx || 0.64, fy: steps[0].fy || 0.5 };
    let activeStep = 0;
    function focus(i) {
      activeStep = i; const s = steps[i], m = !opts.view && innerWidth < 760;
      gsap.to(cur, { tx: s.t[0], ty: s.t[1], tz: s.t[2], size: s.size * (m ? (i ? 1.5 : 1.3) : 1), fx: m ? 0.5 : (s.fx || 0.64), fy: m ? 0.42 : (s.fy || 0.5), duration: 1.4, ease: 'power3.inOut' });
      L.forEach(l => l.el.classList.toggle('dim', i > 0 && l.step !== i));
    }
    function project() {
      const w = container.clientWidth, h = container.clientHeight, W = cur.size * w / h;
      cam.left = -cur.fx * W; cam.right = (1 - cur.fx) * W; cam.top = cur.fy * cur.size; cam.bottom = -(1 - cur.fy) * cur.size;
      cam.updateProjectionMatrix();
    }
    let started = false;
    function resize() {
      const w = container.clientWidth, h = container.clientHeight;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
      if (started) { project(); renderer.render(scene, cam); }
    }
    addEventListener('resize', resize); resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(container);

    // 배 (28초): 수출 부두 대기 · 선적 → 항해 → 국내 부두 하역 → 빈 배로 복귀
    const shipKeys = [[0, -3], [0.2, -3], [0.45, 12], [0.68, 12], [0.92, -3], [1, -3]];
    const loadKeys = [[0, 0.1], [0.18, 1], [0.48, 1], [0.66, 0.1], [1, 0.1]];
    const grabKeys = [[0, 1.6, 2.6], [0.3, 1.6, 6.4], [0.5, -3.8, 6.4], [0.7, -3.8, 1.6], [0.85, -3.8, 6.4], [1, 1.6, 2.6]];
    const truckKeys = [[0, 0], [0.1, 0], [0.45, 1], [0.6, 1], [0.95, 0], [1, 0]];
    const clock = new THREE.Clock(), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, v = new THREE.Vector3();
    let visible = true; new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(container);
    function setPts(pts, fn) { const a = pts.geometry.attributes.position; for (let i = 0; i < a.count; i++) { fn(i, v); a.setXYZ(i, v.x, v.y, v.z); } a.needsUpdate = true; }

    (function loop() {
      requestAnimationFrame(loop);
      if (!visible) return;
      const t = reduce ? 6 : clock.getElapsedTime(), w = container.clientWidth, h = container.clientHeight;
      project();
      target.set(cur.tx, cur.ty, cur.tz);
      cam.position.copy(target).addScaledVector(camDir, 90); cam.lookAt(target);
      const zoomK = Math.min(2.2, Math.max(0.7, 22 / cur.size));
      pointMats.forEach(m => { m.size = m.userData.base * zoomK; });

      const st = (t % 28) / 28, sx = track(shipKeys, st)[0], fill = track(loadKeys, st)[0];
      ship.position.set(sx, Math.sin(t * 0.9) * 0.05, 0.2); ship.rotation.z = Math.sin(t * 0.7) * 0.01;
      cargo.scale.y = fill; cargo.position.y = 1.25 + 0.25 * fill; cargo.visible = fill > 0.12;
      // 하역 크레인: 배가 국내 부두에 있을 때 배 ↔ 부두를 오간다
      const atC = st > 0.45 && st < 0.68, gt = atC ? ((st - 0.45) / 0.23 * 3) % 1 : 0, gk = track(grabKeys, gt);
      trolley.position.set(12, 7.25, gk[0]); grab.position.set(12, gk[1] + 0.25, gk[0]);
      hoist.scale.y = 7 - gk[1] - 0.5; hoist.position.set(12, (7 + gk[1] + 0.5) / 2, gk[0]);
      const ta = ((t + 3) % 18) / 18, ka = track(truckKeys, ta)[0];
      truckA.position.set(-34 + ka * 22, 0, 5.4); truckA.rotation.y = ta > 0.5 ? PI : 0;
      const td = ((t + 9) % 18) / 18, kd = track(truckKeys, td)[0];
      truckD.position.set(19 + kd * 16, 0, 5.4); truckD.rotation.y = td > 0.5 ? PI : 0;
      SMOKE_AT.forEach((p, k) => setPts(smokes[k], (i, o) => { const u = ((t * 0.08 + i / 18) % 1); o.set(p[0] + Math.sin(i * 3.1 + t * 0.3) * u * 1.4, p[1] + u * 5, p[2] + Math.cos(i * 1.7) * u * 1.2); }));
      setPts(smokes[2], (i, o) => { const u = ((t * 0.12 + i / 18) % 1); o.set(sx - 3.9 - u * 1.6, 4.6 + u * 2.4, 0.2 + Math.cos(i * 1.7) * u * 0.6); });
      doorLight.intensity = 3 * (0.8 + Math.sin(t * 19) * 0.1 + Math.sin(t * 31) * 0.1);

      renderer.render(scene, cam); started = true;

      const mob = w < 760;
      L.forEach(l => {
        v.copy(l.v).project(cam);
        if (!l.half) l.half = l.el.offsetWidth / 2;
        const x = Math.min(w - l.half - 8, Math.max(l.half + 8, (v.x * 0.5 + 0.5) * w)), y = (-v.y * 0.5 + 0.5) * h;
        const hide = mob ? y > h * 0.56 : x - l.half < w * 0.36;
        l.el.style.opacity = hide ? '0' : ''; l.el.style.pointerEvents = hide ? 'none' : '';
        l.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
        l.el.style.visibility = (v.x < -1.1 || v.x > 1.1 || v.y < -1.1 || v.y > 1.1) ? 'hidden' : 'visible';
      });
    })();

    focus(0);
    return {
      focus, steps: steps.length, get active() { return activeStep; },
      scene, camDir, get target() { return [cur.tx, cur.ty, cur.tz]; },
      setView(o) { gsap.killTweensOf(cur); Object.assign(cur, o); }
    };
  }

  window.RouteLine = { mount };
})();
