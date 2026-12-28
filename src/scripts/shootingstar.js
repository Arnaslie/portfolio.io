import * as THREE from 'three';
import { gsap } from 'gsap';

// ─── Shooting star: one streak across a page's art panel ────────────────────
// LESSON: nothing here moves. The quad covers the whole flight path and stays
// put; the shader draws a bright head at `uProgress` along it with a tail
// fading out behind. One number animates, so GSAP can drive it like any tween.
const WHITE = new THREE.Color(0xffffff);
const DURATION = 0.9;
const TAIL = 0.45;  // tail length, as a fraction of the path
const DEPTH = 1.5;  // how far behind its shape the star flies
// Each page's fall across its panel: start and end height, as fractions of the
// panel's height from its centre. Always right → left, the way the book reads.
const PATHS = [
  [0.42, 0.02],
  [0.44, 0.12],
  [0.34, -0.08],
  [0.46, 0.06],
  [0.4, -0.02],
  [0.36, 0.1],
];

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const fragmentShader = /* glsl */ `
  varying vec2 vUv;
  uniform vec3 uColor;
  uniform vec2 uSize;      // quad length and thickness, in world units
  uniform float uProgress; // 0 = not yet in, 1 = head and tail both gone
  void main() {
    float tail = uSize.x * ${TAIL.toFixed(2)};
    float x = vUv.x * uSize.x;
    float y = (vUv.y - 0.5) * uSize.y;
    float behind = uProgress * (uSize.x + tail) - x; // distance back from the head

    float along = clamp(1.0 - behind / tail, 0.0, 1.0) * step(0.0, behind);
    float width = uSize.y * mix(0.006, 0.02, along); // tapers to a thread
    float streak = along * along * exp(-(y * y) / (width * width));

    float d = length(vec2(behind, y)) / uSize.y;
    float head = exp(-d * d * 4000.0) * 1.5 + exp(-d * 28.0) * 0.45;

    // Burn in and out at the ends of the path, and reach zero at the quad's edge.
    float ends = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
    float sides = smoothstep(0.5, 0.35, abs(vUv.y - 0.5));
    float glow = (streak + head) * ends * sides;
    gl_FragColor = vec4(mix(uColor, vec3(1.0), clamp(head + streak * 0.5, 0.0, 1.0)), glow);
  }`;

export function createShootingStar(color, index) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: color.clone().lerp(WHITE, 0.35) },
        uSize: { value: new THREE.Vector2(1, 1) },
        uProgress: { value: 0 },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false, // still depth-tested, so it passes behind the wireframe
    })
  );
  mesh.visible = false;
  const [from, to] = PATHS[index % PATHS.length];

  return {
    mesh,
    depth: DEPTH,
    // Stretch the path corner to corner over a panel (centre + size, world units).
    layout(x, y, z, panelW, panelH) {
      const dx = -panelW;
      const dy = (to - from) * panelH;
      const length = Math.hypot(dx, dy);
      const thickness = Math.min(panelW, panelH) * 0.3;
      mesh.position.set(x, y + ((from + to) / 2) * panelH, z);
      mesh.rotation.z = Math.atan2(dy, dx);
      mesh.scale.set(length, thickness, 1);
      mesh.material.uniforms.uSize.value.set(length, thickness);
    },
    // A paused one-shot; restart() it to launch the star.
    createFlight() {
      const progress = mesh.material.uniforms.uProgress;
      return gsap.fromTo(progress, { value: 0 }, {
        value: 1,
        duration: DURATION,
        ease: 'sine.inOut',
        paused: true,
        onUpdate: () => { mesh.visible = progress.value > 0 && progress.value < 1; },
      });
    },
  };
}
