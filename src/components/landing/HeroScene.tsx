"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import type { MotionValue } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

/* ────────────────────────────────────────────────────────────────────────────
 * Palette (kept in sync with the landing tokens in globals.css)
 * ────────────────────────────────────────────────────────────────────────── */

const NIGHT = "#07080d";
const LIME = "#d7f75b";
const INDIGO = "#7c6dff";
const CORAL = "#ff7a59";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * Reads the OS preference at mount (before the first frame is configured) and
 * follows later changes, so a reduced-motion visitor never sees an animated
 * frame.
 */
function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia(REDUCED_MOTION_QUERY).matches,
  );

  useEffect(() => {
    const query = window.matchMedia(REDUCED_MOTION_QUERY);
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  return reduced;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Canvas-generated artifact textures
 *
 * Rendered once on the client (this module is never part of the server HTML),
 * so there is no remote texture fetch and no extra asset weight.
 * ────────────────────────────────────────────────────────────────────────── */

const CARD_TEXTURE_W = 720;
const CARD_TEXTURE_H = 440;

type CardKind = "slides" | "report" | "research";

const CARD_SPECS: Record<
  CardKind,
  {
    label: string;
    badge: string;
    accent: string;
    title: [string, string];
    meta: string;
  }
> = {
  slides: {
    label: "SLIDE DECK",
    badge: "PPTX",
    accent: LIME,
    title: ["DBMS", "Normalization"],
    meta: "10 slides · speaker notes",
  },
  report: {
    label: "REPORT",
    badge: "DOCX",
    accent: INDIGO,
    title: ["Lab report", "Enzyme kinetics"],
    meta: "6 sections · APA format",
  },
  research: {
    label: "RESEARCH",
    badge: "SOURCES",
    accent: CORAL,
    title: ["Research", "brief"],
    meta: "3 sources cited",
  },
};

function withAlpha(hex: string, alpha: number) {
  const value = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCardBody(
  ctx: CanvasRenderingContext2D,
  kind: CardKind,
  accent: string,
) {
  const font = "Inter, system-ui, sans-serif";

  if (kind === "slides") {
    for (let i = 0; i < 3; i += 1) {
      const x = 44 + i * 216;
      roundRect(ctx, x, 330, 196, 76, 12);
      ctx.fillStyle = "rgba(255,255,255,0.05)";
      ctx.fill();

      roundRect(ctx, x, 330, 196, 7, 4);
      ctx.fillStyle = withAlpha(accent, i === 0 ? 0.9 : 0.3);
      ctx.fill();

      roundRect(ctx, x + 16, 352, 118 - i * 16, 7, 4);
      ctx.fillStyle = "rgba(226,229,240,0.3)";
      ctx.fill();

      roundRect(ctx, x + 16, 370, 84, 6, 3);
      ctx.fillStyle = "rgba(226,229,240,0.16)";
      ctx.fill();
    }
    return;
  }

  if (kind === "report") {
    const widths = [244, 176, 296];
    widths.forEach((w, i) => {
      const y = 332 + i * 25;
      roundRect(ctx, 44, y, 8, 8, 4);
      ctx.fillStyle = withAlpha(accent, 0.75);
      ctx.fill();

      roundRect(ctx, 64, y, w, 8, 4);
      ctx.fillStyle = "rgba(226,229,240,0.22)";
      ctx.fill();
    });

    ctx.font = `500 20px ${font}`;
    ctx.fillStyle = "rgba(170,176,198,0.7)";
    ctx.fillText("Introduction · Methods · Results · Discussion", 44, 408);
    return;
  }

  const chips = ["IEEE", "ACM", "NIST"];
  ctx.font = `600 20px ${font}`;
  ctx.textBaseline = "middle";
  let x = 44;
  for (const chip of chips) {
    const w = ctx.measureText(chip).width + 42;
    roundRect(ctx, x, 336, w, 44, 22);
    ctx.fillStyle = withAlpha(accent, 0.12);
    ctx.fill();
    ctx.strokeStyle = withAlpha(accent, 0.45);
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.fillText(chip, x + 21, 359);

    x += w + 14;
  }
  ctx.textBaseline = "alphabetic";
}

function createCardTexture(kind: CardKind): THREE.CanvasTexture {
  const spec = CARD_SPECS[kind];
  const canvas = document.createElement("canvas");
  canvas.width = CARD_TEXTURE_W;
  canvas.height = CARD_TEXTURE_H;

  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const fonts = "Inter, system-ui, sans-serif";

  // Base slab.
  roundRect(ctx, 0, 0, CARD_TEXTURE_W, CARD_TEXTURE_H, 36);
  const base = ctx.createLinearGradient(0, 0, CARD_TEXTURE_W, CARD_TEXTURE_H);
  base.addColorStop(0, "#161927");
  base.addColorStop(1, "#0a0b12");
  ctx.fillStyle = base;
  ctx.fill();

  // Accent wash from the top-left corner.
  const wash = ctx.createRadialGradient(130, 0, 0, 130, 0, 560);
  wash.addColorStop(0, withAlpha(spec.accent, 0.2));
  wash.addColorStop(1, withAlpha(spec.accent, 0));
  roundRect(ctx, 0, 0, CARD_TEXTURE_W, CARD_TEXTURE_H, 36);
  ctx.fillStyle = wash;
  ctx.fill();

  // Hairline accent border.
  roundRect(ctx, 2, 2, CARD_TEXTURE_W - 4, CARD_TEXTURE_H - 4, 34);
  ctx.strokeStyle = withAlpha(spec.accent, 0.42);
  ctx.lineWidth = 3;
  ctx.stroke();

  // Header: icon + label.
  roundRect(ctx, 44, 46, 24, 24, 7);
  ctx.fillStyle = spec.accent;
  ctx.fill();

  ctx.font = `600 21px ${fonts}`;
  ctx.fillStyle = "rgba(226,229,240,0.66)";
  ctx.textBaseline = "middle";
  ctx.fillText(spec.label, 82, 59);

  // Format badge.
  const badgeWidth = Math.max(110, spec.badge.length * 17 + 46);
  const badgeX = CARD_TEXTURE_W - 44 - badgeWidth;
  roundRect(ctx, badgeX, 38, badgeWidth, 46, 14);
  ctx.fillStyle = withAlpha(spec.accent, 0.14);
  ctx.fill();
  ctx.strokeStyle = withAlpha(spec.accent, 0.5);
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.font = `600 20px ${fonts}`;
  ctx.fillStyle = spec.accent;
  ctx.textAlign = "center";
  ctx.fillText(spec.badge, badgeX + badgeWidth / 2, 62);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  // Title.
  ctx.font = `700 45px "Space Grotesk", ${fonts}`;
  ctx.fillStyle = "#f4f5f9";
  ctx.fillText(spec.title[0], 44, 208);
  ctx.fillStyle = spec.accent;
  ctx.fillText(spec.title[1], 44, 262);

  // Meta line.
  ctx.font = `500 21px ${fonts}`;
  ctx.fillStyle = "rgba(170,176,198,0.86)";
  ctx.fillText(spec.meta, 44, 304);

  drawCardBody(ctx, kind, spec.accent);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  return texture;
}

function createHaloTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const gradient = ctx.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2,
  );
  gradient.addColorStop(0, "rgba(124,109,255,0.55)");
  gradient.addColorStop(0.32, "rgba(124,109,255,0.24)");
  gradient.addColorStop(0.62, "rgba(215,247,91,0.1)");
  gradient.addColorStop(1, "rgba(7,8,13,0)");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Geometry helpers
 * ────────────────────────────────────────────────────────────────────────── */

/** Icosahedron with a gentle, deterministic vertex distortion. */
const ORB_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vHeight;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vView = normalize(cameraPosition - worldPosition.xyz);
    vHeight = position.y;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const ORB_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uDeep;
  uniform vec3 uIndigo;
  uniform vec3 uLime;

  varying vec3 vNormal;
  varying vec3 vView;
  varying float vHeight;

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vView);

    // Bright rim where the surface turns away from the camera.
    float rim = pow(1.0 - clamp(dot(normal, viewDir), 0.0, 1.0), 2.0);
    float height = clamp(vHeight * 0.5 + 0.5, 0.0, 1.0);

    vec3 base = mix(uDeep, uIndigo * 0.32, height * 0.55);

    // Indigo along the lower edge, lime toward the top — brand-coloured rim.
    vec3 rimColor = mix(
      uIndigo,
      uLime,
      smoothstep(0.25, 0.95, height * 0.75 + rim * 0.35)
    );
    vec3 color = base + rimColor * rim * 0.95;

    gl_FragColor = vec4(color, 1.0);
  }
