"use client";
import type { Sample } from "@owed/samples";
import { Canvas, type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useLayoutEffect, useMemo, useRef } from "react";
import { type Group, type InstancedMesh, MathUtils, Object3D, Shape, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/** The carousel is a stadium: two straights joined by two half circles. */
const LONG = 7.2,
  R = 1.5,
  BEND = Math.PI * R,
  LOOP = 2 * LONG + 2 * BEND;
const WIDTH = 1.18,
  TOP = 0.62;
function onLoop(distance: number, out: Vector3): number {
  let d = MathUtils.euclideanModulo(distance, LOOP);
  if (d < LONG) {
    out.set(-LONG / 2 + d, 0, R);
    return 0;
  }
  d -= LONG;
  if (d < BEND) {
    const a = d / R;
    out.set(LONG / 2 + Math.sin(a) * R, 0, Math.cos(a) * R);
    return a;
  }
  d -= BEND;
  if (d < LONG) {
    out.set(LONG / 2 - d, 0, -R);
    return Math.PI;
  }
  d -= LONG;
  const a = d / R;
  out.set(-LONG / 2 - Math.sin(a) * R, 0, -Math.cos(a) * R);
  return Math.PI + a;
}

const SLATS = 74;
function Slats({ offset }: { offset: RefObject<number> }) {
  const ref = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const geometry = useMemo(() => new RoundedBoxGeometry(LOOP / SLATS + 0.09, 0.05, WIDTH, 2, 0.02), []);
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = 0; i < SLATS; i++) {
      const turn = onLoop((i / SLATS) * LOOP + offset.current, dummy.position);
      dummy.position.y = TOP + (i % 2) * 0.012;
      dummy.rotation.y = turn;
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, SLATS]} receiveShadow frustumCulled={false}>
      <meshStandardMaterial color="#22262b" roughness={0.72} metalness={0.1} />
    </instancedMesh>
  );
}

