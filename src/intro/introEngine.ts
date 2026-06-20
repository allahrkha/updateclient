import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

// ─── Palette ─────────────────────────────────────────────────────────────────
const C = {
  green:  new THREE.Color(0x43e97b),
  cyan:   new THREE.Color(0x00e5ff),
  purple: new THREE.Color(0xbf4bff),
  white:  new THREE.Color(0xffffff),
  black:  new THREE.Color(0x000000),
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }
function easeOutCubic(t: number) { return 1 - Math.pow(1 - t, 3); }
function easeInOutQuad(t: number) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
function clamp01(t: number) { return Math.max(0, Math.min(1, t)); }

// ─── Logo Canvas Texture ──────────────────────────────────────────────────────
function buildLogoTexture(): THREE.CanvasTexture {
  const W = 1024, H = 256;
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d")!;

  ctx.clearRect(0, 0, W, H);

  // Metallic gradient fill
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0.0,  "#ffffff");
  grad.addColorStop(0.25, "#c0ffd8");
  grad.addColorStop(0.5,  "#43e97b");
  grad.addColorStop(0.75, "#00b8a9");
  grad.addColorStop(1.0,  "#1a6b4a");

  ctx.font = "bold 170px 'Fredoka One', Impact, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Outer glow
  ctx.shadowColor   = "#43e97b";
  ctx.shadowBlur    = 40;
  ctx.fillStyle     = grad;
  ctx.fillText("ALLAHRKHA", W / 2, H / 2);

  // Specular highlight stripe
  const spec = ctx.createLinearGradient(0, H * 0.1, 0, H * 0.45);
  spec.addColorStop(0,   "rgba(255,255,255,0.55)");
  spec.addColorStop(1,   "rgba(255,255,255,0)");
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = spec;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = "source-over";

  return new THREE.CanvasTexture(cv);
}

// ─── "PRESENTS" Canvas Texture ────────────────────────────────────────────────
function buildPresentsTexture(): THREE.CanvasTexture {
  const W = 512, H = 80;
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d")!;
  ctx.clearRect(0, 0, W, H);
  ctx.font = "300 42px 'Nunito', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.letterSpacing = "0.5em";
  ctx.shadowColor = "#43e97b";
  ctx.shadowBlur  = 18;
  ctx.fillStyle   = "rgba(200,255,230,0.9)";
  ctx.fillText("P R E S E N T S", W / 2, H / 2);
  return new THREE.CanvasTexture(cv);
}

// ─── Energy Pulse shader material ─────────────────────────────────────────────
function makePulseMat(progress: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: progress.value },
      uTex:      { value: null as THREE.Texture | null },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D uTex;
      uniform float uProgress;
      varying vec2 vUv;
      void main() {
        vec4 base = texture2D(uTex, vUv);
        float dist = abs(vUv.x - uProgress);
        float pulse = smoothstep(0.18, 0.0, dist);
        vec3 glow = mix(base.rgb, vec3(0.26, 0.91, 0.48), pulse * 0.85);
        float alpha = base.a;
        gl_FragColor = vec4(glow + vec3(pulse * 0.6), alpha);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
  });
}

// ─── Main Engine ──────────────────────────────────────────────────────────────

export class IntroEngine {
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private composer!: EffectComposer;
  private bloomPass!: UnrealBloomPass;
  private animId = 0;
  private startTime = 0;
  private onDone: () => void;
  private skipped = false;

  // Scene objects
  private particles!: THREE.Points;
  private beam!: THREE.Mesh;
  private logo!: THREE.Mesh;
  private presentsPlane!: THREE.Mesh;
  private fragments: THREE.Mesh[] = [];
  private flashDiv!: HTMLDivElement;
  private pulseMat!: THREE.ShaderMaterial;
  private pulseProgress = { value: -0.2 };

  constructor(canvas: HTMLCanvasElement, flashDiv: HTMLDivElement, onDone: () => void) {
    this.onDone = onDone;
    this.flashDiv = flashDiv;
    this.init(canvas);
  }

  private init(canvas: HTMLCanvasElement) {
    const W = canvas.clientWidth  || window.innerWidth;
    const H = canvas.clientHeight || window.innerHeight;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(W, H);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;

    // Scene & Camera
    this.scene  = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000000);
    this.scene.fog = new THREE.FogExp2(0x000000, 0.08);

    this.camera = new THREE.PerspectiveCamera(60, W / H, 0.1, 200);
    this.camera.position.set(0, 0, 14);
    this.camera.lookAt(0, 0, 0);

