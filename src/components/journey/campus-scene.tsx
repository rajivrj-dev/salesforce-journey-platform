"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls, RoundedBox, Sparkles } from "@react-three/drei";
import * as THREE from "three";
import type { JourneyLevel } from "./types";

type Props = {
  levels: JourneyLevel[];
  selected: string | null;
  current: string;
  onSelect: (slug: string) => void;
  reducedMotion: boolean;
};

const CYAN = new THREE.Color("#2453e0");
const AMBER = new THREE.Color("#e09b1a");
const FROST = new THREE.Color("#c5d1e8");

/** Lay the levels out on a rising spiral around the island, Level 0 at the front. */
function positionFor(i: number, total: number): [number, number, number] {
  const angle = Math.PI / 2 + (i / total) * Math.PI * 1.7;
  const radius = 5.2 - i * 0.28;
  return [Math.cos(angle) * radius, i * 0.32, Math.sin(angle) * radius];
}

function Building({
  level,
  index,
  position,
  isSelected,
  isCurrent,
  onSelect,
  reducedMotion,
}: {
  level: JourneyLevel;
  index: number;
  position: [number, number, number];
  isSelected: boolean;
  isCurrent: boolean;
  onSelect: () => void;
  reducedMotion: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const open = level.status === "available";
  const height = 0.9 + index * 0.38;
  const glow = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    if (!glow.current || reducedMotion) return;
    const pulse = open ? 0.55 + Math.sin(clock.elapsedTime * 2 + index) * 0.25 : 0.05;
    glow.current.emissiveIntensity = hovered || isSelected ? 1.4 : pulse;
  });

  const color = open ? CYAN : FROST;

  return (
    <group position={position}>
      {/* plinth */}
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <cylinderGeometry args={[0.95, 1.05, 0.12, 6]} />
        <meshStandardMaterial color={isSelected ? "#b9cffd" : "#e3e9f5"} metalness={0.1} roughness={0.8} />
      </mesh>

      {/* tower */}
      <RoundedBox
        args={[0.9, height, 0.9]}
        radius={0.08}
        position={[0, 0.12 + height / 2, 0]}
        castShadow
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = "";
        }}
      >
        <meshPhysicalMaterial
          color={open ? "#ffffff" : "#e3e9f5"}
          metalness={open ? 0.1 : 0}
          roughness={open ? 0.4 : 0.2}
          transmission={open ? 0 : 0.4}
          thickness={0.5}
          transparent
          opacity={open ? 1 : 0.7}
        />
      </RoundedBox>

      {/* glowing window band */}
      <mesh position={[0, 0.12 + height * 0.62, 0]}>
        <boxGeometry args={[0.93, height * 0.5, 0.93]} />
        <meshStandardMaterial
          ref={glow}
          color={color}
          emissive={color}
          emissiveIntensity={open ? 0.35 : 0}
          transparent
          opacity={open ? 0.85 : 0.25}
        />
      </mesh>

      {/* roof beacon */}
      <mesh position={[0, 0.25 + height, 0]}>
        <octahedronGeometry args={[0.14]} />
        <meshStandardMaterial color={open ? AMBER : FROST} emissive={open ? AMBER : FROST} emissiveIntensity={open ? 1 : 0.1} />
      </mesh>

      {/* you-are-here marker */}
      {isCurrent && <Marker y={0.9 + height} reducedMotion={reducedMotion} />}

      {/* label */}
      <Html position={[0, 0.5 + height + (isCurrent ? 0.9 : 0.3), 0]} center distanceFactor={9} zIndexRange={[10, 0]}>
        <div
          aria-hidden
          className={`pointer-events-none select-none whitespace-nowrap rounded-md border px-2 py-1 text-center font-sans shadow-lg backdrop-blur transition ${
            hovered || isSelected
              ? "scale-110 border-brand-500 bg-white text-ink-900"
              : "border-ink-100 bg-white/90 text-ink-700"
          }`}
        >
          <div className="font-mono text-[10px] uppercase tracking-widest text-brand-600">Level {level.number}</div>
          <div className="text-xs font-semibold">{level.rank}</div>
          {!open && <div className="text-[10px] text-ink-500">Locked</div>}
        </div>
      </Html>
    </group>
  );
}

function Marker({ y, reducedMotion }: { y: number; reducedMotion: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!ref.current || reducedMotion) return;
    ref.current.position.y = y + Math.sin(clock.elapsedTime * 3) * 0.12;
    ref.current.rotation.y = clock.elapsedTime;
  });
  return (
    <mesh ref={ref} position={[0, y, 0]} rotation={[Math.PI, 0, 0]}>
      <coneGeometry args={[0.18, 0.4, 4]} />
      <meshStandardMaterial color="#e09b1a" emissive="#e09b1a" emissiveIntensity={0.6} />
    </mesh>
  );
}

