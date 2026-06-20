import * as THREE from "three";

// ─── Candy palette ─────────────────────────────────────────────────────────────
const PINK    = 0xff69b4;
const MAGENTA = 0xff1493;
const PURPLE  = 0xbf4bff;
const CYAN    = 0x00e5ff;
const YELLOW  = 0xffd93d;
const RED     = 0xff4757;
const WHITE   = 0xffffff;
const MINT    = 0x43e97b;

function mat(color: number, roughness = 0.4, metalness = 0.1, emissive = 0x000000, emInt = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive, emissiveIntensity: emInt });
}

// ─── Procedural ground texture ────────────────────────────────────────────────
function makeGroundTexture(): THREE.CanvasTexture {
  const S = 512;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const ctx = cv.getContext("2d")!;

  const tileSize = 64;
  const colors = ["#ff69b4", "#ffb3d9", "#e040fb", "#f8bbd9", "#ff4081", "#ce93d8"];
  for (let r = 0; r < S / tileSize; r++) {
    for (let c = 0; c < S / tileSize; c++) {
      ctx.fillStyle = colors[(r + c) % colors.length];
      ctx.fillRect(c * tileSize, r * tileSize, tileSize, tileSize);
    }
  }

  // Polka-dot candy decorations
  for (let i = 0; i < 60; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * S, Math.random() * S, 5 + Math.random() * 10, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.3})`;
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

// ─── Object builders ──────────────────────────────────────────────────────────

function makeCaneCane(
  scene: THREE.Scene,
  x: number, z: number,
  rotY = 0,
  collectables: THREE.Object3D[],
) {
  const g = new THREE.Group();

  // Stick
  const stickGeo = new THREE.CylinderGeometry(0.12, 0.12, 3.2, 12);
  const stickMat = mat(WHITE, 0.3);
  const stripeGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.18, 12);
  const stripeMat = mat(RED, 0.3);

  const stick = new THREE.Mesh(stickGeo, stickMat);
  stick.position.y = 1.6;
  g.add(stick);

  // Stripes
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Mesh(stripeGeo, stripeMat);
    s.position.y = 0.25 + i * 0.4;
    g.add(s);
  }

  // Hook (torus)
  const hookGeo = new THREE.TorusGeometry(0.28, 0.12, 8, 20, Math.PI);
  const hook = new THREE.Mesh(hookGeo, stripeMat);
  hook.position.set(0.28, 3.2, 0);
  hook.rotation.z = -Math.PI / 2;
  g.add(hook);

  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  g.traverse((c) => { if (c instanceof THREE.Mesh) c.castShadow = true; });
  scene.add(g);
  collectables.push(g);
  return g;
}

function makeLollipop(
  scene: THREE.Scene,
  x: number, z: number,
  color1: number, color2: number,
  collectables: THREE.Object3D[],
) {
  const g = new THREE.Group();

  // Stick
  const stickGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8);
  const stick = new THREE.Mesh(stickGeo, mat(WHITE, 0.5));
  stick.position.y = 1.2;
  g.add(stick);

  // Ball
  const ballGeo = new THREE.SphereGeometry(0.65, 20, 16);
  const ball = new THREE.Mesh(ballGeo, mat(color1, 0.2, 0.2, color1, 0.15));
  ball.position.y = 2.75;
  g.add(ball);

  // Swirl rings
  for (let i = 0; i < 4; i++) {
    const ringGeo = new THREE.TorusGeometry(0.42 - i * 0.08, 0.045, 6, 20);
    const ring = new THREE.Mesh(ringGeo, mat(color2, 0.3));
    ring.position.y = 2.75;
    ring.rotation.x = Math.PI / 2;
    ring.rotation.z = (i / 4) * Math.PI * 2;
    g.add(ring);
  }

  g.position.set(x, 0, z);
  g.traverse((c) => { if (c instanceof THREE.Mesh) { c.castShadow = true; c.receiveShadow = true; } });
  scene.add(g);
  collectables.push(g);
  return g;
}

function makeCupcake(scene: THREE.Scene, x: number, z: number, collectables: THREE.Object3D[]) {
  const g = new THREE.Group();

  // Cup base
  const cupGeo = new THREE.CylinderGeometry(0.9, 0.6, 1.0, 12);
  const cup = new THREE.Mesh(cupGeo, mat(YELLOW, 0.5));
  cup.position.y = 0.5;
  g.add(cup);

  // Wrapper stripes
  const wrapMat = mat(RED, 0.4);
  for (let i = 0; i < 6; i++) {
    const wGeo = new THREE.BoxGeometry(0.06, 1.05, 0.06);
    const w = new THREE.Mesh(wGeo, wrapMat);
    const angle = (i / 6) * Math.PI * 2;
    w.position.set(Math.sin(angle) * 0.78, 0.52, Math.cos(angle) * 0.78);
    g.add(w);
  }

  // Frosting dome
  const frostGeo = new THREE.SphereGeometry(1.0, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const frost = new THREE.Mesh(frostGeo, mat(PINK, 0.3, 0.05, PINK, 0.08));
  frost.position.y = 1.0;
  g.add(frost);

  // Sprinkles
  const spMat = [mat(CYAN), mat(YELLOW), mat(MINT), mat(RED)];
  for (let i = 0; i < 18; i++) {
    const spGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.22, 5);
    const sp = new THREE.Mesh(spGeo, spMat[i % 4]);
    const theta = Math.random() * Math.PI * 2;
    const r = Math.random() * 0.7;
    sp.position.set(Math.sin(theta) * r, 1.5 + r * 0.3, Math.cos(theta) * r);
    sp.rotation.set(Math.random(), Math.random(), Math.random());
    g.add(sp);
  }

  // Cherry on top
  const cherryGeo = new THREE.SphereGeometry(0.18, 10, 8);
  const cherry = new THREE.Mesh(cherryGeo, mat(RED, 0.3, 0.2, RED, 0.2));
  cherry.position.y = 1.95;
  g.add(cherry);

  g.position.set(x, 0, z);
  g.scale.setScalar(1.4);
  g.traverse((c) => { if (c instanceof THREE.Mesh) { c.castShadow = true; c.receiveShadow = true; } });
  scene.add(g);
  collectables.push(g);
  return g;
}

function makeGingerbreadHouse(scene: THREE.Scene, x: number, z: number, collectables: THREE.Object3D[]) {
  const g = new THREE.Group();
  const wallMat = mat(0xd2691e, 0.7);
  const roofMat = mat(MAGENTA, 0.4);
  const icingMat = mat(WHITE, 0.2);

  // Walls
  const wallGeo = new THREE.BoxGeometry(2.8, 2.2, 2.2);
  const walls = new THREE.Mesh(wallGeo, wallMat);
  walls.position.y = 1.1;
  g.add(walls);

  // Door
  const doorGeo = new THREE.BoxGeometry(0.55, 0.9, 0.05);
  const door = new THREE.Mesh(doorGeo, mat(RED, 0.5));
  door.position.set(0, 0.45, 1.13);
  g.add(door);

  // Windows (cyan candy glass)
  const winGeo = new THREE.BoxGeometry(0.5, 0.5, 0.05);
  const winMat = mat(CYAN, 0.1, 0.5, CYAN, 0.3);
  [-0.75, 0.75].forEach((wx) => {
    const win = new THREE.Mesh(winGeo, winMat);
    win.position.set(wx, 1.3, 1.13);
    g.add(win);
  });

  // Roof
  const roofGeo = new THREE.ConeGeometry(2.1, 1.8, 4);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 3.1;
  roof.rotation.y = Math.PI / 4;
  g.add(roof);

  // Icing on roof
  const iceGeo = new THREE.ConeGeometry(2.12, 0.35, 4);
  const ice = new THREE.Mesh(iceGeo, icingMat);
  ice.position.y = 2.25;
  ice.rotation.y = Math.PI / 4;
  g.add(ice);

  // Chimney
  const chimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.7, 8);
  const chim = new THREE.Mesh(chimGeo, wallMat);
  chim.position.set(0.7, 3.5, 0);
  g.add(chim);

  g.position.set(x, 0, z);
  g.traverse((c) => { if (c instanceof THREE.Mesh) { c.castShadow = true; c.receiveShadow = true; } });
  scene.add(g);
  collectables.push(g);
  return g;
}

function makeGiantMushroom(scene: THREE.Scene, x: number, z: number, color: number, collectables: THREE.Object3D[]) {
  const g = new THREE.Group();

  const stemGeo = new THREE.CylinderGeometry(0.3, 0.4, 2.2, 12);
  const stem = new THREE.Mesh(stemGeo, mat(WHITE, 0.5));
  stem.position.y = 1.1;
  g.add(stem);

  const capGeo = new THREE.SphereGeometry(1.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.6);
  const cap = new THREE.Mesh(capGeo, mat(color, 0.3, 0.05, color, 0.1));
  cap.position.y = 2.4;
  g.add(cap);

  // Spots
  const spotMat = mat(WHITE, 0.4);
  for (let i = 0; i < 7; i++) {
    const spotGeo = new THREE.SphereGeometry(0.12, 6, 6);
    const spot = new THREE.Mesh(spotGeo, spotMat);
    const theta = (i / 7) * Math.PI * 2;
    const r = 0.6 + Math.random() * 0.3;
    spot.position.set(Math.sin(theta) * r, 2.6 + Math.random() * 0.3, Math.cos(theta) * r);
    g.add(spot);
  }

  g.position.set(x, 0, z);
  g.traverse((c) => { if (c instanceof THREE.Mesh) { c.castShadow = true; c.receiveShadow = true; } });
  scene.add(g);
  collectables.push(g);
  return g;
}

function makeFloatingIsland(scene: THREE.Scene, x: number, y: number, z: number, color: number) {
  const g = new THREE.Group();

  const platGeo = new THREE.CylinderGeometry(1.5, 1.0, 0.4, 12);
  const plat = new THREE.Mesh(platGeo, mat(color, 0.4));
  g.add(plat);

  // Small candy on top
  const candyGeo = new THREE.SphereGeometry(0.3, 8, 6);
  const candy = new THREE.Mesh(candyGeo, mat(CYAN, 0.2, 0.1, CYAN, 0.25));
  candy.position.y = 0.45;
  g.add(candy);

  g.position.set(x, y, z);
  g.traverse((c) => { if (c instanceof THREE.Mesh) c.castShadow = true; });
  scene.add(g);
  return g;
}

// ─── Main CandyWorld class ────────────────────────────────────────────────────

export class CandyWorld {
  collidables: THREE.Object3D[] = [];  // for camera collision
  private floaters: { mesh: THREE.Object3D; baseY: number; phase: number }[] = [];
  private spinners:  THREE.Object3D[] = [];

  constructor(private scene: THREE.Scene) {
    this.buildGround();
    this.buildSky();
    this.buildLights();
    this.buildEnvironment();
    this.buildFloatingIslands();
    this.buildBoundaryWalls();
    this.buildParticles();
  }

  private buildGround() {
    const tex = makeGroundTexture();
    const geo = new THREE.PlaneGeometry(80, 80, 32, 32);
    const mat_ = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.0 });
    const ground = new THREE.Mesh(geo, mat_);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.collidables.push(ground);
  }

  private buildSky() {
    // Gradient sky via large sphere
    const skyGeo = new THREE.SphereGeometry(95, 16, 12);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        topColor:    { value: new THREE.Color(0xfce4ec) },
        bottomColor: { value: new THREE.Color(0xf8bbd9) },
      },
      vertexShader: `
        varying float vY;
        void main() { vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying float vY;
        void main() {
          float t = clamp((vY + 30.0) / 120.0, 0.0, 1.0);
          gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));
  }

  private buildLights() {
    // Ambient
    this.scene.add(new THREE.AmbientLight(0xfce4ec, 1.2));

    // Sun (warm pink key light)
    const sun = new THREE.DirectionalLight(0xffb3d9, 2.8);
    sun.position.set(15, 30, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(2048);
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far  = 120;
    sun.shadow.camera.left = sun.shadow.camera.bottom = -45;
    sun.shadow.camera.right = sun.shadow.camera.top    =  45;
    this.scene.add(sun);

    // Cyan rim light
    const rim = new THREE.DirectionalLight(0x00e5ff, 0.8);
    rim.position.set(-10, 8, -15);
    this.scene.add(rim);

    // Accent point lights on candy objects
    const pColors = [PINK, CYAN, YELLOW, PURPLE, MINT];
    const pPositions = [[8,3,8], [-10,3,6], [5,3,-12], [-8,3,-10], [14,3,0]];
    pColors.forEach((c, i) => {
      const pl = new THREE.PointLight(c, 1.5, 14);
      pl.position.set(...pPositions[i] as [number,number,number]);
      this.scene.add(pl);
    });
  }

  private buildEnvironment() {
    const coll = this.collidables;

    // Candy canes ring
    const canePositions = [
      [6,8,0],[-6,8,0],[8,0,6],[-8,0,6],[8,0,-6],[-8,0,-6],[12,14,0],[-12,14,0],
    ] as [number,number,number][];
    canePositions.forEach(([x,,z], i) =>
      makeCaneCane(this.scene, x, z, (i * Math.PI) / 4, coll));

    // Lollipops
    const lolliData: [number, number, number, number][] = [
      [5, -14, PINK, CYAN],
      [-5, -14, YELLOW, RED],
      [-14, 5, PURPLE, MINT],
      [14, -5, CYAN, PINK],
      [10, 10, MINT, YELLOW],
      [-10, -10, RED, WHITE],
      [18, 0, PINK, PURPLE],
      [-18, 2, YELLOW, CYAN],
    ];
    lolliData.forEach(([x, z, c1, c2]) => makeLollipop(this.scene, x, z, c1, c2, coll));

    // Cupcakes
    const cupcakePos: [number, number][] = [[-12, 12], [12, -12], [0, 18], [0, -18], [20, 10], [-20, -10]];
    cupcakePos.forEach(([x, z]) => makeCupcake(this.scene, x, z, coll));

    // Gingerbread houses
    makePairs: {
      const houses: [number,number,number][] = [[-20, 0, 0], [20, 0, Math.PI / 2], [0, 0, 22], [0, 0, -22]];
      houses.forEach(([x, z, ry]) => {
        const h = makeGingerbreadHouse(this.scene, x, z, coll);
        h.rotation.y = ry;
      });
    }

    // Mushrooms
    const shroomData: [number,number,number][] = [
      [-16, 8, RED], [16, 8, PURPLE], [-5, 20, YELLOW],
      [5, -20, CYAN], [22, 20, PINK], [-22, -18, MINT],
    ];
    shroomData.forEach(([x, z, c]) => {
      const m = makeGiantMushroom(this.scene, x, z, c, coll);
      this.floaters.push({ mesh: m, baseY: 0, phase: Math.random() * Math.PI * 2 });
    });

    // Lollipop spinners group (added to spinners for rotation)
    coll.forEach((o) => {
      if (o instanceof THREE.Group && o.children.some((c) => c instanceof THREE.Mesh &&
        (c.geometry instanceof THREE.TorusGeometry))) {
        this.spinners.push(o);
      }
    });
  }

  private buildFloatingIslands() {
    const islandData: [number, number, number, number][] = [
      [-18, 8, -18, PINK],
      [18, 10, 18, CYAN],
      [0, 12, 25, YELLOW],
      [-25, 9, 0, PURPLE],
      [25, 11, -10, MINT],
    ];
    islandData.forEach(([x, y, z, c]) => {
      const island = makeFloatingIsland(this.scene, x, y, z, c);
      this.floaters.push({ mesh: island, baseY: y, phase: Math.random() * Math.PI * 2 });
    });
  }

  private buildBoundaryWalls() {
    // Invisible walls to prevent players from leaving
    const wallMat = new THREE.MeshBasicMaterial({ visible: false });
    const HALF = 40;
    const wallDefs: [number,number,number,number,number][] = [
      [0, 5, HALF, 10, 0.5],    // +Z
      [0, 5, -HALF, 10, 0.5],   // -Z
      [HALF, 5, 0, 0.5, 10],    // +X
      [-HALF, 5, 0, 0.5, 10],   // -X
    ];
    wallDefs.forEach(([x, y, z, w, d]) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 10, d), wallMat);
      wall.position.set(x, y, z);
      this.scene.add(wall);
      this.collidables.push(wall);
    });
  }

  private buildParticles() {
    // Floating candy sparkles
    const COUNT = 400;
    const pos = new Float32Array(COUNT * 3);
    const col = new Float32Array(COUNT * 3);
    const colors = [
      new THREE.Color(PINK), new THREE.Color(CYAN),
      new THREE.Color(YELLOW), new THREE.Color(PURPLE), new THREE.Color(MINT),
    ];
    for (let i = 0; i < COUNT; i++) {
      pos[i*3]   = (Math.random() - 0.5) * 70;
      pos[i*3+1] = 0.5 + Math.random() * 12;
      pos[i*3+2] = (Math.random() - 0.5) * 70;
      const c = colors[i % colors.length];
      col[i*3] = c.r; col[i*3+1] = c.g; col[i*3+2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color",    new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.12, vertexColors: true, transparent: true, opacity: 0.8 }));
    this.scene.add(pts);
  }

  update(time: number) {
    // Float candy objects up and down gently
    this.floaters.forEach(({ mesh, baseY, phase }) => {
      mesh.position.y = baseY + Math.sin(time * 0.8 + phase) * 0.25;
    });

    // Spin lollipops slowly
    this.spinners.forEach((s, i) => {
      s.rotation.y += 0.004 * (i % 2 === 0 ? 1 : -1);
    });
  }
}