`;

/** Deterministic PRNG so particle placement is stable between renders. */
function createSeededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sphere with a gentle, deterministic vertex distortion (smooth normals). */
function createOrbGeometry() {
  const geometry = new THREE.SphereGeometry(1, 96, 64);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const vertex = new THREE.Vector3();
  const direction = new THREE.Vector3();

  for (let i = 0; i < position.count; i += 1) {
    vertex.fromBufferAttribute(position, i);
    direction.copy(vertex).normalize();
    const distortion =
      1 +
      0.045 *
        Math.sin(vertex.x * 3.7 + vertex.y * 2.9) *
        Math.cos(vertex.z * 4.1) +
      0.025 * Math.sin(vertex.y * 6.3 + vertex.z * 1.9);

    vertex.copy(direction).multiplyScalar(distortion);
    position.setXYZ(i, vertex.x, vertex.y, vertex.z);
  }

  geometry.computeVertexNormals();
  return geometry;
}

function createGridGeometry() {
  const extent = 12;
  const step = 0.75;
  const y = -2.25;
  const points: number[] = [];

  for (let i = -extent; i <= extent; i += step) {
    points.push(-extent, y, i, extent, y, i);
    points.push(i, y, -extent, i, y, extent);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(points, 3),
  );
  return geometry;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Scene pieces
 * ────────────────────────────────────────────────────────────────────────── */

const CARD_LAYOUT = [
  { kind: "slides", angle: 0.5, y: 0.98, phase: 0 },
  { kind: "report", angle: 2.6, y: -0.88, phase: 1.7 },
  // Starts left-and-slightly-behind so all three cards read at first glance.
  { kind: "research", angle: 3.55, y: 0.24, phase: 3.2 },
] as const;

function ArtifactCards({
  compact,
  reduced,
}: {
  compact: boolean;
  reduced: boolean;
}) {
  const groups = useRef<Array<THREE.Group | null>>([]);

  const textures = useMemo(
    () => ({
      slides: createCardTexture("slides"),
      report: createCardTexture("report"),
      research: createCardTexture("research"),
    }),
    [],
  );

  useEffect(() => {
    return () => {
      Object.values(textures).forEach((texture) => texture.dispose());
    };
  }, [textures]);

  useFrame((state) => {
    if (reduced) return;

    const elapsed = state.clock.elapsedTime;
    const speed = compact ? 0.055 : 0.1;
    const radius = compact ? 1.62 : 1.74;

    CARD_LAYOUT.forEach((card, index) => {
      const group = groups.current[index];
      if (!group) return;

      const angle = card.angle + elapsed * speed;
      group.position.set(
        Math.cos(angle) * radius,
        card.y + Math.sin(elapsed * 0.55 + card.phase) * (compact ? 0.035 : 0.11),
        Math.sin(angle) * radius * 0.7,
      );
      group.quaternion.copy(state.camera.quaternion);
    });
  });

  return (
    <>
      {CARD_LAYOUT.map((card, index) => {
        const radius = compact ? 1.62 : 1.74;
        return (
          <group
            key={card.kind}
            ref={(element) => {
              groups.current[index] = element;
            }}
            position={[
              Math.cos(card.angle) * radius,
              card.y,
              Math.sin(card.angle) * radius * 0.7,
            ]}
          >
            <mesh position={[0, 0, -0.025]}>
              <boxGeometry args={[1.42, 0.88, 0.035]} />
              <meshStandardMaterial
                color="#1b1e2b"
                roughness={0.45}
                metalness={0.35}
              />
            </mesh>
            <mesh>
              <planeGeometry args={[1.4, 0.855]} />
              <meshBasicMaterial
                map={textures[card.kind]}
                toneMapped={false}
              />
            </mesh>
          </group>
        );
      })}
    </>
  );
}

function Orb({ reduced }: { reduced: boolean }) {
  const orbRef = useRef<THREE.Group>(null);
  const ringARef = useRef<THREE.Group>(null);
  const ringBRef = useRef<THREE.Group>(null);
  const dotRef = useRef<THREE.Mesh>(null);
  const geometry = useMemo(() => createOrbGeometry(), []);
  const haloTexture = useMemo(() => createHaloTexture(), []);
  const orbUniforms = useMemo(
    () => ({
      uDeep: { value: new THREE.Color("#0a0c18") },
      uIndigo: { value: new THREE.Color(INDIGO) },
      uLime: { value: new THREE.Color(LIME) },
    }),
    [],
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
      haloTexture.dispose();
    };
  }, [geometry, haloTexture]);

  useFrame((state, delta) => {
    if (reduced) return;

    const elapsed = state.clock.elapsedTime;

    if (orbRef.current) {
      orbRef.current.rotation.y += delta * 0.12;
      orbRef.current.rotation.x = Math.sin(elapsed * 0.24) * 0.09;
      orbRef.current.position.y = Math.sin(elapsed * 0.55) * 0.07;
    }

    if (ringARef.current) ringARef.current.rotation.z += delta * 0.07;
    if (ringBRef.current) ringBRef.current.rotation.z -= delta * 0.045;

    if (dotRef.current) {
      const angle = elapsed * 0.5;
      dotRef.current.position.set(
        Math.cos(angle) * 1.5,
        Math.sin(angle) * 1.5,
        0,
      );
    }
  });

  return (
    <group position={[0, 0, 0]}>
      {/* Soft additive halo behind the orb (also the glow in the fallback). */}
      <mesh>
        <planeGeometry args={[4.3, 4.3]} />
        <meshBasicMaterial
          map={haloTexture}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>

      <group ref={orbRef}>
        {/* Dark core with a lime/indigo fresnel rim. */}
        <mesh geometry={geometry}>
          <shaderMaterial
            vertexShader={ORB_VERTEX_SHADER}
            fragmentShader={ORB_FRAGMENT_SHADER}
            uniforms={orbUniforms}
          />
        </mesh>
      </group>

      {/* Orbit rings + one traveling light. */}
      <group ref={ringARef} rotation={[Math.PI / 2.35, 0.22, 0]}>
        <mesh>
          <torusGeometry args={[1.5, 0.006, 8, 180]} />
          <meshBasicMaterial color={LIME} transparent opacity={0.42} />
        </mesh>
        <mesh ref={dotRef}>
          <sphereGeometry args={[0.035, 12, 12]} />
          <meshBasicMaterial
            color={LIME}
            toneMapped={false}
            blending={THREE.AdditiveBlending}
            transparent
          />
        </mesh>
      </group>

      <group ref={ringBRef} rotation={[Math.PI / 1.72, -0.5, 0.5]}>
        <mesh>
          <torusGeometry args={[1.68, 0.004, 8, 180]} />
          <meshBasicMaterial color={INDIGO} transparent opacity={0.32} />
        </mesh>
      </group>
    </group>
  );
}

function Starfield({
  count,
  color,
  size,
  opacity,
}: {
  count: number;
  color: string;
  size: number;
  opacity: number;
}) {
  const positions = useMemo(() => {
    const random = createSeededRandom(count);
    const values = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const radius = 3.2 + random() * 8.5;
      const theta = random() * Math.PI * 2;
      const phi = Math.acos(2 * random() - 1);
      values[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      values[i * 3 + 1] = (random() - 0.5) * 9;
      values[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta) * 0.9;
    }
    return values;
  }, [count]);

  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={size}
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

function FloorGrid() {
  const geometry = useMemo(() => createGridGeometry(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <lineSegments geometry={geometry} position={[0, 0, 0]}>
      <lineBasicMaterial color="#1f2438" transparent opacity={0.5} />
    </lineSegments>
  );
}

function Rig({
  scrollProgress,
  compact,
  reduced,
}: {
  scrollProgress: MotionValue<number>;
  compact: boolean;
  reduced: boolean;
}) {
  const pointer = useRef({ x: 0, y: 0 });
  const target = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (reduced) return;

    const onPointerMove = (event: PointerEvent) => {
      target.current.x = (event.clientX / window.innerWidth) * 2 - 1;
      target.current.y = (event.clientY / window.innerHeight) * 2 - 1;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, [reduced]);

  useFrame((state, delta) => {
    if (reduced) return;

    const smoothing = Math.min(1, delta * 2.4);
    pointer.current.x += (target.current.x - pointer.current.x) * smoothing;
    pointer.current.y += (target.current.y - pointer.current.y) * smoothing;

    const scroll = scrollProgress.get();
    const amplitude = compact ? 0.4 : 0.75;

    state.camera.position.x = pointer.current.x * amplitude * 0.42;
    state.camera.position.y =
      0.1 - pointer.current.y * amplitude * 0.26 + scroll * 0.85;
    state.camera.position.z = 7.6 - scroll * 0.4;
    state.camera.lookAt(0, scroll * 0.15, 0);
  });

  return null;
}

function SceneContent({
  compact,
  reduced,
  scrollProgress,
}: {
  compact: boolean;
  reduced: boolean;
  scrollProgress: MotionValue<number>;
}) {
  return (
    <>
      <fog attach="fog" args={[NIGHT, 7.5, 17]} />

      <ambientLight intensity={0.45} />
      <directionalLight position={[3, 5, 6]} intensity={0.85} />
      <pointLight
        position={[-3.5, -1.5, 3]}
        intensity={6}
        distance={16}
        color={INDIGO}
      />
      <pointLight
        position={[2.8, 2.2, -2.5]}
        intensity={4}
        distance={14}
        color={LIME}
      />

      <Orb reduced={reduced} />
      <ArtifactCards compact={compact} reduced={reduced} />

      <FloorGrid />
      <Starfield
        count={compact ? 170 : 520}
        color="#8f97b8"
        size={0.026}
        opacity={0.62}
      />
      <Starfield
        count={compact ? 40 : 110}
        color={LIME}
        size={0.038}
        opacity={0.5}
      />

      <Rig
        scrollProgress={scrollProgress}
        compact={compact}
        reduced={reduced}
      />
    </>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
 * Public component
 * ────────────────────────────────────────────────────────────────────────── */

export default function HeroScene({
  scrollProgress,
  onReady,
}: {
  scrollProgress: MotionValue<number>;
  onReady?: () => void;
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  const [compact] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 767px)").matches,
  );
  const [inView, setInView] = useState(true);
  const [documentVisible, setDocumentVisible] = useState(true);
  const [painted, setPainted] = useState(false);

  // Pause the render loop whenever the scene leaves the viewport.
  useEffect(() => {
    const element = wrapperRef.current;
    if (!element || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: "160px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Pause the render loop when the tab is hidden.
  useEffect(() => {
    const onVisibilityChange = () =>
      setDocumentVisible(!document.hidden);

    onVisibilityChange();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  const handleCreated = () => {
    // Wait for the first painted frames before fading the CSS fallback out.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setPainted(true);
        onReady?.();
      });
    });
  };

  const frameloop = reducedMotion
    ? "demand"
    : inView && documentVisible
      ? "always"
      : "never";

  return (
    <div ref={wrapperRef} className="absolute inset-0" aria-hidden="true">
      <div
        className="h-full w-full transition-opacity duration-700 ease-out"
        style={{ opacity: painted ? 1 : 0 }}
      >
        <Canvas
          flat
          dpr={[1, 1.75]}
          frameloop={frameloop}
          camera={{ position: [0, 0.1, 7.6], fov: 40, near: 0.1, far: 40 }}
          gl={{
            alpha: true,
            antialias: true,
            powerPreference: "high-performance",
          }}
          style={{ pointerEvents: "none" }}
          onCreated={handleCreated}
        >
          <SceneContent
            compact={compact}
            reduced={reducedMotion}
            scrollProgress={scrollProgress}
          />
        </Canvas>
      </div>
    </div>
  );
}