/** Glowing path segments that connect the buildings in order. */
function Path({ points, openCount }: { points: [number, number, number][]; openCount: number }) {
  const segments = useMemo(
    () =>
      points.slice(0, -1).map((p, i) => {
        const a = new THREE.Vector3(...p);
        const b = new THREE.Vector3(...points[i + 1]);
        const mid = a.clone().add(b).multiplyScalar(0.5);
        const len = a.distanceTo(b);
        const dir = b.clone().sub(a).normalize();
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
        return { mid, len, quat, lit: i < openCount - 1 };
      }),
    [points, openCount],
  );
  return (
    <>
      {segments.map((s, i) => (
        <mesh key={i} position={[s.mid.x, s.mid.y + 0.06, s.mid.z]} quaternion={s.quat}>
          <boxGeometry args={[0.18, 0.04, s.len - 1.6]} />
          <meshStandardMaterial
            color={s.lit ? CYAN : "#c5d1e8"}
            emissive={s.lit ? CYAN : "#000000"}
            emissiveIntensity={s.lit ? 0.3 : 0}
          />
        </mesh>
      ))}
    </>
  );
}

/** Glide the orbit target toward the selected building. */
function CameraRig({ target, reducedMotion }: { target: THREE.Vector3; reducedMotion: boolean }) {
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;
  useFrame((_, delta) => {
    if (!controls) return;
    const t = reducedMotion ? 1 : 1 - Math.exp(-delta * 3);
    controls.target.lerp(target, t);
    controls.update();
  });
  return null;
}

function Island() {
  return (
    <group>
      <mesh position={[0, -0.35, 0]} receiveShadow>
        <cylinderGeometry args={[7, 6.2, 0.7, 48]} />
        <meshStandardMaterial color="#f8fafc" metalness={0} roughness={0.9} />
      </mesh>
      <mesh position={[0, -1.6, 0]}>
        <coneGeometry args={[6.2, 2.4, 48]} />
        <meshStandardMaterial color="#c5d1e8" roughness={1} />
      </mesh>
      {/* rim light ring */}
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[6.85, 7, 96]} />
        <meshBasicMaterial color={CYAN} transparent opacity={0.35} />
      </mesh>
      <gridHelper args={[13, 26, "#dbe7ff", "#eef2fa"]} position={[0, 0.005, 0]} />
    </group>
  );
}

export default function CampusScene({ levels, selected, current, onSelect, reducedMotion }: Props) {
  const points = useMemo(() => levels.map((_, i) => positionFor(i, levels.length)), [levels]);
  const selIndex = levels.findIndex((l) => l.slug === selected);
  const target = useMemo(() => {
    if (selIndex < 0) return new THREE.Vector3(0, 2, 0);
    const [x, y, z] = points[selIndex];
    return new THREE.Vector3(x, y + 1, z);
  }, [selIndex, points]);
  const openCount = levels.filter((l) => l.status === "available").length;
  // Stop drawing 60 frames a second once the scene scrolls off screen: keeps scrolling smooth and saves battery.
  const wrap = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(true);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} className="h-full w-full">
    <Canvas
      shadows
      dpr={[1, 1.5]}
      frameloop={reducedMotion || !onScreen ? "demand" : "always"}
      camera={{ position: typeof window !== "undefined" && window.innerWidth < 640 ? [0, 12, 24] : [0, 9, 17], fov: 42 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onPointerMissed={() => document.body.style.removeProperty("cursor")}
    >
      <color attach="background" args={["#eef4ff"]} />
      <fog attach="fog" args={["#eef4ff", 20, 38]} />
      <ambientLight intensity={0.9} />
      <hemisphereLight args={["#ffffff", "#c5d1e8", 0.6]} />
      <directionalLight position={[6, 12, 6]} intensity={1.4} castShadow shadow-mapSize={[1024, 1024]} />
      <pointLight position={[0, 5, 0]} intensity={6} color="#f2b544" distance={14} />

      {/* Workaround: in this setup drei Html never mounts the first instance, so a no-op one goes first. */}
      <Html><span /></Html>
      <Island />
      <Path points={points} openCount={openCount} />
      {levels.map((l, i) => (
        <Building
          key={l.slug}
          level={l}
          index={i}
          position={points[i]}
          isSelected={l.slug === selected}
          isCurrent={l.slug === current}
          onSelect={() => onSelect(l.slug)}
          reducedMotion={reducedMotion}
        />
      ))}
      {!reducedMotion && <Sparkles count={60} scale={[14, 6, 14]} position={[0, 3, 0]} size={2} speed={0.3} color="#e09b1a" />}

      <OrbitControls
        makeDefault
        enablePan={false}
        minDistance={6}
        maxDistance={20}
        minPolarAngle={0.5}
        maxPolarAngle={1.25}
        autoRotate={!reducedMotion && !selected}
        autoRotateSpeed={0.4}
      />
      <CameraRig target={target} reducedMotion={reducedMotion} />
    </Canvas>
    </div>
  );
}
