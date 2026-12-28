import * as THREE from 'three';
import { gsap } from 'gsap';
import { createPageTrigger } from './reveal.js';

// ─── Star birth: every shape bursts out of a small bright star ──────────────
// LESSON: three things want to write to a mesh's transform: the panel fit
// (position + scale), the idle spin (rotation) and this entrance (scale +
// rotation). Nesting gives each its own node, so they multiply, not overwrite:
//   pivot (panel fit) → birth (entrance) → object (idle spin)
//                     → star  (the glow, a sibling so it never shrinks or spins)
const UNBORN = 0.001;       // not 0: a zero-length fat line has no direction
const STAR_IDLE = 0.4;      // star size while it waits for its page
const WHITE = new THREE.Color(0xffffff);

const glowVertex = /* glsl */ `
  varying vec2 vPos;
  void main() {
    vPos = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const glowFragment = /* glsl */ `
  varying vec2 vPos;
  uniform vec3 uColor;
  uniform float uAlpha;
  void main() {
    float d = length(vPos);
    float core = exp(-d * d * 900.0);
    float halo = exp(-d * 9.0) * 0.55;
    // Four thin diffraction spikes, like a bright star through a telescope.
    vec2 a = abs(vPos);
    float spikes = exp(-a.y * 110.0 - a.x * 6.0) + exp(-a.x * 110.0 - a.y * 6.0);
    float edge = smoothstep(1.0, 0.6, d); // reach zero before the quad ends
    float glow = (core * 1.5 + halo + spikes * 0.6) * edge * uAlpha;
    gl_FragColor = vec4(mix(uColor, vec3(1.0), clamp(core + spikes * 0.6, 0.0, 1.0)), glow);
  }`;

// Wrap a shape in its pivot/birth nodes and hang a star at its centre.
export function wrapInStar(object, size) {
  const mats = [];
  object.traverse((o) => { if (o.material) mats.push(o.material); });
  const colors = mats.map((m) => m.color.clone());

  const star = new THREE.Mesh(
    new THREE.PlaneGeometry(size * 1.6, size * 1.6), // the camera never rotates, so this always faces it
    new THREE.ShaderMaterial({
      uniforms: { uColor: { value: colors[0].clone().lerp(WHITE, 0.35) }, uAlpha: { value: 0 } },
      vertexShader: glowVertex,
      fragmentShader: glowFragment,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
    })
  );
  star.renderOrder = 1; // glow over the wireframe

  const birth = new THREE.Group();
  birth.add(object);
  const pivot = new THREE.Group();
  pivot.add(birth, star);

  // heat 1 = white-hot, 0 = the shape's own colour
  const setHeat = (heat) => mats.forEach((m, i) => m.color.copy(colors[i]).lerp(WHITE, heat));
  return { pivot, birth, star, setHeat, color: colors[0] };
}

export function initStarBirth({ actors, pageStep }) {
  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    actors.forEach(({ birth, star, setHeat, shootingStar }, i) => {
      const alpha = star.material.uniforms.uAlpha;
      const heat = { value: 1 };
      const tl = gsap.timeline({ paused: true });

      // The star swells while the page is still gliding in…
      tl.fromTo(star.scale, { x: STAR_IDLE, y: STAR_IDLE }, { x: 1, y: 1, duration: 0.35, ease: 'power2.in' }, 0)
        .fromTo(alpha, { value: 0.8 }, { value: 1, duration: 0.35, ease: 'power2.in' }, 0)
        // …then the shape bursts out of it, unwinding into its idle spin.
        .addLabel('burst', 0.35)
        .fromTo(birth.scale, { x: UNBORN, y: UNBORN, z: UNBORN }, { x: 1, y: 1, z: 1, duration: 1.8, ease: 'expo.out' }, 'burst')
        .fromTo(birth.rotation, { y: -Math.PI }, { y: 0, duration: 1.8, ease: 'expo.out' }, 'burst')
        // The flare outlives the burst a little, and the lines cool from white.
        .to(star.scale, { x: 1.8, y: 1.8, duration: 1.2, ease: 'expo.out' }, 'burst')
        .to(alpha, { value: 0, duration: 1.2, ease: 'power2.out' }, 'burst')
        .fromTo(heat, { value: 1 }, { value: 0, duration: 1.2, ease: 'power2.out', onUpdate: () => setHeat(heat.value) }, 'burst');
      setHeat(1);

      // Once the flare has faded and the shape stands, a shooting star crosses
      // behind it. LESSON: leaving a page plays `tl` backwards. A star inside
      // `tl` would fly in reverse and hold up the shape's exit, so `tl` only
      // launches it, and only on the way forwards.
      const flight = shootingStar.createFlight();
      tl.call(() => { if (!tl.reversed()) flight.restart(); }, null, 'burst+=1.25');

      createPageTrigger(tl, i, pageStep);
    });

    // Reduced motion switched on mid-visit: leave every shape fully formed.
    return () => actors.forEach(({ birth, star, setHeat, shootingStar }) => {
      birth.scale.setScalar(1);
      birth.rotation.y = 0;
      star.material.uniforms.uAlpha.value = 0;
      setHeat(0);
      shootingStar.mesh.visible = false;
    });
  });
}