function stadium(radius: number) {
  const s = new Shape();
  s.moveTo(-LONG / 2, -radius);
  s.lineTo(LONG / 2, -radius);
  s.absarc(LONG / 2, 0, radius, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(-LONG / 2, radius);
  s.absarc(-LONG / 2, 0, radius, Math.PI / 2, Math.PI * 1.5, false);
  return s;
}
function Frame() {
  const outer = useMemo(() => stadium(R + WIDTH / 2 + 0.14), []);
  const inner = useMemo(() => stadium(R - WIDTH / 2 - 0.02), []);
  return (
    <group rotation-x={-Math.PI / 2}>
      <mesh receiveShadow>
        <extrudeGeometry
          args={[
            outer,
            { depth: TOP - 0.05, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, curveSegments: 40 },
          ]}
        />
        <meshStandardMaterial color="#d3d9de" roughness={0.42} metalness={0.25} />
      </mesh>
      <mesh position-z={TOP - 0.02} receiveShadow castShadow>
        <extrudeGeometry
          args={[inner, { depth: 0.2, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, curveSegments: 40 }]}
        />
        <meshStandardMaterial color="#e9edf0" roughness={0.45} metalness={0.3} />
      </mesh>
    </group>
  );
}

const box = (w: number, h: number, d: number, r = 0.06) => new RoundedBoxGeometry(w, h, d, 3, r);
const Mat = ({ color, rough = 0.6, metal = 0 }: { color: string; rough?: number; metal?: number }) => (
  <meshStandardMaterial color={color} roughness={rough} metalness={metal} />
);

/** Each case travels as the thing it is about. */
function Thing({ style }: { style: Sample["style"] }) {
  const g = useMemo(
    () => ({
      case: box(1.12, 0.78, 0.4, 0.11),
      rib: box(0.05, 0.8, 0.42, 0.02),
      phone: box(0.46, 0.84, 0.08, 0.05),
      screen: box(0.38, 0.76, 0.02, 0.03),
      bag: box(0.66, 0.76, 0.44, 0.03),
      parcel: box(0.86, 0.56, 0.62, 0.03),
      tape: box(0.13, 0.575, 0.635, 0.01),
      coat: box(0.94, 0.17, 0.64, 0.08),
      sleeve: box(0.78, 0.11, 0.2, 0.05),
      small: box(0.1, 0.1, 0.05, 0.02),
    }),
    [],
  );
  switch (style) {
    case "suitcase":
      return (
        <group position-y={0.42}>
          <mesh geometry={g.case} castShadow>
            <Mat color="#0b4da2" rough={0.38} />
          </mesh>
          {[-0.36, -0.18, 0, 0.18, 0.36].map((x) => (
            <mesh key={x} geometry={g.rib} position-x={x}>
              <Mat color="#0a438c" rough={0.42} />
            </mesh>
          ))}
          <mesh position={[0, 0.45, 0]} rotation-z={0} castShadow>
            <torusGeometry args={[0.14, 0.028, 10, 24, Math.PI]} />
            <Mat color="#14161a" />
          </mesh>
        </group>
      );
    case "phone":
      return (
        <group position-y={0.44} rotation-x={-0.3} rotation-z={0.08} scale={1.1}>
          <mesh geometry={g.phone} castShadow>
            <Mat color="#e9edf0" rough={0.25} metal={0.5} />
          </mesh>
          <mesh geometry={g.screen} position-z={0.04}>
            <meshStandardMaterial color="#dfe9f4" emissive="#b8d2ee" emissiveIntensity={0.35} roughness={0.2} />
          </mesh>
          <mesh geometry={g.small} position={[0, 0.12, 0.055]} scale={[2.6, 1, 0.3]}>
            <Mat color="#b3261e" />
          </mesh>
        </group>
      );
    case "bag":
      return (
        <group position-y={0.42}>
          <mesh geometry={g.bag} castShadow>
            <Mat color="#b98a55" rough={0.92} />
          </mesh>
          <mesh geometry={g.bag} scale={[1.01, 0.14, 1.01]} position-y={0.36}>
            <Mat color="#a87a47" rough={0.95} />
          </mesh>
          <mesh position={[0, 0.43, 0.12]} castShadow>
            <torusGeometry args={[0.13, 0.017, 8, 22, Math.PI]} />
            <Mat color="#7a552c" />
          </mesh>
          <mesh position={[0, -0.02, 0.225]}>
            <circleGeometry args={[0.15, 28]} />
            <Mat color="#f3f5f7" />
          </mesh>
        </group>
      );
    case "parcel":
      return (
        <group position-y={0.32} rotation-y={0.3}>
          <mesh geometry={g.parcel} castShadow>
            <Mat color="#c99a63" rough={0.9} />
          </mesh>
          <mesh geometry={g.tape}>
            <Mat color="#efe3cf" rough={0.4} />
          </mesh>
          <mesh position={[0.24, 0.05, 0.313]}>
            <planeGeometry args={[0.26, 0.2]} />
            <Mat color="#ffffff" />
          </mesh>
        </group>
      );
    case "tube":
      return (
        <group position-y={0.22} rotation-z={Math.PI / 2} rotation-y={0.2}>
          <mesh castShadow>
            <cylinderGeometry args={[0.16, 0.16, 1.16, 28]} />
            <Mat color="#0a7a4b" rough={0.5} />
          </mesh>
          {[-0.58, 0.58].map((y) => (
            <mesh key={y} position-y={y} castShadow>
              <cylinderGeometry args={[0.175, 0.175, 0.09, 28]} />
              <Mat color="#14161a" />
            </mesh>
          ))}
        </group>
      );
    case "coat":
      return (
        <group position-y={0.14} rotation-y={-0.25}>
          <mesh geometry={g.coat} castShadow>
            <Mat color="#33415c" rough={0.96} />
          </mesh>
          <mesh geometry={g.sleeve} position={[0.02, 0.12, 0.13]} rotation-y={0.22} castShadow>
            <Mat color="#3c4c6b" rough={0.96} />
          </mesh>
          <mesh geometry={g.sleeve} position={[-0.02, 0.12, -0.13]} rotation-y={-0.22} castShadow>
            <Mat color="#3c4c6b" rough={0.96} />
          </mesh>
        </group>
      );
  }
}

type Props = {
  samples: Sample[];
  labels: RefObject<Map<string, HTMLElement>>;
  onPick: (id: string) => void;
  hovered: RefObject<string | null>;
  still: boolean;
};

function Riders({ samples, labels, onPick, hovered, still }: Props) {
  const offset = useRef(1.1);
  const speed = useRef(0.42);
  const groups = useRef(new Map<string, Group>());
  const { camera, size } = useThree();
  const at = useMemo(() => new Vector3(), []);
  useFrame((_, delta) => {
    // Slows to a stop while someone is aiming at an item, so nobody has to chase it.
    speed.current = MathUtils.damp(speed.current, still || hovered.current ? 0 : 0.42, 5, delta);
    offset.current += speed.current * Math.min(delta, 0.05);
    samples.forEach((s, i) => {
      const g = groups.current.get(s.id);
      if (!g) return;
      const turn = onLoop((i / samples.length) * LOOP + offset.current, g.position);
      const front = MathUtils.smoothstep(g.position.z, -R, R);
      g.position.y = MathUtils.damp(g.position.y, TOP + (hovered.current === s.id ? 0.2 : 0.03), 10, delta);
      g.rotation.y = turn > Math.PI ? turn - Math.PI * 2 : turn;
      const label = labels.current.get(s.id);
      if (!label) return;
      at.copy(g.position)
        .setY(g.position.y + 1.72)
        .project(camera);
      label.style.transform = `translate(-50%,-100%) translate(${((at.x + 1) / 2) * size.width}px,${((1 - at.y) / 2) * size.height}px)`;
      const shown = front > 0.6;
      label.style.opacity = shown ? "1" : "0";
      label.style.visibility = shown ? "visible" : "hidden";
      label.style.zIndex = String(Math.round(front * 10));
    });
  });
  const over = (id: string | null) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    hovered.current = id;
    document.body.style.cursor = id ? "pointer" : "";
  };
  return (
    <>
      <Slats offset={offset} />
      {samples.map((s) => (
        // biome-ignore lint/a11y/noStaticElementInteractions: a 3D object, not HTML. The HTML tag above it is the real button.
        <group
          key={s.id}
          ref={(g) => {
            if (g) groups.current.set(s.id, g);
          }}
          position-y={TOP}
          onClick={(e) => {
            e.stopPropagation();
            document.body.style.cursor = "";
            onPick(s.id);
          }}
          onPointerOver={over(s.id)}
          onPointerOut={over(null)}
        >
          <group scale={1.5}>
            <Thing style={s.style} />
          </group>
        </group>
      ))}
    </>
  );
}

