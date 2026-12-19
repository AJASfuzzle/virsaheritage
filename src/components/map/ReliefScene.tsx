import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Environment, Lightformer } from '@react-three/drei';
import { BufferGeometry, Float32BufferAttribute, Group, PCFShadowMap, ShapeUtils, SRGBColorSpace, Texture, TextureLoader, Vector2, Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { reliefStates, projectPoint, focusFrame, type Region } from './relief-data';
import { TERRAIN_BOUNDS, SLAB, decodeDem, densifyRing, elevationY, sampleMetres, subdivide, terrainUv, type Dem } from './terrain';
import demAsset from '@/assets/india-dem.png.asset.json';
import terrainAsset from '@/assets/india-terrain.jpg.asset.json';

export type ReliefHandle = { zoom: (factor: number) => void; reset: () => void; locate: (lat: number, lng: number) => void };
type Props = {
  selected: string | null; hovered: string | null; region: Region;
  onSelect: (name: string | null) => void; onHover: (name: string | null) => void;
  onReady: () => void; api: RefObject<ReliefHandle | null>;
  userPos: { lat: number; lng: number } | null;
};
function useTerrain() {
  const [terrain, setTerrain] = useState<{ dem: Dem; map: Texture } | null>(null);
  useEffect(() => {
    let live = true, texture: Texture | null = null;
    (async () => {
      const blob = await (await fetch(demAsset.url)).blob();
      const bitmap = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!; ctx.drawImage(bitmap, 0, 0);
      const dem = decodeDem(ctx.getImageData(0, 0, bitmap.width, bitmap.height).data, bitmap.width, bitmap.height);
      bitmap.close();
      texture = await new TextureLoader().loadAsync(terrainAsset.url);
      texture.colorSpace = SRGBColorSpace; texture.anisotropy = 8;
      if (live) setTerrain({ dem, map: texture }); else texture.dispose();
    })().catch(error => console.error('Atlas terrain failed to load', error));
    return () => { live = false; texture?.dispose(); };
  }, []);
  return terrain;
}
const unproject = (x: number, z: number): [number, number] => [x / 0.87 + 82, 23 - z];
/** Writes one surface vertex: real height, slope normal, satellite UV. */
function surfaceVertex(dem: Dem, x: number, z: number, base: number, pos: number[], nor: number[], uv: number[], col: number[]) {
  const h = (px: number, pz: number) => { const [lng, lat] = unproject(px, pz); return elevationY(sampleMetres(dem, lng, lat)); };
  const e = 0.05, dx = (h(x + e, z) - h(x - e, z)) / (2 * e), dz = (h(x, z + e) - h(x, z - e)) / (2 * e), len = Math.hypot(dx, 1, dz);
  const [lng, lat] = unproject(x, z), [u, v] = terrainUv(lng, lat);
  pos.push(x, base + h(x, z), z); nor.push(-dx / len, 1 / len, -dz / len); uv.push(u, v); col.push(1, 1, 1);
}
function buildGeometry(pos: number[], nor: number[], uv: number[], col: number[]) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}
function StateShape({ state, dem, map, active, hovered, muted, groupRef, onSelect, onHover }: {
  state: typeof reliefStates[number]; dem: Dem; map: Texture; active: boolean; hovered: boolean; muted: boolean;
  groupRef: (group: Group | null) => void; onSelect: Props['onSelect']; onHover: Props['onHover'];
}) {
  const { geometry, borders } = useMemo(() => {
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], line: number[] = [];
    for (const ring of state.rings) {
      const pts = densifyRing(ring.map(([lng, lat]) => projectPoint(lng!, lat!)));
      if (pts.length < 3) continue;
      // Top: triangulate the outline, then refine so the surface follows the real terrain.
      const flat: number[] = [];
      for (const [i, j, k] of ShapeUtils.triangulateShape(pts.map(p => new Vector2(p[0], p[1])), [])) subdivide(pts[i!]!, pts[j!]!, pts[k!]!, flat);
      for (let t = 0; t < flat.length; t += 6) {
        const ax = flat[t]!, az = flat[t + 1]!, bx = flat[t + 2]!, bz = flat[t + 3]!, cx = flat[t + 4]!, cz = flat[t + 5]!;
        const up = (bz - az) * (cx - ax) - (bx - ax) * (cz - az) > 0; // faces +Y
        surfaceVertex(dem, ax, az, SLAB, pos, nor, uv, col);
        if (up) { surfaceVertex(dem, bx, bz, SLAB, pos, nor, uv, col); surfaceVertex(dem, cx, cz, SLAB, pos, nor, uv, col); }
        else { surfaceVertex(dem, cx, cz, SLAB, pos, nor, uv, col); surfaceVertex(dem, bx, bz, SLAB, pos, nor, uv, col); }
      }
      // Sides: dark earth walls from the base up to the terrain edge.
      let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]!; area += p[0] * q[1] - q[0] * p[1]; });
      const sign = area > 0 ? 1 : -1, top: number[] = [], skip: number[] = [];
      pts.forEach(p => surfaceVertex(dem, p[0], p[1], SLAB, top, skip, skip, skip));
      pts.forEach((p, i) => {
        const n = (i + 1) % pts.length, q = pts[n]!, ya = top[i * 3 + 1]!, yb = top[n * 3 + 1]!;
        const ex = q[0] - p[0], ez = q[1] - p[1], el = Math.hypot(ex, ez) || 1, nx = sign * ez / el, nz = -sign * ex / el;
        const quad = sign > 0 ? [p[0], ya, p[1], q[0], yb, q[1], p[0], 0, p[1], q[0], yb, q[1], q[0], 0, q[1], p[0], 0, p[1]]
          : [p[0], ya, p[1], p[0], 0, p[1], q[0], yb, q[1], q[0], yb, q[1], p[0], 0, p[1], q[0], 0, q[1]];
        pos.push(...quad);
        const [lng, lat] = unproject(p[0], p[1]), [u, v] = terrainUv(lng, lat);
        for (let k = 0; k < 6; k++) { nor.push(nx, 0, nz); uv.push(u, v); col.push(0.3, 0.27, 0.25); }
        line.push(p[0], ya + 0.012, p[1], q[0], yb + 0.012, q[1]);
      });
    }
    const lines = new BufferGeometry(); lines.setAttribute('position', new Float32BufferAttribute(line, 3));
    return { geometry: buildGeometry(pos, nor, uv, col), borders: lines };
  }, [state, dem]);
  useEffect(() => () => { geometry.dispose(); borders.dispose(); }, [geometry, borders]);
  return <group ref={groupRef} name={state.name}>
    <mesh geometry={geometry} castShadow receiveShadow
      onPointerOver={e => { e.stopPropagation(); onHover(state.name); }}
      onPointerOut={() => onHover(null)}
      onClick={e => { e.stopPropagation(); if (e.delta < 5) onSelect(active ? null : state.name); }}>
      <meshStandardMaterial vertexColors map={map} color={active ? '#ffffff' : hovered ? '#f4f4f4' : muted ? '#5d6066' : '#dcdcdc'} roughness={0.9} metalness={0} />
    </mesh>
    <lineSegments geometry={borders}><lineBasicMaterial color={active ? '#fff0c4' : '#fff6e0'} transparent opacity={active ? 0.9 : 0.32} /></lineSegments>
  </group>;
}
/** Neighbouring lands and sea floor, darkened so India stands out. */
function Surroundings({ dem, map }: { dem: Dem; map: Texture }) {
  const geometry = useMemo(() => {
    const b = TERRAIN_BOUNDS, cols = 330, rows = 300, grid: number[] = [], gn: number[] = [], gu: number[] = [], colors: number[] = [];
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
      const lng = b.west + (b.east - b.west) * c / cols, lat = b.north - (b.north - b.south) * r / rows, [x, z] = projectPoint(lng, lat);
      surfaceVertex(dem, x, z, 0, grid, gn, gu, colors);
      // Land fades and sinks into the sea towards the edge of the data; the sea floor sits below the water plane.
      const edge = Math.min(c / cols, 1 - c / cols, r / rows, 1 - r / rows), f = Math.min(1, edge / 0.2), fade = f * f * (3 - 2 * f);
      const shore = Math.min(1, sampleMetres(dem, lng, lat) / 15), y = grid.length - 2;
      grid[y] = (grid[y]! + 0.03 - 0.1 * (1 - shore)) * fade - 0.08 * (1 - fade);
      colors.splice(-3, 3, fade, fade, fade);
    }
    const index: number[] = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = r * (cols + 1) + c; index.push(i, i + cols + 1, i + 1, i + 1, i + cols + 1, i + cols + 2); }
    const g = buildGeometry(grid, gn, gu, colors); g.setIndex(index);
    return g;
  }, [dem]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} receiveShadow><meshStandardMaterial vertexColors map={map} color="#565a66" roughness={1} metalness={0} /></mesh>;
}
function World(props: Props) {
  const { camera, gl, size } = useThree();
  const controls = useRef<OrbitControlsImpl>(null);
  const groups = useRef(new Map<string, Group>());
  const flight = useRef<{ from: Vector3; to: Vector3; fromTarget: Vector3; toTarget: Vector3; elapsed: number } | null>(null);
  const ready = useRef(false);
  const userNode = useRef<HTMLSpanElement | null>(null);
  const reduced = useRef(false);
  const terrain = useTerrain();
  const drawn = useRef(0);
  function fly(target: Vector3, distance: number) {
    if (!controls.current) return;
    flight.current = { from: camera.position.clone(), to: target.clone().add(new Vector3(0, distance * 0.72, distance * 0.7)), fromTarget: controls.current.target.clone(), toTarget: target, elapsed: 0 };
  }
  useEffect(() => { reduced.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches; }, []);
  useEffect(() => {
    const names = props.selected ? [props.selected] : props.region === 'All India' ? [] : reliefStates.filter(s => s.region === props.region).map(s => s.name);
    const view = focusFrame(names, size.width / size.height);
    const target = new Vector3(...view.target);
    if (props.selected && size.width > 650) target.x += view.distance * 0.14;
    fly(target, view.distance);
  }, [props.selected, props.region, size.width, size.height]);
  useEffect(() => {
    props.api.current = {
      zoom: factor => { if (!controls.current) return; const distance = camera.position.distanceTo(controls.current.target); fly(controls.current.target.clone(), Math.max(6, Math.min(75, distance * factor))); },
      reset: () => { const view = focusFrame([], size.width / size.height); fly(new Vector3(...view.target), view.distance); },
      locate: (lat, lng) => { const [x, z] = projectPoint(lng, lat); fly(new Vector3(x, 0, z), 9); },
    };
    return () => { props.api.current = null; };
  }, [size.width, size.height]);
  useEffect(() => {
    const host = gl.domElement.parentElement;
    if (!host) return;
    const user = document.createElement('span'); user.className = 'relief-user'; user.title = 'You are here';
    Object.assign(user.style, { position: 'absolute', zIndex: '13', display: 'none' }); host.append(user); userNode.current = user;
    return () => { user.remove(); userNode.current = null; };
  }, [gl]);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    for (const state of reliefStates) {
      const group = groups.current.get(state.name);
      if (group) {
        const target = props.selected === state.name ? 0.95 : props.hovered === state.name ? 0.2 : 0;
        group.position.y += (target - group.position.y) * (reduced.current ? 1 : 1 - Math.exp(-dt * 6));
      }
    }
    if (flight.current && controls.current) {
      const f = flight.current;
      f.elapsed += dt;
      const t = reduced.current ? 1 : Math.min(f.elapsed / 1.2, 1), eased = t * t * (3 - 2 * t);
      camera.position.lerpVectors(f.from, f.to, eased); controls.current.target.lerpVectors(f.fromTarget, f.toTarget, eased);
      controls.current.update();
      if (t === 1) flight.current = null;
    }
    const projected = new Vector3();
    if (userNode.current) {
      userNode.current.style.display = props.userPos ? 'block' : 'none';
      if (props.userPos) { const [x,z] = projectPoint(props.userPos.lng, props.userPos.lat); projected.set(x,1.1,z).project(camera); userNode.current.style.transform = `translate(${(projected.x+1)*size.width/2-7}px, ${(1-projected.y)*size.height/2-7}px)`; }
    }
    gl.domElement.parentElement?.setAttribute('data-camera-moving', String(!!flight.current));
    // Ready only after the terrain itself has been drawn.
    if (terrain && !ready.current && ++drawn.current > 2) { ready.current = true; gl.domElement.parentElement?.setAttribute('data-scene-ready', 'true'); props.onReady(); }
  });
  return <>
    <color attach="background" args={['#070b16']} />
    <fog attach="fog" args={['#070b16', 60, 115]} />
    <Environment resolution={64}><Lightformer intensity={1.1} position={[0, 18, 0]} rotation-x={-Math.PI / 2} scale={40} /><Lightformer intensity={0.5} color="#9fb4e0" position={[20, 8, 8]} scale={30} /></Environment>
    <directionalLight position={[-22, 20, -10]} intensity={2.6} color="#fff1dc" castShadow shadow-mapSize={[2048, 2048]} shadow-normalBias={0.04} shadow-camera-left={-24} shadow-camera-right={24} shadow-camera-top={24} shadow-camera-bottom={-24} shadow-camera-near={1} shadow-camera-far={80} />
    <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[260, 260]} /><meshStandardMaterial color="#0b1a36" roughness={0.9} metalness={0} /></mesh>
    {terrain && <Surroundings dem={terrain.dem} map={terrain.map} />}
    {terrain && reliefStates.map(state => <StateShape key={state.name} state={state} dem={terrain.dem} map={terrain.map} active={props.selected === state.name} hovered={props.hovered === state.name} muted={props.region !== 'All India' && props.region !== state.region} groupRef={group => { if (group) groups.current.set(state.name, group); else groups.current.delete(state.name); }} onSelect={props.onSelect} onHover={props.onHover} />)}
    <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.08} minDistance={6} maxDistance={75} maxPolarAngle={Math.PI * 0.46} minPolarAngle={0.15} zoomSpeed={0.7} onStart={() => { flight.current = null; }} />
  </>;
}
export function ReliefScene(props: Props) {
  return <Canvas shadows dpr={[1, 1.5]} camera={{ position: [0, 32, 22], fov: 45, near: 0.5, far: 120 }} gl={{ antialias: true }} onCreated={({ gl }) => { gl.shadowMap.type = PCFShadowMap; }}><World {...props} /></Canvas>;
}
