/* 아이소메트릭 물류 라인 — 원료가 오는 길: 해외 생산공장 → 수출항 선적 → 바다 → 국내 항만 하역 · 통관 → 내륙 운송 → 제강사.
   제강 라인(steel-line.js)과 같은 카메라 각도 · 조명 · 재질을 써서 한 그림체로 보이게 한다.
   필요: three r147 + examples/js BufferGeometryUtils · RoomEnvironment, gsap
   RouteLine.mount(container, labelLayer, opts) → { focus(i), steps, active, scene, camDir, target, setView({ size, fx, fy }) } */
(function () {
  const PI = Math.PI;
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

    // ── 재질 (제강 라인과 같은 값 + 물류용 몇 가지)
    const defs = {
      concrete: [0x8A9198, 0.95, 0], concreteDk: [0x737A82, 0.95, 0], asphalt: [0x5A6068, 0.95, 0], lane: [0xD8A12C, 0.8, 0], laneW: [0xC9CDD1, 0.8, 0],
      steel: [0x59636E, 0.5, 0.55], steelDk: [0x353B43, 0.55, 0.5], steelLt: [0x8D98A4, 0.42, 0.6], pipe: [0x808B96, 0.38, 0.7],
      panel: [0x4A565E, 0.55, 0.45], yellow: [0xD7981F, 0.55, 0.2], black: [0x15171A, 0.7, 0.1], rubber: [0x24272B, 0.85, 0],
      bag: [0xE2E4E1, 1, 0], bagDk: [0x2C2E32, 1, 0], house: [0x8B949C, 0.8, 0.2], houseLt: [0xB7BDC3, 0.8, 0.1], blue: [0x3F5E7C, 0.55, 0.3], glass: [0x1C262E, 0.15, 0.7],
      refr: [0x6C4232, 0.9, 0], hullRed: [0x7A2E26, 0.6, 0.2], hull: [0x23272C, 0.55, 0.3], deck: [0x5B4A3E, 0.8, 0.1], white: [0xD9DDE1, 0.6, 0.1],
      orange: [0xD9661F, 0.6, 0.1], green: [0x3F6B47, 0.9, 0], pallet: [0x9C7B55, 0.9, 0], red: [0xA33A2E, 0.6, 0.2]
    };
    // 컨테이너 골판 무늬(밝은 · 어두운 세로 줄)를 색에 곱한다
    const ribTex = (() => {
      const c = document.createElement('canvas'); c.width = 64; c.height = 8; const x = c.getContext('2d');
      for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#c8c8c8' : '#ffffff'; x.fillRect(i * 4, 0, 4, 8); }
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
    })();
    const CDEF = { cRed: 0x8E3B2E, cBlue: 0x2F5378, cGreen: 0x3D6A4C, cOrange: 0xB8742E, cGray: 0x7C848C, cWhite: 0xB9BEC3 };
    const MAT = {};
    function getMat(k) {
      if (MAT[k]) return MAT[k];
      if (k === 'glow') return MAT[k] = new THREE.MeshStandardMaterial({ color: 0x120400, emissive: 0xFF4A00, emissiveIntensity: 1.7, roughness: 1, metalness: 0, envMapIntensity: 0 });
      if (k === 'lamp') return MAT[k] = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xFFE2A8, emissiveIntensity: 0.9, roughness: 1 });
      if (k === 'sea') return MAT[k] = new THREE.MeshStandardMaterial({ color: 0x1B3247, roughness: 0.22, metalness: 0.35, envMapIntensity: 0.6 });
      if (CDEF[k]) return MAT[k] = new THREE.MeshStandardMaterial({ color: CDEF[k], map: ribTex, roughness: 0.6, metalness: 0.3, envMapIntensity: 0.35 });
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
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        (lists[k] || (lists[k] = [])).push(g);
      }
      return {
        add,
        box: (w, h, d, k, x, y, z, rx, ry, rz) => add(new THREE.BoxGeometry(w, h, d), k, x, y, z, rx, ry, rz),
        cyl: (rt, rb, h, k, x, y, z, rx, ry, rz, s = 20) => add(new THREE.CylinderGeometry(rt, rb, h, s), k, x, y, z, rx, ry, rz),
        torus: (r, t, k, x, y, z, rx, ry, rz) => add(new THREE.TorusGeometry(r, t, 6, 24), k, x, y, z, rx, ry, rz),
        flush() {
          Object.keys(lists).forEach(k => {
            const mesh = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(lists[k]), getMat(k));
            mesh.castShadow = !['concrete', 'concreteDk', 'asphalt', 'lane', 'laneW', 'sea'].includes(k); mesh.receiveShadow = true; parent.add(mesh);
          });
          lists = {};
        }
      };
    }
    function beam(b, k, a, c, t = 0.18, t2) {
      const len = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), g = new THREE.BoxGeometry(t, t2 || t, len);
      _o2.position.set((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2); _o2.lookAt(c[0], c[1], c[2]); _o2.updateMatrix();
      g.applyMatrix4(_o2.matrix); b.add(g, k);
    }
    function jumboBag(b, x, z, s = 1, y = 0, k = 'bag') {
      b.add(new THREE.CylinderGeometry(0.5 * s, 0.56 * s, 1.0 * s, 8), k, x, y + 0.5 * s, z, 0, PI / 8);
      b.add(new THREE.ConeGeometry(0.5 * s, 0.22 * s, 8), k, x, y + 1.1 * s, z, 0, PI / 8);
    }
    function bagsOnPallets(b, x, z, nx, nz, k = 'bag') {
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        b.box(1.1, 0.14, 1.1, 'pallet', x + i * 1.3, 0.07, z + j * 1.3); jumboBag(b, x + i * 1.3, z + j * 1.3, 0.9, 0.14, k);
      }
    }
    // 박공지붕 건물: 벽 + 삼각 지붕 + 창 띠 + 셔터
    function gable(b, x, z, w, d, h, rise, wall = 'house', roof = 'panel', o = {}) {
      b.box(w, h, d, wall, x, h / 2, z);
      const sh = new THREE.Shape(); sh.moveTo(-d / 2 - 0.2, 0); sh.lineTo(d / 2 + 0.2, 0); sh.lineTo(0, rise); sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, { depth: w + 0.3, bevelEnabled: false }); g.translate(0, 0, -(w + 0.3) / 2); g.rotateY(PI / 2);
      b.add(g, roof, x, h, z);
      const n = Math.floor(w / 1.5);
      for (let i = 0; i < n; i++) b.box(0.8, 0.45, 0.04, 'glass', x - w / 2 + 0.95 + i * (w - 1.2) / Math.max(1, n - 1), h * 0.72, z + d / 2 + 0.02);
      (o.doors || []).forEach(dx => { b.box(1.4, Math.min(2.2, h * 0.55), 0.06, 'steelDk', x + dx, Math.min(2.2, h * 0.55) / 2, z + d / 2 + 0.03); });
    }
    // 톱날 지붕 공장
    function sawShed(b, x, z, w, d, h, n, wall = 'house') {
      b.box(w, h, d, wall, x, h / 2, z);
      const sw = w / n;
      for (let i = 0; i < n; i++) {
        const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(sw, 0); sh.lineTo(sw, 1.1); sh.closePath();
        const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2);
        b.add(g, 'panel', x - w / 2 + i * sw, h, z);
        b.box(0.04, 0.8, d - 0.4, 'glass', x - w / 2 + (i + 1) * sw - 0.02, h + 0.55, z);
      }
      for (let i = 0; i < Math.floor(w / 1.4); i++) b.box(0.7, 0.4, 0.04, 'glass', x - w / 2 + 0.8 + i * 1.4, h * 0.7, z + d / 2 + 0.02);
    }
    function chimney(b, x, z, h, r = 0.55) {
      b.cyl(r * 0.8, r, h, 'steelLt', x, h / 2, z);
      [0.62, 0.84].forEach(f => b.cyl(r * 0.84 + 0.03, r * 0.84 + 0.03, h * 0.07, 'red', x, h * f, z));
      b.cyl(r * 0.85, r * 0.85, 0.2, 'black', x, h + 0.05, z);
    }
    function silo(b, x, z, r, h) {
      b.cyl(r, r, h, 'houseLt', x, 1.2 + h / 2, z); b.add(new THREE.ConeGeometry(r, 0.7, 20), 'houseLt', x, 1.2 + h + 0.35, z);
      b.add(new THREE.ConeGeometry(r, 0.9, 20), 'steel', x, 0.75, z, PI);
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, c]) => b.box(0.12, 1.2, 0.12, 'steelDk', x + a * r * 0.65, 0.6, z + c * r * 0.65));
    }
    // 컨베이어 갤러리: 덮개 통로 + 받침 기둥
    function gallery(b, a, c, w = 0.7) {
      beam(b, 'houseLt', a, c, w, w * 0.8);
      const n = Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[2] - a[2]) / 3));
      for (let i = 1; i < n; i++) { const u = i / n, x = a[0] + (c[0] - a[0]) * u, y = a[1] + (c[1] - a[1]) * u, z = a[2] + (c[2] - a[2]) * u; b.box(0.16, y, 0.16, 'steelDk', x, y / 2, z); }
    }
    function lightPole(b, x, z, h = 4.2) { b.cyl(0.06, 0.08, h, 'steel', x, h / 2, z); b.box(0.5, 0.12, 0.25, 'steelDk', x, h, z); b.box(0.4, 0.04, 0.18, 'lamp', x, h - 0.07, z); }
    function fence(b, x0, x1, z) { b.box(x1 - x0, 0.05, 0.05, 'steelLt', (x0 + x1) / 2, 0.9, z); b.box(x1 - x0, 0.05, 0.05, 'steelLt', (x0 + x1) / 2, 0.45, z); for (let x = x0; x <= x1; x += 1.2) b.box(0.06, 1, 0.06, 'steelLt', x, 0.5, z); }
    const CCOL = ['cRed', 'cBlue', 'cGreen', 'cOrange', 'cGray', 'cWhite'];
    function containers(b, x, z, nx, nz, layers, seed) {
      const R = rng(seed);
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const n = 1 + Math.floor(R() * layers);
        for (let l = 0; l < n; l++) {
          const y = 0.48 + l * 0.97, cx = x + i * 2.55, cz = z + j * 1.0;
          b.box(2.4, 0.95, 0.95, CCOL[Math.floor(R() * CCOL.length)], cx, y, cz);
          b.box(0.03, 0.8, 0.8, 'steelDk', cx + 1.21, y, cz);                 // 문짝 쪽 테두리
        }
      }
    }
    function heap(parent, o) {
      const R = rng(o.seed), n = o.n;
      const im = new THREE.InstancedMesh(o.geo || new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: o.metal ?? 0.3, envMapIntensity: 0.4 }), n);
      const c = new THREE.Color();
      for (let i = 0; i < n; i++) {
        const a = R() * PI * 2, d = Math.sqrt(R()) * o.r, hm = o.h * Math.pow(1 - d / o.r, 1.1);
        _o.position.set(o.x + Math.cos(a) * d * (o.sx || 1), (o.y0 || 0) + hm * (0.5 + 0.5 * R()), o.z + Math.sin(a) * d);
        _o.rotation.set(R() * PI, R() * PI, R() * PI);
        const s = o.size ? o.size(R) : [o.s * (0.6 + R() * 0.6), o.s * 0.5, o.s * (0.6 + R() * 0.6)]; _o.scale.set(s[0], s[1], s[2]); _o.updateMatrix();
        im.setMatrixAt(i, _o.matrix);
        c.set(o.colors[Math.floor(R() * o.colors.length)]).multiplyScalar(0.8 + R() * 0.4); im.setColorAt(i, c);
      }
      im.castShadow = true; im.receiveShadow = true; parent.add(im);
      const core = new THREE.Mesh(new THREE.ConeGeometry(o.r * 0.92, o.h * 0.88, 14), new THREE.MeshStandardMaterial({ color: o.core, roughness: 1 }));
      core.scale.x = o.sx || 1; core.position.set(o.x, (o.y0 || 0) + o.h * 0.44, o.z); core.receiveShadow = true; parent.add(core);
    }
    // 배 선체: 위에서 본 모양(뾰족한 뱃머리)을 위로 밀어 올린다
    function hullGeo(L, W, h, bow) {
      const s = new THREE.Shape(); s.moveTo(-L / 2, -W / 2); s.lineTo(L / 2 - bow, -W / 2); s.quadraticCurveTo(L / 2, -W / 4, L / 2, 0); s.quadraticCurveTo(L / 2, W / 4, L / 2 - bow, W / 2); s.lineTo(-L / 2, W / 2); s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 6 }); g.rotateX(-PI / 2); return g;
    }

    const S = Batch(scene);
    // ── 바닥: 수출 쪽(A 공장 · B 항만) | 바다 | 국내 쪽(C 항만 · D 제강사)
    S.box(34, 0.6, 16, 'concrete', -25, -0.3, 0);
    S.box(34, 0.6, 16, 'concrete', 33, -0.3, 0);
    S.box(34, 0.62, 2.4, 'asphalt', -25, -0.3, 5.4); S.box(34, 0.62, 2.4, 'asphalt', 33, -0.3, 5.4);
    S.box(8, 0.6, 3, 'concreteDk', -4, -0.3, -3.6);   // 수출 부두
    S.box(8, 0.6, 3, 'concreteDk', 12, -0.3, -3.6);   // 국내 부두
    S.add(new THREE.BoxGeometry(24, 0.2, 16), 'sea', 4, -0.55, 0);
    // 안벽 끝선 · 도로 표시
    [[-8.05, -25], [16.05, 33]].forEach(([ex]) => S.box(0.12, 0.08, 16, 'yellow', ex, 0.04, 0));
    S.box(34, 0.02, 0.1, 'lane', -25, 0.02, 4.3); S.box(34, 0.02, 0.1, 'lane', 33, 0.02, 4.3);
    for (let i = 0; i < 16; i++) { S.box(0.9, 0.02, 0.1, 'laneW', -40.5 + i * 2.1, 0.02, 5.4); S.box(0.9, 0.02, 0.1, 'laneW', 17.5 + i * 2.1, 0.02, 5.4); }
    // 부두: 계선주(볼라드) · 방현재
    [-4, 12].forEach(cx => {
      for (let i = 0; i < 6; i++) { S.cyl(0.1, 0.12, 0.3, 'black', cx - 3.4 + i * 1.36, 0.15, -2.35); S.box(0.5, 0.45, 0.14, 'rubber', cx - 3.4 + i * 1.36, -0.15, -2.06); }
    });

    // ═════════ A. 해외 생산공장 (x -42 ~ -24)
    sawShed(S, -37, -3.6, 9, 6, 4.6, 4);
    gable(S, -30.4, -5.2, 4, 3, 2.6, 0.7, 'houseLt', 'blue', { doors: [0] });     // 사무동
    chimney(S, -41, -6.2, 12);
    chimney(S, -33.2, -6.6, 8, 0.4);
    silo(S, -27.6, -5.6, 0.9, 4); silo(S, -25.4, -5.6, 0.9, 4);
    gallery(S, [-27.6, 6.2, -5.6], [-33, 5.0, -3.6]);                              // 사일로 → 공장
    gallery(S, [-32.6, 4.2, -1.2], [-28.6, 3.2, 1.0], 0.6);                         // 공장 → 야적장
    heap(scene, { x: -27.6, z: 1.4, r: 2.2, h: 2.0, n: 150, s: 0.22, seed: 11, colors: [0x2B2A2A, 0x3A3633, 0x1C1C1D], core: 0x232120 });
    heap(scene, { x: -31.6, z: 1.8, r: 1.4, h: 1.2, n: 80, s: 0.16, seed: 12, colors: [0x8C9196, 0x6F757B, 0xA6ABB0], core: 0x666C72, geo: new THREE.IcosahedronGeometry(1, 0), metal: 0.7 });
    bagsOnPallets(S, -40.6, 1.0, 3, 2);
    bagsOnPallets(S, -36.4, 1.0, 2, 2, 'bagDk');
    fence(S, -42, -24.5, -7.8);
    lightPole(S, -34.5, 3.6); lightPole(S, -25, 3.6);

    // ═════════ B. 수출항 (x -24 ~ -8)
    gable(S, -18, -4.8, 8, 5, 3.8, 1.2, 'house', 'cBlue', { doors: [-2.2, 0.2, 2.6] });   // 창고
    containers(S, -23, 0.0, 3, 2, 3, 21);
    bagsOnPallets(S, -13.6, 0.6, 3, 2);
    // 선적기: 레일 위 문형 받침 + 탑 + 배 위로 뻗은 붐(컨베이어) + 슈트
    S.box(8, 0.06, 0.12, 'steelLt', -4, 0.03, -4.6); S.box(8, 0.06, 0.12, 'steelLt', -4, 0.03, -2.8);
    [[-5.2, -4.6], [-5.2, -2.8], [-3.8, -4.6], [-3.8, -2.8]].forEach(([x, z]) => S.box(0.3, 2.2, 0.3, 'yellow', x, 1.1, z));
    S.box(1.8, 0.4, 2.2, 'yellow', -4.5, 2.4, -3.7);
    S.box(1.2, 4.2, 1.2, 'yellow', -4.5, 4.7, -3.9); S.box(1.4, 0.9, 1.6, 'white', -4.5, 7.2, -3.9);
    beam(S, 'yellow', [-4.5, 6.4, -3.6], [-4.5, 5.6, 0.9], 0.45, 0.6);
    beam(S, 'black', [-4.5, 6.75, -3.6], [-4.5, 5.95, 0.9], 0.3, 0.06);
    beam(S, 'steelDk', [-4.5, 7.9, -3.9], [-4.5, 6.2, 0.4], 0.06);                 // 붐 지지 케이블
    S.cyl(0.28, 0.2, 1.4, 'steelDk', -4.5, 4.9, 0.9);
    gallery(S, [-12.8, 2.6, -2.2], [-5.2, 5.2, -3.9], 0.6);                         // 야적 → 선적기
    lightPole(S, -8.6, -6.6, 5); lightPole(S, -0.6, -5, 4.5);
    // 리치 스태커
    S.box(2.2, 0.8, 1.1, 'orange', -19.6, 0.6, 2.9); S.box(0.7, 0.8, 0.8, 'glass', -19.2, 1.4, 2.9);
    beam(S, 'orange', [-20.4, 1.2, 2.9], [-22.2, 3.2, 2.9], 0.3);
    [[-18.8, 3.5], [-18.8, 2.3], [-20.4, 3.5], [-20.4, 2.3]].forEach(([x, z]) => S.add(new THREE.CylinderGeometry(0.3, 0.3, 0.25, 12), 'black', x, 0.3, z, PI / 2));

    // ═════════ C. 국내 항만 (x 16 ~ 30) — 하역 크레인 · 통관
    // 하역 크레인(문형): 다리 4 · 가로보 · 붐 · 기계실 · 운전실
    [[9.6, -5.2], [9.6, -2.3], [14.4, -5.2], [14.4, -2.3]].forEach(([x, z]) => S.box(0.38, 7, 0.38, 'red', x, 3.5, z));
    [-5.2, -2.3].forEach(z => { S.box(5.2, 0.5, 0.42, 'red', 12, 7.1, z); beam(S, 'red', [9.6, 0.6, z], [14.4, 5.6, z], 0.12); beam(S, 'red', [14.4, 0.6, z], [9.6, 5.6, z], 0.12); });
    [9.6, 14.4].forEach(x => S.box(0.42, 0.5, 3.3, 'red', x, 0.9, -3.75));
    S.box(1.2, 0.55, 9.4, 'red', 12, 7.65, -2.2);
    S.box(2.2, 1.3, 2.4, 'white', 12, 8.55, -5.6);
    beam(S, 'red', [12, 8.0, -4.4], [12, 10.4, -3.2], 0.2); beam(S, 'steelDk', [12, 10.4, -3.2], [12, 7.9, 2.2], 0.05); beam(S, 'steelDk', [12, 10.4, -3.2], [12, 7.9, -6.8], 0.05);
    // 호퍼(벌크 받는 깔때기) → 컨베이어 → 야적
    S.add(new THREE.CylinderGeometry(1.1, 0.4, 1.2, 4), 'yellow', 9.6, 2.4, -3.7, 0, PI / 4);
    [[8.9, -4.4], [8.9, -3], [10.3, -4.4], [10.3, -3]].forEach(([x, z]) => S.box(0.12, 1.8, 0.12, 'steelDk', x, 0.9, z));
    gallery(S, [9.6, 1.6, -3.7], [19.6, 3.4, -2.6], 0.55);
    heap(scene, { x: 21, z: -1.6, r: 1.9, h: 1.6, n: 110, s: 0.2, seed: 31, colors: [0x2B2A2A, 0x3A3633, 0x1C1C1D], core: 0x232120 });
    // 통관 · 사무동: 2층 + 파란 띠 + 캐노피 + 깃대
    S.box(5.6, 3.6, 3.6, 'white', 26.4, 1.8, -5.4); S.box(5.7, 0.3, 3.7, 'blue', 26.4, 3.75, -5.4);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) S.box(0.8, 0.5, 0.04, 'glass', 24.6 + i * 1.2, 1.1 + r * 1.5, -3.58);
    S.box(2, 0.12, 1.2, 'steelLt', 26.4, 2.4, -3.0); [25.6, 27.2].forEach(x => S.box(0.08, 2.4, 0.08, 'steelLt', x, 1.2, -2.5));
    S.cyl(0.04, 0.05, 5, 'steelLt', 29.6, 2.5, -3.4); S.box(0.9, 0.55, 0.03, 'blue', 30.08, 4.6, -3.4);
    // 출입 게이트: 부스 · 차단봉 · 계근대
    S.box(1, 1.2, 1, 'white', 29.6, 0.6, 3.1); S.box(1.1, 0.1, 1.1, 'blue', 29.6, 1.25, 3.1);
    S.box(0.1, 0.1, 2.2, 'red', 29.6, 0.95, 4.4); S.box(3, 0.04, 1.6, 'steelDk', 26.8, 0.03, 5.4);
    containers(S, 17.2, 0.4, 2, 2, 2, 37);
    bagsOnPallets(S, 23.6, 0.8, 2, 2);
    lightPole(S, 16.6, -6.6, 5); lightPole(S, 23.4, 3.6);

    // ═════════ D. 제강사 (x 32 ~ 50)
    gable(S, 42.6, -3.2, 12, 7, 8, 1.6, 'house', 'steelDk', { doors: [-3.6] });   // 제강동
    S.box(10, 1.1, 2, 'panel', 42.6, 10.2, -3.2);                                  // 지붕 환기 모니터
    gable(S, 34.6, -4.6, 4, 4.6, 4.6, 0.9, 'houseLt', 'panel');                     // 원료동
    chimney(S, 49.4, -6.6, 15, 0.6);
    // 집진기: 백필터 상자 줄 + 호퍼 + 덕트
    for (let i = 0; i < 4; i++) { S.box(1.2, 2.4, 1.6, 'steelLt', 44.4 + i * 1.3, 3.5, -7.4); S.add(new THREE.CylinderGeometry(0.6, 0.15, 1, 4), 'steel', 44.4 + i * 1.3, 1.8, -7.4, 0, PI / 4); }
    beam(S, 'pipe', [40, 9.4, -6.6], [44.4, 5.4, -7.4], 0.55);
    beam(S, 'pipe', [48.4, 4.4, -7.4], [49.4, 4.4, -6.6], 0.45);
    heap(scene, { x: 35.4, z: 1.6, r: 1.8, h: 1.4, n: 120, s: 0.24, seed: 41, colors: [0x6B3A24, 0x55463B, 0x767D84, 0x4A3326, 0x8A8F95], core: 0x3E3A37, geo: new THREE.BoxGeometry(1, 1, 1) });
    bagsOnPallets(S, 39.6, 1.0, 4, 2);
    S.box(2.4, 2.6, 0.1, 'glow', 39.6, 1.3, 0.33);
    fence(S, 32.5, 50, -8.2);
    lightPole(S, 46.6, 3.6); lightPole(S, 33, 3.6);
    S.flush();
    const doorLight = new THREE.PointLight(0xFF6A1A, 3, 9, 2); doorLight.position.set(39.6, 1.4, 1.8); scene.add(doorLight);

    // ── 움직이는 것
    // 벌크선: 수출 부두(x -2.6) ↔ 국내 부두(x 11) — 길이 10이라 안벽(x -8 · 16)에 닿지 않게, 갈 때만 화물
    const ship = new THREE.Group(); scene.add(ship);
    const SB = Batch(ship);
    SB.add(hullGeo(10, 2.5, 0.6, 1.8), 'hullRed', 0, -0.55, 0);
    SB.add(hullGeo(10, 2.5, 1.2, 1.8), 'hull', 0, 0.05, 0);
    SB.add(hullGeo(9.8, 2.3, 0.04, 1.75), 'deck', 0, 1.25, 0);
    SB.box(10, 0.04, 2.52, 'white', 0, 0.06, 0);                                    // 흘수선
    for (let i = 0; i < 5; i++) { const x = -2.2 + i * 1.3; SB.box(1.05, 0.26, 1.7, 'steelDk', x, 1.4, 0); SB.box(1.0, 0.06, 1.62, 'cRed', x, 1.56, 0); }
    [-1.55, 0.4, 2.35].forEach(x => { SB.cyl(0.11, 0.13, 1.5, 'yellow', x, 2.0, -0.95); beam(SB, 'yellow', [x, 2.6, -0.95], [x + 1.0, 2.15, 0.3], 0.1); });
    SB.box(1.7, 2.1, 2.2, 'white', -4.1, 2.35, 0); SB.box(1.9, 0.55, 2.5, 'white', -3.95, 3.65, 0);
    SB.box(0.04, 0.3, 2.3, 'glass', -3.0, 3.65, 0);
    for (let i = 0; i < 3; i++) SB.box(0.04, 0.22, 1.9, 'glass', -3.24, 1.8 + i * 0.5, 0);
    SB.cyl(0.32, 0.38, 1.3, 'hull', -4.7, 4.3, 0); SB.cyl(0.33, 0.33, 0.25, 'red', -4.7, 4.55, 0);
    SB.box(0.6, 0.3, 0.3, 'orange', -4.0, 2.2, 1.25);                               // 구명정
    SB.box(0.08, 1.2, 0.08, 'steelLt', 4.4, 1.85, 0);
    SB.flush();
    const cargo = new THREE.Group(); ship.add(cargo);
    const cMat = new THREE.MeshStandardMaterial({ color: 0x2B2928, roughness: 1 });
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.5, 12), cMat); m.scale.z = 1.35; m.position.set(-2.2 + i * 1.3, 0, 0); m.castShadow = true; cargo.add(m); }
    cargo.position.y = 1.55;
    ship.position.set(-2.6, 0, 0.2);
    // 예인선 2척
    function tug(x, z) {
      const g = new THREE.Group(), b = Batch(g);
      b.add(hullGeo(2.2, 0.9, 0.5, 0.6), 'red', 0, -0.3, 0); b.box(0.8, 0.5, 0.6, 'white', -0.2, 0.45, 0); b.cyl(0.1, 0.1, 0.4, 'black', -0.5, 0.85, 0); b.box(2.2, 0.08, 0.95, 'rubber', 0, 0.12, 0);
      b.flush(); g.position.set(x, 0, z); scene.add(g); return g;
    }
    const tugs = [tug(-6.2, 4.2), tug(14.4, 3.6)];
    tugs[1].rotation.y = PI;
    // 부표
    const SBu = Batch(scene);
    [[1, -4, 'red'], [5, -4, 'red'], [1, 5, 'green'], [5, 5, 'green']].forEach(([x, z, k]) => { SBu.cyl(0.18, 0.24, 0.5, k, x, -0.25, z); SBu.add(new THREE.ConeGeometry(0.16, 0.3, 8), k, x, 0.15, z); });
    SBu.flush();
    // 트럭: 공장 → 수출항, 국내 항만 → 제강사
    function truck(col) {
      const g = new THREE.Group(), b = Batch(g);
      b.box(1.1, 1.0, 1.0, col, 1.5, 0.75, 0); b.box(0.05, 0.4, 0.86, 'glass', 2.06, 0.95, 0);
      b.box(2.6, 0.25, 1.0, 'steelDk', -0.4, 0.45, 0); b.box(2.6, 0.35, 0.05, col, -0.4, 0.75, 0.5); b.box(2.6, 0.35, 0.05, col, -0.4, 0.75, -0.5);
      [[1.4, 0.55], [1.4, -0.55], [-1.1, 0.55], [-1.1, -0.55], [-0.3, 0.55], [-0.3, -0.55]].forEach(([x, z]) => b.add(new THREE.CylinderGeometry(0.25, 0.25, 0.2, 12), 'black', x, 0.25, z, PI / 2));
      jumboBag(b, -1.0, 0, 0.7, 0.58); jumboBag(b, 0.1, 0, 0.7, 0.58);
      b.flush(); scene.add(g); return g;
    }
    const truckA = truck('cBlue'), truckD = truck('yellow');
    // 지게차 (제강사 원료 하차)
    const fork = new THREE.Group(); { const b = Batch(fork); b.box(1.0, 0.6, 0.7, 'yellow', 0, 0.45, 0); b.box(0.12, 1.5, 0.6, 'steelDk', 0.56, 0.9, 0); b.box(0.5, 0.05, 0.5, 'steelDk', 0.85, 0.2, 0); b.box(0.5, 0.05, 0.6, 'black', -0.1, 1.45, 0); b.flush(); }
    fork.position.set(37.6, 0, 2.8); scene.add(fork);
    const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.9), getMat('steelDk')); trolley.castShadow = true; scene.add(trolley);
    const hoist = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1, 0.05), getMat('black')); scene.add(hoist);
    const grab = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.25, 0.55, 8), getMat('yellow')); grab.castShadow = true; scene.add(grab);

    // 연기 · 항적
    const smokeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    const pointMats = [];
    function stream(n, color, size, extra) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const m = new THREE.PointsMaterial(Object.assign({ color, size, sizeAttenuation: false }, extra || {})); m.userData.base = size; pointMats.push(m);
      const p = new THREE.Points(g, m); p.frustumCulled = false; scene.add(p); return p;
    }
    const SMOKE_AT = [[-41, 12.2, -6.2], [-33.2, 8.2, -6.6], [49.4, 15.2, -6.6]];
    const smokes = SMOKE_AT.map(() => stream(18, 0xC9CED4, 22, { map: smokeTex, transparent: true, opacity: 0.2, depthWrite: false }));
    const funnel = stream(14, 0xC9CED4, 16, { map: smokeTex, transparent: true, opacity: 0.22, depthWrite: false });
    const wake = stream(40, 0xE6EEF4, 2.4, { transparent: true, opacity: 0.7 });

    // ── 라벨 (제강 라인과 같은 st / in / out)
    const L = (labelLayer ? [
      { k: 'st', text: '생산공장', p: [-37, 7.0, -3.6], step: 1 },
      { k: 'in', text: '중국 · 러시아 · 중동 · 미국 · 유럽', p: [-27.6, 3.0, 1.4], step: 1 },
      { k: 'st', text: '수출항 선적', p: [-4.5, 8.4, -3.9], step: 2 },
      { k: 'in', text: '벌크선 · FCL 컨테이너', p: [-19, 3.6, 0.6], step: 2 },
      { k: 'st', text: '국내 항만 하역', p: [12, 9.8, -5.6], step: 3 },
      { k: 'in', text: '통관 · B/L · COO · COA', p: [26.4, 5.0, -5.4], step: 3 },
      { k: 'st', text: '내륙 운송', p: [27, 2.6, 5.6], step: 4 },
      { k: 'out', text: '제강사 · 합금사 납품', p: [42.6, 11.6, -3.2], step: 4 }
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
      { t: [18, 2, -2], size: 21 },
      { t: [38, 2, -1], size: 22 }
    ];
    if (opts.view) steps[0] = opts.view;
    const cur = { tx: steps[0].t[0], ty: steps[0].t[1], tz: steps[0].t[2], size: steps[0].size, fx: steps[0].fx || 0.64, fy: steps[0].fy || 0.5 };
    let activeStep = 0;
    function focus(i) {
      activeStep = i; const s = steps[i], m = !opts.view && innerWidth < 760;
      gsap.to(cur, { tx: s.t[0], ty: s.t[1], tz: s.t[2], size: s.size * (m ? (i ? 1.5 : 1.3) : 1), fx: m ? 0.5 : (s.fx || 0.64), fy: m ? 0.42 : (s.fy || 0.5), duration: 1.4, ease: 'power3.inOut' });
      L.forEach(l => l.el.classList.toggle('dim', i > 0 && l.step !== i));
      container.dispatchEvent(new CustomEvent('stepchange', { detail: i }));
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
    const shipKeys = [[0, -2.6], [0.2, -2.6], [0.45, 11], [0.68, 11], [0.92, -2.6], [1, -2.6]];
    const loadKeys = [[0, 0.1], [0.18, 1], [0.48, 1], [0.66, 0.1], [1, 0.1]];
    const grabKeys = [[0, 1.6, 2.6], [0.3, 1.6, 6.4], [0.5, -3.7, 6.4], [0.7, -3.7, 2.8], [0.85, -3.7, 6.4], [1, 1.6, 2.6]];
    const truckKeys = [[0, 0], [0.1, 0], [0.45, 1], [0.6, 1], [0.95, 0], [1, 0]];
    const forkKeys = [[0, 0], [0.3, 0], [0.5, 1], [0.8, 1], [1, 0]];
    const clock = new THREE.Clock(), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, v = new THREE.Vector3();
    let visible = true; new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(container);
    function setPts(pts, fn) { const a = pts.geometry.attributes.position; for (let i = 0; i < a.count; i++) { fn(i, v); a.setXYZ(i, v.x, v.y, v.z); } a.needsUpdate = true; }
    let prevSx = -2.6;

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
      ship.position.set(sx, Math.sin(t * 0.9) * 0.05, 0.2); ship.rotation.x = Math.sin(t * 0.7) * 0.012;
      cargo.scale.y = fill; cargo.visible = fill > 0.12;
      const speed = sx - prevSx; prevSx = sx;
      tugs.forEach((g, k) => { g.position.y = Math.sin(t * 1.3 + k) * 0.04; g.rotation.z = Math.sin(t * 1.1 + k) * 0.02; });
      // 하역 크레인: 배가 국내 부두에 있을 때 배 ↔ 호퍼를 오간다
      const atC = st > 0.45 && st < 0.68, gt = atC ? ((st - 0.45) / 0.23 * 3) % 1 : 0, gk = track(grabKeys, gt);
      trolley.position.set(12, 7.15, gk[0]); grab.position.set(12, gk[1] + 0.25, gk[0]);
      hoist.scale.y = 6.9 - gk[1] - 0.5; hoist.position.set(12, (6.9 + gk[1] + 0.5) / 2, gk[0]);
      const ta = ((t + 3) % 18) / 18, ka = track(truckKeys, ta)[0];
      truckA.position.set(-34 + ka * 20, 0, 6.0); truckA.rotation.y = ta > 0.5 ? PI : 0;
      const td = ((t + 9) % 18) / 18, kd = track(truckKeys, td)[0];
      truckD.position.set(19 + kd * 15, 0, 6.0); truckD.rotation.y = td > 0.5 ? PI : 0;
      const fk = track(forkKeys, ((t + 5) % 10) / 10)[0];
      fork.position.x = 37.6 + fk * 1.6; fork.rotation.y = fk > 0.5 ? 0 : PI;
      SMOKE_AT.forEach((p, k) => setPts(smokes[k], (i, o) => { const u = ((t * 0.08 + i / 18) % 1); o.set(p[0] + Math.sin(i * 3.1 + t * 0.3) * u * 1.4, p[1] + u * 5, p[2] + Math.cos(i * 1.7) * u * 1.2); }));
      setPts(funnel, (i, o) => { const u = ((t * 0.12 + i / 14) % 1); o.set(sx - 4.7 - u * 1.6, 5.0 + u * 2.2, 0.2 + Math.cos(i * 1.7) * u * 0.5); });
      // 항적: 움직일 때만, 배 뒤쪽으로 V자
      const moving = Math.abs(speed) > 0.0005, dir = Math.sign(speed) || 1;
      setPts(wake, (i, o) => {
        if (!moving) return o.set(0, -50, 0);
        const u = ((t * 0.6 + i / 40) % 1), side = i % 2 ? 1 : -1;
        o.set(sx - dir * (4.6 + u * 4), -0.42, 0.2 + side * (0.9 + u * 1.2));
      });
      doorLight.intensity = 3 * (0.8 + Math.sin(t * 19) * 0.1 + Math.sin(t * 31) * 0.1);

      renderer.render(scene, cam); started = true;

      const mob = w < 760;
      L.forEach(l => {
        v.copy(l.v).project(cam);
        if (!l.half) l.half = l.el.offsetWidth / 2;
        const x = Math.min(w - l.half - 8, Math.max(l.half + 8, (v.x * 0.5 + 0.5) * w)), y = (-v.y * 0.5 + 0.5) * h;
        const hide = (mob ? y > h * 0.56 : x - l.half < w * 0.36) || l.el.classList.contains('off');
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