const CHECK_FRAMES = 40;
const CHECK_SECONDS = 2;
/** Forty frames must fit in two seconds. A machine that can't do that gets the still belt back, without waiting for all forty. */
function SpeedCheck({ onSlow }: { onSlow: () => void }) {
  const seen = useRef({ frames: 0, time: 0, done: false });
  useFrame((_, delta) => {
    const s = seen.current;
    if (s.done || document.hidden) return;
    s.frames++;
    // The first frames build the scene, so they are not timed.
    if (s.frames <= 3) return;
    s.time += delta;
    if (s.time > CHECK_SECONDS) {
      s.done = true;
      onSlow();
    } else if (s.frames > CHECK_FRAMES) s.done = true;
  });
  return null;
}

function Camera() {
  const { camera, size, invalidate } = useThree();
  useLayoutEffect(() => {
    const wide = size.width / size.height;
    // Keep the whole front straight in view on a wide screen, and one item at a time on a phone.
    const distance = wide > 2 ? 7.6 : wide > 1.4 ? 8.6 : 8.4;
    camera.position.set(0, distance * 0.36, distance);
    camera.lookAt(0, 0.95, 0.35);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size, invalidate]);
  return null;
}

export default function Belt(props: Props & { visible: boolean; onReady: () => void; onSlow: () => void }) {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, matchMedia("(pointer: coarse)").matches ? 1.5 : 2]}
      camera={{ fov: 33, near: 0.1, far: 60 }}
      frameloop={props.visible ? "always" : "never"}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={props.onReady}
      aria-hidden="true"
    >
      <Camera />
      <SpeedCheck onSlow={props.onSlow} />
      <hemisphereLight args={["#fff8e0", "#b98f00", 1.5]} />
      <directionalLight
        position={[-4, 9, 6]}
        intensity={2.4}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <directionalLight position={[6, 4, -5]} intensity={0.8} color="#dbe8ff" />
      <Frame />
      <Riders {...props} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.06} receiveShadow>
        <planeGeometry args={[40, 24]} />
        <shadowMaterial opacity={0.2} />
      </mesh>
    </Canvas>
  );
}