    // Post-processing
    this.composer  = new EffectComposer(this.renderer);
    const rPass    = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(W, H), 1.6, 0.4, 0.1);
    this.composer.addPass(rPass);
    this.composer.addPass(this.bloomPass);

    // Build objects
    this.buildParticles();
    this.buildBeam();
    this.buildFragments();
    this.buildLogo();
    this.buildPresents();
    this.buildAmbientLights();

    // Resize
    window.addEventListener("resize", this.onResize);

    this.startTime = performance.now();
    this.tick();
  }

  // ── Particles ───────────────────────────────────────────────────────────────
  private buildParticles() {
    const COUNT = 3000;
    const pos   = new Float32Array(COUNT * 3);
    const col   = new Float32Array(COUNT * 3);
    const colors = [C.green, C.cyan, C.purple, C.white];

    for (let i = 0; i < COUNT; i++) {
      pos[i * 3]     = (Math.random() - 0.5) * 40;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 20;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 40 - 5;
      const c = colors[Math.floor(Math.random() * colors.length)];
      col[i * 3]     = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color",    new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({ size: 0.08, vertexColors: true, transparent: true, opacity: 0 });
    this.particles = new THREE.Points(geo, mat);
    this.scene.add(this.particles);
  }

  // ── Energy Beam ─────────────────────────────────────────────────────────────
  private buildBeam() {
    const geo = new THREE.PlaneGeometry(40, 0.06);
    const mat = new THREE.MeshBasicMaterial({ color: 0x43e97b, transparent: true, opacity: 0, side: THREE.DoubleSide });
    this.beam = new THREE.Mesh(geo, mat);
    this.beam.position.set(0, 0.2, 0);
    this.scene.add(this.beam);
  }

  // ── Logo fragments (small boxes that assemble) ───────────────────────────────
  private buildFragments() {
    const COUNT = 280;
    const geo   = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    for (let i = 0; i < COUNT; i++) {
      const mat  = new THREE.MeshStandardMaterial({ color: C.green, emissive: C.green, emissiveIntensity: 1.5, roughness: 0.2, metalness: 0.8 });
      const mesh = new THREE.Mesh(geo, mat);
      // Start position: random sphere
      const theta = Math.random() * Math.PI * 2;
      const phi   = Math.random() * Math.PI;
      const r     = 6 + Math.random() * 8;
      mesh.position.set(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.sin(phi) * Math.sin(theta) * 0.5,
        r * Math.cos(phi),
      );
      // Target position: spread across logo width
      (mesh as any).targetX = (Math.random() - 0.5) * 6.5;
      (mesh as any).targetY = (Math.random() - 0.5) * 0.9;
      (mesh as any).targetZ = 0;
      (mesh as any).visible = false;
      this.fragments.push(mesh);
      this.scene.add(mesh);
    }
  }

  // ── Logo plane ───────────────────────────────────────────────────────────────
  private buildLogo() {
    const tex = buildLogoTexture();
    this.pulseMat = makePulseMat(this.pulseProgress);
    this.pulseMat.uniforms.uTex.value = tex;
    const geo = new THREE.PlaneGeometry(7.5, 1.9);
    this.logo = new THREE.Mesh(geo, this.pulseMat);
    this.logo.position.set(0, 0, 0);
    this.pulseMat.opacity = 0;
    this.pulseMat.transparent = true;
    this.scene.add(this.logo);
  }

  // ── PRESENTS plane ───────────────────────────────────────────────────────────
  private buildPresents() {
    const tex = buildPresentsTexture();
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, side: THREE.DoubleSide });
    const geo = new THREE.PlaneGeometry(3.5, 0.55);
    this.presentsPlane = new THREE.Mesh(geo, mat);
    this.presentsPlane.position.set(0, -1.5, 0);
    this.scene.add(this.presentsPlane);
  }

  // ── Lights ───────────────────────────────────────────────────────────────────
  private buildAmbientLights() {
    const amb = new THREE.AmbientLight(0x112211, 1.5);
    this.scene.add(amb);

    const key = new THREE.PointLight(0x43e97b, 0, 12);
    key.position.set(0, 3, 5);
    this.scene.add(key);
    (key as any)._key = true;

    const rim = new THREE.PointLight(0x00e5ff, 0, 10);
    rim.position.set(-4, -1, 3);
    this.scene.add(rim);
    (rim as any)._rim = true;
  }

  // ── Main Tick ────────────────────────────────────────────────────────────────
  private tick = () => {
    this.animId = requestAnimationFrame(this.tick);
    const t = (performance.now() - this.startTime) / 1000; // seconds
    this.update(t);
    this.composer.render();
  };

  private update(t: number) {
    const TOTAL = 7.5;
    if (t >= TOTAL && !this.skipped) { this.finish(); return; }

    const partMat  = this.particles.material as THREE.PointsMaterial;
    const beamMat  = this.beam.material as THREE.MeshBasicMaterial;
    const logoMat  = this.logo.material as THREE.ShaderMaterial;
    const presMat  = this.presentsPlane.material as THREE.MeshBasicMaterial;

    // ── Phase 0-0.5s: darkness ─────────────────────────────────────────────
    this.bloomPass.strength = 1.6;

    // ── Phase 0.5-2s: particles emerge ────────────────────────────────────
    if (t > 0.5) {
      const p = clamp01((t - 0.5) / 1.5);
      partMat.opacity = easeOutCubic(p) * 0.75;
      this.particles.rotation.y += 0.0008;
    }

    // ── Phase 1-1.6s: energy beam shoots across ───────────────────────────
    if (t > 1.0 && t < 2.5) {
      const p = clamp01((t - 1.0) / 0.6);
      beamMat.opacity = p < 0.5 ? p * 2 : (1 - p) * 2;
      this.beam.scale.x = 0.01 + p;
    } else {
      beamMat.opacity = 0;
    }

    // ── Phase 2-3s: camera flies forward ─────────────────────────────────
    if (t > 2.0 && t < 4.5) {
      const p = clamp01((t - 2.0) / 2.5);
      const ep = easeInOutQuad(p);
      this.camera.position.z = lerp(14, 8, ep);
      this.camera.rotation.y = Math.sin(p * Math.PI) * 0.06;
    }

    // ── Phase 3-5s: fragments assemble ────────────────────────────────────
    if (t > 3.0) {
      const p = clamp01((t - 3.0) / 2.0);
      const ep = easeOutCubic(p);
      this.fragments.forEach((m) => {
        (m as any).visible = true;
        m.position.x = lerp(m.position.x, (m as any).targetX, 0.04 + ep * 0.06);
        m.position.y = lerp(m.position.y, (m as any).targetY, 0.04 + ep * 0.06);
        m.position.z = lerp(m.position.z, (m as any).targetZ, 0.04 + ep * 0.06);
        m.rotation.x += 0.03 * (1 - ep);
        m.rotation.y += 0.04 * (1 - ep);
        (m.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.5 + ep * 2;
      });
    }

    // ── Phase 4.5-5.5s: logo materialises, fragments fade out ─────────────
    if (t > 4.5) {
      const p = clamp01((t - 4.5) / 1.0);
      logoMat.opacity = easeOutCubic(p);
      // Fade fragments as logo appears
      this.fragments.forEach((m) => {
        (m.material as THREE.MeshStandardMaterial).opacity = 1 - p;
        (m.material as THREE.MeshStandardMaterial).transparent = true;
        if (p > 0.95) (m as any).visible = false;
      });
    }

    // ── Phase 5-6s: energy pulse across logo ─────────────────────────────
    if (t > 5.0 && t < 6.5) {
      const p = clamp01((t - 5.0) / 1.5);
      this.pulseProgress.value = lerp(-0.1, 1.1, p);
      this.pulseMat.uniforms.uProgress.value = this.pulseProgress.value;
      this.bloomPass.strength = lerp(1.6, 3.2, Math.sin(p * Math.PI));
    }

    // ── Phase 5.8-6.5s: logo camera slight orbit + zoom ──────────────────
    if (t > 5.8 && t < 7.0) {
      const p = clamp01((t - 5.8) / 1.2);
      const ep = easeInOutQuad(p);
      this.camera.position.z = lerp(8, 5.5, ep);
      this.camera.position.x = Math.sin(ep * 0.4) * 1.2;
      this.camera.lookAt(0, 0, 0);
    }

    // ── Phase 6.0-6.8s: PRESENTS fades in ────────────────────────────────
    if (t > 6.0 && t < 7.0) {
      const p = clamp01((t - 6.0) / 0.7);
      presMat.opacity = easeOutCubic(p);
    }

    // ── Phase 6.8-7.5s: bloom spike + white flash ─────────────────────────
    if (t > 6.8) {
      const p = clamp01((t - 6.8) / 0.7);
      this.bloomPass.strength = lerp(3.0, 6.0, p);
      const flashOpacity = easeOutCubic(p);
      this.flashDiv.style.opacity = String(flashOpacity);
      // Update light intensities for dynamic flash
      this.scene.traverse((obj) => {
        if (obj instanceof THREE.PointLight) obj.intensity = lerp(0, 20, p);
      });
    }
  }

  // ── Finish ───────────────────────────────────────────────────────────────────
  private finish() {
    if (this.skipped) return;
    this.skipped = true;
    // White flash: hold for 300ms then call onDone
    this.flashDiv.style.transition = "opacity 0.3s ease-in";
    this.flashDiv.style.opacity    = "1";
    setTimeout(() => this.onDone(), 320);
  }

  // ── Public: skip ─────────────────────────────────────────────────────────────
  skip() {
    if (this.skipped) return;
    this.finish();
  }

  // ── Resize ───────────────────────────────────────────────────────────────────
  private onResize = () => {
    const W = window.innerWidth, H = window.innerHeight;
    this.camera.aspect = W / H;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(W, H);
    this.composer.setSize(W, H);
  };

  // ── Cleanup ──────────────────────────────────────────────────────────────────
  dispose() {
    cancelAnimationFrame(this.animId);
    window.removeEventListener("resize", this.onResize);
    this.renderer.dispose();
    this.composer.dispose();
  }
}
