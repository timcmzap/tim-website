import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  batteryGeometry,
  catenaryLines,
  gantryGeometry,
  houseGeometry,
  poleGeometry,
  pylonGeometry,
  solarPanelGeometry,
  transformerGeometry,
  turbineRotorGeometry,
  turbineTowerGeometry,
} from './geometry';
import {
  POLES_HV,
  POLES_LV,
  PYLONS_CCGT,
  PYLONS_MAIN,
  PYLONS_NORTH,
  SITES,
  SOLAR_ROWS,
  TOWN,
  TURBINES,
  onGround,
} from './layout';
import type { Palette } from './palette';
import { groundAt } from './heightfield';

const dummy = new THREE.Object3D();

/** Fills an InstancedMesh from a list of transforms. */
function useInstances(
  ref: React.RefObject<THREE.InstancedMesh>,
  items: { pos: THREE.Vector3; scale?: THREE.Vector3 | number; rotY?: number }[],
) {
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((item, i) => {
      dummy.position.copy(item.pos);
      dummy.rotation.set(0, item.rotY ?? 0, 0);
      if (typeof item.scale === 'number') dummy.scale.setScalar(item.scale);
      else if (item.scale) dummy.scale.copy(item.scale);
      else dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [ref, items]);
}

/* -------------------------------------------------------------------------- */
/* Offshore wind                                                              */
/* -------------------------------------------------------------------------- */

export function Turbines({
  palette,
  animate,
  quality,
}: {
  palette: Palette;
  animate: boolean;
  quality: 'high' | 'low';
}) {
  const towerGeo = useMemo(() => turbineTowerGeometry(), []);
  const rotorGeo = useMemo(() => turbineRotorGeometry(), []);
  const towers = useRef<THREE.InstancedMesh>(null);
  const rotors = useRef<THREE.InstancedMesh>(null);

  const items = useMemo(
    () => TURBINES.map((p) => ({ pos: p, rotY: -0.35 })),
    [],
  );
  useInstances(towers, items);

  // Rotors spin at slightly different rates so the farm does not look
  // mechanically synchronised, which real ones never are.
  useFrame(({ clock }) => {
    const mesh = rotors.current;
    if (!mesh) return;
    const t = animate ? clock.getElapsedTime() : 0;
    TURBINES.forEach((p, i) => {
      const speed = 0.5 + ((i * 37) % 11) / 40;
      dummy.position.set(p.x + 1.2 * Math.cos(-0.35), 36.4, p.z - 1.2 * Math.sin(-0.35));
      dummy.rotation.set(t * speed, -0.35, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh
        ref={towers}
        args={[towerGeo, undefined, TURBINES.length]}
        castShadow={quality === 'high'}
      >
        <meshStandardMaterial color="#E8E6E1" roughness={0.62} metalness={0.15} />
      </instancedMesh>
      <instancedMesh ref={rotors} args={[rotorGeo, undefined, TURBINES.length]}>
        <meshStandardMaterial color="#F2F0EB" roughness={0.55} metalness={0.1} />
      </instancedMesh>
      {/* Offshore substation platform. */}
      <group position={[SITES.offshoreSubstation.x, 0, SITES.offshoreSubstation.z]}>
        <mesh position={[0, 5, 0]} castShadow>
          <boxGeometry args={[9, 4, 7]} />
          <meshStandardMaterial color={palette.concrete} roughness={0.85} />
        </mesh>
        {[-3.5, 3.5].map((x) =>
          [-2.5, 2.5].map((z) => (
            <mesh key={`${x}:${z}`} position={[x, 1.5, z]}>
              <cylinderGeometry args={[0.5, 0.5, 7, 6]} />
              <meshStandardMaterial color={palette.metal} roughness={0.6} metalness={0.5} />
            </mesh>
          )),
        )}
      </group>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Transmission                                                               */
/* -------------------------------------------------------------------------- */

export function Pylons({ palette, quality }: { palette: Palette; quality: 'high' | 'low' }) {
  const geo = useMemo(() => pylonGeometry(), []);
  const all = useMemo(
    () => [...PYLONS_MAIN, ...PYLONS_NORTH, ...PYLONS_CCGT],
    [],
  );
  const ref = useRef<THREE.InstancedMesh>(null);
  const items = useMemo(() => all.map((p) => ({ pos: p })), [all]);
  useInstances(ref, items);

  // Conductors: one LineSegments for every span in the scene.
  const cables = useMemo(() => {
    const runs = [PYLONS_MAIN, PYLONS_NORTH, PYLONS_CCGT];
    const geos: THREE.BufferGeometry[] = [];
    for (const run of runs) {
      // Three conductor heights, matching the two crossarms and the earth wire.
      for (const [dy, dx] of [
        [18.2, -9],
        [18.2, 9],
        [22.9, -7.2],
        [22.9, 7.2],
        [27.2, 0],
      ] as const) {
        geos.push(
          catenaryLines(
            run.map((p) => new THREE.Vector3(p.x + dx * 0.12, p.y + dy, p.z + dx)),
            0.05,
            8,
          ),
        );
      }
    }
    const merged = new THREE.BufferGeometry();
    const verts: number[] = [];
    for (const g of geos) {
      const arr = g.attributes.position.array as Float32Array;
      for (let i = 0; i < arr.length; i++) verts.push(arr[i]);
      g.dispose();
    }
    merged.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    return merged;
  }, []);

  return (
    <group>
      <instancedMesh
        ref={ref}
        args={[geo, undefined, all.length]}
        castShadow={quality === 'high'}
      >
        <meshStandardMaterial color={palette.metal} roughness={0.72} metalness={0.45} />
      </instancedMesh>
      <lineSegments geometry={cables}>
        <lineBasicMaterial color={palette.metal} transparent opacity={0.65} />
      </lineSegments>
    </group>
  );
}

/** A fenced compound of transformers and gantries. */
function Substation({
  at,
  palette,
  scale = 1,
  gantries = 2,
  transformers = 3,
}: {
  at: THREE.Vector3;
  palette: Palette;
  scale?: number;
  gantries?: number;
  transformers?: number;
}) {
  const tGeo = useMemo(() => transformerGeometry(), []);
  const gGeo = useMemo(() => gantryGeometry(), []);
  const y = groundAt(at.x, at.z);

  return (
    <group position={[at.x, y, at.z]} scale={scale}>
      {/* Levelled gravel pad. */}
      <mesh position={[0, 0.12, 0]} receiveShadow>
        <boxGeometry args={[30, 0.24, 22]} />
        <meshStandardMaterial color={palette.concrete} roughness={0.98} />
      </mesh>
      {Array.from({ length: transformers }).map((_, i) => (
        <mesh
          key={`t${i}`}
          geometry={tGeo}
          position={[-8 + i * 7, 0.24, -4]}
          castShadow
        >
          <meshStandardMaterial color={palette.metal} roughness={0.7} metalness={0.4} />
        </mesh>
      ))}
      {Array.from({ length: gantries }).map((_, i) => (
        <mesh key={`g${i}`} geometry={gGeo} position={[-4 + i * 9, 0.24, 6]}>
          <meshStandardMaterial color={palette.metal} roughness={0.75} metalness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Distribution and the town                                                  */
/* -------------------------------------------------------------------------- */

export function Distribution({ palette, quality }: { palette: Palette; quality: 'high' | 'low' }) {
  const poleGeo = useMemo(() => poleGeometry(), []);
  const houseGeo = useMemo(() => houseGeometry(), []);
  const poles = useRef<THREE.InstancedMesh>(null);
  const houses = useRef<THREE.InstancedMesh>(null);

  const poleItems = useMemo(
    () => [...POLES_HV, ...POLES_LV].map((p) => ({ pos: p })),
    [],
  );
  useInstances(poles, poleItems);

  const houseItems = useMemo(
    () => TOWN.map((b) => ({ pos: b.pos, scale: b.scale, rotY: b.rot })),
    [],
  );
  useInstances(houses, houseItems);

  const wires = useMemo(() => {
    const geos = [POLES_HV, POLES_LV].flatMap((run) =>
      [-1.4, 0, 1.4].map((dx) =>
        catenaryLines(
          run.map((p) => new THREE.Vector3(p.x, p.y + 8.3, p.z + dx)),
          0.07,
          6,
        ),
      ),
    );
    const verts: number[] = [];
    for (const g of geos) {
      const arr = g.attributes.position.array as Float32Array;
      for (let i = 0; i < arr.length; i++) verts.push(arr[i]);
      g.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    return merged;
  }, []);

  return (
    <group>
      <instancedMesh
        ref={poles}
        args={[poleGeo, undefined, poleItems.length]}
        castShadow={quality === 'high'}
      >
        <meshStandardMaterial color="#6B5847" roughness={0.94} />
      </instancedMesh>

      <instancedMesh
        ref={houses}
        args={[houseGeo, undefined, houseItems.length]}
        castShadow={quality === 'high'}
        receiveShadow
      >
        <meshStandardMaterial
          color={palette.building}
          roughness={0.9}
          emissive={palette.window}
          emissiveIntensity={palette.windowEmissive * 0.18}
        />
      </instancedMesh>

      <lineSegments geometry={wires}>
        <lineBasicMaterial color={palette.metal} transparent opacity={0.5} />
      </lineSegments>

      <Substation at={SITES.gridSupplyPoint} palette={palette} scale={0.9} />
      <Substation
        at={SITES.primarySubstation}
        palette={palette}
        scale={0.45}
        gantries={1}
        transformers={2}
      />
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Generation: gas, nuclear, solar, battery, interconnector                   */
/* -------------------------------------------------------------------------- */

export function Generators({ palette, animate }: { palette: Palette; animate: boolean }) {
  const solarGeo = useMemo(() => solarPanelGeometry(), []);
  const batteryGeo = useMemo(() => batteryGeometry(), []);
  const solar = useRef<THREE.InstancedMesh>(null);
  const plume = useRef<THREE.Mesh>(null);

  const solarItems = useMemo(() => SOLAR_ROWS.map((p) => ({ pos: p })), []);
  useInstances(solar, solarItems);

  useFrame(({ clock }) => {
    if (!animate || !plume.current) return;
    const t = clock.getElapsedTime();
    plume.current.scale.setScalar(1 + Math.sin(t * 0.6) * 0.12);
    plume.current.position.y = 26 + Math.sin(t * 0.4) * 1.2;
  });

  const ccgtY = groundAt(SITES.ccgt.x, SITES.ccgt.z);
  const nucY = groundAt(SITES.nuclear.x, SITES.nuclear.z);
  const convY = groundAt(SITES.converterStation.x, SITES.converterStation.z);

  return (
    <group>
      {/* CCGT: turbine hall, HRSG block, stack. */}
      <group position={[SITES.ccgt.x, ccgtY, SITES.ccgt.z]}>
        <mesh position={[0, 4, 0]} castShadow receiveShadow>
          <boxGeometry args={[22, 8, 12]} />
          <meshStandardMaterial color={palette.buildingAlt} roughness={0.88} />
        </mesh>
        <mesh position={[10, 7, -6]} castShadow>
          <boxGeometry args={[8, 14, 8]} />
          <meshStandardMaterial color={palette.concrete} roughness={0.9} />
        </mesh>
        <mesh position={[14, 12, 4]} castShadow>
          <cylinderGeometry args={[1.6, 2, 24, 10]} />
          <meshStandardMaterial color={palette.concrete} roughness={0.85} />
        </mesh>
        <mesh ref={plume} position={[14, 26, 4]}>
          <sphereGeometry args={[3.2, 10, 8]} />
          <meshStandardMaterial color="#FFFFFF" transparent opacity={0.16} depthWrite={false} />
        </mesh>
      </group>

      {/* Nuclear station on the coast: reactor domes and a turbine hall. */}
      <group position={[SITES.nuclear.x, nucY, SITES.nuclear.z]}>
        <mesh position={[0, 5, 0]} castShadow receiveShadow>
          <boxGeometry args={[26, 10, 14]} />
          <meshStandardMaterial color={palette.concrete} roughness={0.92} />
        </mesh>
        {[-7, 7].map((x) => (
          <mesh key={x} position={[x, 12, 0]} castShadow>
            <sphereGeometry args={[6, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={palette.concrete} roughness={0.9} />
          </mesh>
        ))}
      </group>

      {/* Interconnector converter station and the cable heading out to sea. */}
      <group position={[SITES.converterStation.x, convY, SITES.converterStation.z]}>
        <mesh position={[0, 5, 0]} castShadow receiveShadow>
          <boxGeometry args={[16, 10, 12]} />
          <meshStandardMaterial color={palette.buildingAlt} roughness={0.88} />
        </mesh>
        <mesh position={[-11, 1, 0]} rotation={[0, 0, 0.06]}>
          <boxGeometry args={[14, 0.5, 2.4]} />
          <meshStandardMaterial color={palette.metal} roughness={0.7} metalness={0.4} />
        </mesh>
      </group>

      {/* Embedded solar farm and a grid-scale battery beside it. */}
      <instancedMesh ref={solar} args={[solarGeo, undefined, solarItems.length]} castShadow>
        <meshStandardMaterial
          color="#1E2A3A"
          roughness={0.28}
          metalness={0.55}
          emissive={palette.power}
          emissiveIntensity={palette.windowEmissive * 0.05}
        />
      </instancedMesh>

      {[0, 7, 14].map((dx) => (
        <mesh
          key={dx}
          geometry={batteryGeo}
          position={[
            SITES.battery.x + dx,
            groundAt(SITES.battery.x + dx, SITES.battery.z),
            SITES.battery.z,
          ]}
          castShadow
        >
          <meshStandardMaterial color={palette.metal} roughness={0.7} metalness={0.3} />
        </mesh>
      ))}

      <Substation at={SITES.transmissionSubstation} palette={palette} transformers={4} />
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* The customer                                                               */
/* -------------------------------------------------------------------------- */

export function CustomerSite({ palette }: { palette: Palette }) {
  const y = groundAt(SITES.customer.x, SITES.customer.z);

  return (
    <group position={[SITES.customer.x, y, SITES.customer.z]}>
      {/* Yard. */}
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[34, 0.2, 30]} />
        <meshStandardMaterial color={palette.concrete} roughness={0.97} />
      </mesh>

      {/* The unit: a portal-frame shed, as most light industry actually is. */}
      <mesh position={[0, 5, 0]} castShadow receiveShadow>
        <boxGeometry args={[22, 10, 16]} />
        <meshStandardMaterial color={palette.building} roughness={0.86} />
      </mesh>
      <mesh position={[0, 11, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
        <cylinderGeometry args={[5.2, 5.2, 22.4, 3, 1]} />
        <meshStandardMaterial color={palette.roof} roughness={0.8} />
      </mesh>

      {/* Roller shutter and windows — lit after dark. */}
      <mesh position={[-11.1, 3, 3]}>
        <boxGeometry args={[0.3, 6, 6]} />
        <meshStandardMaterial color={palette.metal} roughness={0.6} metalness={0.4} />
      </mesh>
      {[-6, -1, 4].map((z) => (
        <mesh key={z} position={[11.15, 6.5, z]}>
          <boxGeometry args={[0.25, 2.4, 3]} />
          <meshStandardMaterial
            color={palette.window}
            emissive={palette.window}
            emissiveIntensity={palette.windowEmissive}
            roughness={0.3}
          />
        </mesh>
      ))}

      {/* Rooftop solar — behind the meter. */}
      {[-6, 0, 6].map((z) =>
        [-4, 4].map((x) => (
          <mesh key={`${x}:${z}`} position={[x, 13.4, z]} rotation={[0.3 * Math.sign(x), 0, 0]}>
            <boxGeometry args={[7, 0.14, 4]} />
            <meshStandardMaterial color="#1E2A3A" roughness={0.3} metalness={0.5} />
          </mesh>
        )),
      )}

      {/* The meter cabinet — small, dull, and the single most important object
          in the commercial system. */}
      <mesh position={[-12.6, 1.4, -2]} castShadow>
        <boxGeometry args={[1.2, 2.8, 2]} />
        <meshStandardMaterial color={palette.metal} roughness={0.6} metalness={0.35} />
      </mesh>

      {/* Battery container and an EV charger in the yard. */}
      <mesh position={[10, 1.4, -11]} castShadow>
        <boxGeometry args={[6, 2.6, 2.4]} />
        <meshStandardMaterial color={palette.metal} roughness={0.7} metalness={0.3} />
      </mesh>
      {[-4, 0].map((x) => (
        <mesh key={x} position={[x, 1, -12]} castShadow>
          <boxGeometry args={[0.6, 2, 1]} />
          <meshStandardMaterial color={palette.money} roughness={0.5} />
        </mesh>
      ))}

      {/* Site transformer, fed from the pole line. */}
      <mesh position={[-14, 1.2, 8]} castShadow>
        <boxGeometry args={[3, 2.4, 2.4]} />
        <meshStandardMaterial color={palette.metal} roughness={0.7} metalness={0.4} />
      </mesh>
    </group>
  );
}

/** A half-built compound standing in for a connection stuck in the queue. */
export function NewConnection({ palette }: { palette: Palette }) {
  const at = onGround(SITES.newConnection);
  return (
    <group position={[at.x, at.y, at.z]}>
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[14, 0.2, 12]} />
        <meshStandardMaterial color={palette.rock} roughness={0.98} />
      </mesh>
      {[-4, 0, 4].map((x) => (
        <mesh key={x} position={[x, 2, 0]}>
          <boxGeometry args={[0.4, 4, 0.4]} />
          <meshStandardMaterial color={palette.metal} roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}
