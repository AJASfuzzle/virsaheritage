import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Environment, Lightformer, Html, Line } from '@react-three/drei';
import { BufferGeometry, Float32BufferAttribute, Group, PCFShadowMap, Raycaster, ShapeUtils, SRGBColorSpace, Texture, TextureLoader, Vector2, Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { reliefStates, projectPoint, focusFrame, regionCentroid, REGIONS, type Region } from './relief-data';
import { TERRAIN_BOUNDS, SLAB, decodeDem, densifyRing, elevationY, sampleMetres, subdivide, terrainUv, type Dem } from './terrain';
import demAsset from '@/assets/india-dem.png.asset.json';
import terrainAsset from '@/assets/india-terrain.jpg.asset.json';
import { STOP_ICON } from '@/components/guide/StopBits';
import { STOP_TYPE_LABEL, type StopType } from '@/lib/guide-trails';

export type ReliefHandle = { zoom: (factor: number) => void; reset: () => void; locate: (lat: number, lng: number) => void; fit: (points: Array<{ lat: number; lng: number }>) => void };
export type MapRouteStop = { id: string; name: string; lat: number; lng: number; stopOrder: number; dayNumber: number; imageUrl?: string | null };
export type MapGuideStop = { id: string; name: string; lat: number; lng: number; stopOrder: number; type: StopType };
export type MapGuideSegment = [{ lat: number; lng: number }, { lat: number; lng: number }];
export type MapRegionStatus = 'locked' | 'assigned' | 'in_progress' | 'completed';
type Props = {
  selected: string | null; hovered: string | null; region: Region;
  onSelect: (name: string | null) => void; onHover: (name: string | null) => void;
  onReady: () => void; api: RefObject<ReliefHandle | null>;
  userPos: { lat: number; lng: number } | null;
  signedIn: boolean; completedStates: string[]; regionStatuses: Partial<Record<string, MapRegionStatus>>;
  routeStops: MapRouteStop[]; selectedRouteStopId: string | null; onRouteStopSelect: (stop: MapRouteStop) => void;
  guideStops: MapGuideStop[]; guideSegments: MapGuideSegment[]; selectedGuideStopId: string | null;
  onGuideStopSelect: (id: string) => void; onGuideCluster: () => void;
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
function StateShape({ state, dem, map, active, hovered, muted, locked, groupRef, onSelect, onHover }: {
  state: typeof reliefStates[number]; dem: Dem; map: Texture; active: boolean; hovered: boolean; muted: boolean; locked: boolean;
  groupRef: (group: Group | null) => void; onSelect: Props['onSelect']; onHover: Props['onHover'];
}) {
  const lockAmount = useRef(locked ? 1 : 0);
  const lockUniform = useRef<{ value: number } | null>(null);
  useFrame((_, delta) => {
    const target = locked ? 1 : 0;
    lockAmount.current += (target - lockAmount.current) * (1 - Math.exp(-delta * 4));
    if (lockUniform.current) lockUniform.current.value = lockAmount.current;
  });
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
      <meshStandardMaterial vertexColors map={map} color={active ? '#ffffff' : hovered ? '#f4f4f4' : muted ? '#777b82' : '#dcdcdc'} roughness={0.9} metalness={0}
        onBeforeCompile={(shader) => {
          const uniform = { value: lockAmount.current };
          shader.uniforms["uVirsaLockedDesaturation"] = uniform;
          lockUniform.current = uniform;
          shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uVirsaLockedDesaturation;")
            .replace("#include <map_fragment>", `#include <map_fragment>\nfloat virsaLockedLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(virsaLockedLuma), uVirsaLockedDesaturation);`);
        }}
        customProgramCacheKey={() => "virsa-state-lock-desaturation-v1"} />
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

const REGION_BADGE_POINTS = REGIONS.filter((name) => name !== "All India").map((name) => ({ name, point: regionCentroid(name) }));

function RouteOverlay({ stops, dem, selectedStopId, controls, onSelect }: {
  stops: MapRouteStop[]; dem: Dem; selectedStopId: string | null; controls: RefObject<OrbitControlsImpl | null>; onSelect: Props["onRouteStopSelect"];
}) {
  const { camera } = useThree();
  const [closeView, setCloseView] = useState(false);
  const closeViewRef = useRef(false);
  useFrame(() => {
    const next = !!controls.current && camera.position.distanceTo(controls.current.target) < 20;
    if (next !== closeViewRef.current) { closeViewRef.current = next; setCloseView(next); }
  });
  const ordered = useMemo(() => [...stops].sort((a, b) => a.dayNumber - b.dayNumber || a.stopOrder - b.stopOrder), [stops]);
  const points = useMemo(() => ordered.map((stop) => {
    const [x, z] = projectPoint(stop.lng, stop.lat);
    return new Vector3(x, SLAB + elevationY(sampleMetres(dem, stop.lng, stop.lat)) + 0.28, z);
  }), [ordered, dem]);
  const visibleStops = useMemo(() => {
    if (closeView) return ordered.map((stop) => ({ ...stop, clusterSize: 1 }));
    const byDay = new Map<number, MapRouteStop[]>();
    for (const stop of ordered) byDay.set(stop.dayNumber, [...(byDay.get(stop.dayNumber) ?? []), stop]);
    return [...byDay.values()].flatMap((dayStops) => dayStops[0] ? [{ ...dayStops[0], clusterSize: dayStops.length }] : []);
  }, [closeView, ordered]);
  return <>
    {points.length > 1 && <Line points={points} color="#e4bb65" lineWidth={2} transparent opacity={0.92} />}
    {visibleStops.map((stop) => {
      const start = stop.stopOrder === 1;
      const selected = selectedStopId === stop.id;
      const index = ordered.findIndex((item) => item.id === stop.id);
      const position = points[index] ?? new Vector3();
      return <group key={stop.id} position={position} onClick={(event) => { event.stopPropagation(); onSelect(stop); }}>
        <mesh><sphereGeometry args={[start ? 0.24 : 0.16, 16, 12]} /><meshStandardMaterial color={start ? "#9b1c31" : selected ? "#ffe0a0" : "#d58c50"} emissive={start ? "#6e1226" : "#5c2d16"} emissiveIntensity={start ? 0.9 : 0.25} roughness={0.42} /></mesh>
        <Html position={[0, 0.36, 0]} center zIndexRange={[70, 0]}>
          <button type="button" className={start ? "relief-route-stop relief-route-start" : `relief-route-stop${selected ? " is-selected" : ""}`} aria-label={`${start ? "Trail start" : `Stop ${stop.stopOrder}`}: ${stop.name}`} title={stop.name} onClick={(event) => { event.stopPropagation(); onSelect(stop); }}>
            {start ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2c-4.1 0-7.4 3.1-7.4 7.1 0 4.7 7.4 12.5 7.4 12.5s7.4-7.8 7.4-12.5c0-4-3.3-7.1-7.4-7.1Z" fill="currentColor"/><circle cx="12" cy="9.3" r="2.7" fill="#f6e8d7"/></svg> : !closeView && stop.clusterSize > 1 ? stop.clusterSize : stop.stopOrder}
          </button>
          {closeView && stop.imageUrl && <div className="relief-route-preview"><img src={stop.imageUrl} alt="" width={112} height={63} loading="lazy"/><span>{stop.name}</span></div>}
        </Html>
      </group>;
    })}
  </>;
}

/** Guide-trail stops: one icon per stop type in the Hidden Gems colour, lines only where both ends are mapped. */
function GuideOverlay({ stops, segments, dem, selectedId, controls, onSelect, onCluster }: {
  stops: MapGuideStop[]; segments: MapGuideSegment[]; dem: Dem; selectedId: string | null; controls: RefObject<OrbitControlsImpl | null>;
  onSelect: (id: string) => void; onCluster: () => void;
}) {
  const { camera } = useThree();
  const [closeView, setCloseView] = useState(false);
  const closeViewRef = useRef(false);
  useFrame(() => {
    const next = !!controls.current && camera.position.distanceTo(controls.current.target) < 7;
    if (next !== closeViewRef.current) { closeViewRef.current = next; setCloseView(next); }
  });
  const place = useMemo(() => (lng: number, lat: number) => {
    const [x, z] = projectPoint(lng, lat);
    return new Vector3(x, SLAB + elevationY(sampleMetres(dem, lng, lat)) + 0.3, z);
  }, [dem]);
  const lines = useMemo(() => segments.map(([from, to]) => [place(from.lng, from.lat), place(to.lng, to.lat)] as [Vector3, Vector3]), [segments, place]);
  const first = stops[0];
  if (!first) return null;
  if (!closeView) return <group position={place(first.lng, first.lat)}>
    <Html center zIndexRange={[60, 0]}>
      <button type="button" className="relief-guide-pin relief-guide-cluster" aria-label={`Hidden Gems: ${stops.length} trail stops. Zoom in`} title="Hidden Gems trail stops" onClick={(event) => { event.stopPropagation(); onCluster(); }}>{stops.length}</button>
    </Html>
  </group>;
  return <>
    {lines.map((points, index) => <Line key={index} points={points} color="#4fd1b0" lineWidth={2} transparent opacity={0.95} />)}
    {stops.map((stop) => {
      const Icon = STOP_ICON[stop.type];
      return <group key={stop.id} position={place(stop.lng, stop.lat)}>
        <Html center zIndexRange={[60, 0]}>
          <button type="button" className={`relief-guide-pin${selectedId === stop.id ? " is-selected" : ""}`} aria-label={`${STOP_TYPE_LABEL[stop.type]}: ${stop.name}`} title={stop.name} onClick={(event) => { event.stopPropagation(); onSelect(stop.id); }}><Icon aria-hidden="true" /></button>
        </Html>
      </group>;
    })}
  </>;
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
  const regionNodes = useRef(new Map<string, HTMLSpanElement>());
  const regionBadgeStatuses = useRef(new Map<string, MapRegionStatus>());
  const regionProjection = useMemo(() => new Vector3(), []);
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
      zoom: factor => { if (!controls.current) return; const distance = camera.position.distanceTo(controls.current.target); fly(controls.current.target.clone(), Math.max(1.7, Math.min(100, distance * factor))); },
      reset: () => { const view = focusFrame([], size.width / size.height); fly(new Vector3(...view.target), view.distance); },
      locate: (lat, lng) => { const [x, z] = projectPoint(lng, lat); fly(new Vector3(x, 0.8, z), 8); },
      fit: points => {
        if (!points.length) return;
        const projected = points.map(point => projectPoint(point.lng, point.lat));
        const xs = projected.map(point => point[0]), zs = projected.map(point => point[1]);
        const width = Math.max(...xs) - Math.min(...xs), height = Math.max(...zs) - Math.min(...zs);
        const distance = Math.max(2.4, Math.min(100, Math.max(height, width / (size.width / size.height)) * 1.9));
        fly(new Vector3((Math.min(...xs) + Math.max(...xs)) / 2, 0.4, (Math.min(...zs) + Math.max(...zs)) / 2), distance);
      },
    };
    return () => { props.api.current = null; };
  }, [size.width, size.height]);

  useEffect(() => {
    const canvas = gl.domElement;
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "Interactive 3D terrain map. Use arrow keys to pan.");
    const onKeyDown = (event: KeyboardEvent) => {
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key) || !controls.current) return;
      event.preventDefault();
      const amount = Math.max(0.7, camera.position.distanceTo(controls.current.target) * 0.055);
      const shift = new Vector3(event.key === "ArrowLeft" ? -amount : event.key === "ArrowRight" ? amount : 0, 0, event.key === "ArrowUp" ? -amount : event.key === "ArrowDown" ? amount : 0);
      controls.current.target.add(shift);
      camera.position.add(shift);
      controls.current.update();
    };
    const onDoubleClick = (event: MouseEvent) => {
      if (!controls.current) return;
      const rect = canvas.getBoundingClientRect();
      const pointer = new Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      const raycaster = new Raycaster();
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(Array.from(groups.current.values()), true)[0];
      const distance = camera.position.distanceTo(controls.current.target);
      const target = hit?.point ?? controls.current.target.clone();
      fly(target, Math.max(1.7, distance * 0.55));
    };
    canvas.addEventListener("keydown", onKeyDown);
    canvas.addEventListener("dblclick", onDoubleClick);
    return () => { canvas.removeEventListener("keydown", onKeyDown); canvas.removeEventListener("dblclick", onDoubleClick); };
  }, [camera, gl]);
  useEffect(() => {
    const host = gl.domElement.parentElement;
    if (!host) return;
    const user = document.createElement('span'); user.className = 'relief-user'; user.title = 'You are here';
    Object.assign(user.style, { position: 'absolute', zIndex: '13', display: 'none' }); host.append(user); userNode.current = user;
    return () => { user.remove(); userNode.current = null; };
  }, [gl]);
  useEffect(() => {
    const host = gl.domElement.parentElement;
    if (!host || !props.signedIn) return;
    const overlay = document.createElement("div");
    overlay.className = "relief-region-overlay";
    overlay.setAttribute("role", "group");
    overlay.setAttribute("aria-label", "Personal trail region statuses");
    for (const { name } of REGION_BADGE_POINTS) {
      const badge = document.createElement("span");
      badge.className = "relief-region-badge relief-region-locked";
      badge.setAttribute("aria-label", `${name}: locked`);
      badge.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 10V7a6 6 0 0 1 12 0v3M5 10h14v11H5z" /></svg><span></span>';
      badge.lastElementChild!.textContent = name;
      overlay.append(badge);
      regionNodes.current.set(name, badge);
    }
    host.append(overlay);
    return () => {
      overlay.remove();
      regionNodes.current.clear();
      regionBadgeStatuses.current.clear();
    };
  }, [gl, props.signedIn]);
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
    if (controls.current && !flight.current) {
      const target = controls.current.target;
      const x = Math.max(-23, Math.min(23, target.x));
      const z = Math.max(-26, Math.min(25, target.z));
      const shiftX = x - target.x, shiftZ = z - target.z;
      if (shiftX || shiftZ) { target.x = x; target.z = z; camera.position.x += shiftX; camera.position.z += shiftZ; }
    }
    const projected = new Vector3();
    if (userNode.current) {
      userNode.current.style.display = props.userPos ? 'block' : 'none';
      if (props.userPos) { const [x,z] = projectPoint(props.userPos.lng, props.userPos.lat); projected.set(x,1.1,z).project(camera); userNode.current.style.transform = `translate(${(projected.x+1)*size.width/2-7}px, ${(1-projected.y)*size.height/2-7}px)`; }
    }
    for (const { name, point: [x, z] } of REGION_BADGE_POINTS) {
      const badge = regionNodes.current.get(name);
      if (!badge) continue;
      regionProjection.set(x, 1.4, z).project(camera);
      const px = (regionProjection.x + 1) * size.width / 2;
      const py = (1 - regionProjection.y) * size.height / 2;
      const visible = regionProjection.z > -1 && regionProjection.z < 1 && px >= 0 && px <= size.width && py >= 0 && py <= size.height;
      badge.style.display = visible ? "inline-flex" : "none";
      badge.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, -50%)`;
      const status = props.regionStatuses[name] ?? "locked";
      if (regionBadgeStatuses.current.get(name) !== status) {
        badge.className = `relief-region-badge relief-region-${status}`;
        badge.setAttribute("aria-label", `${name}: ${status.replace("_", " ")}`);
        regionBadgeStatuses.current.set(name, status);
      }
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
    {terrain && reliefStates.map(state => <StateShape key={state.name} state={state} dem={terrain.dem} map={terrain.map} active={props.selected === state.name} hovered={props.hovered === state.name} muted={props.region !== 'All India' && props.region !== state.region} locked={props.signedIn && !props.completedStates.includes(state.name)} groupRef={group => { if (group) groups.current.set(state.name, group); else groups.current.delete(state.name); }} onSelect={props.onSelect} onHover={props.onHover} />)}
    {terrain && props.routeStops.length > 0 && <RouteOverlay stops={props.routeStops} dem={terrain.dem} selectedStopId={props.selectedRouteStopId} controls={controls} onSelect={props.onRouteStopSelect} />}
    {terrain && props.guideStops.length > 0 && <GuideOverlay stops={props.guideStops} segments={props.guideSegments} dem={terrain.dem} selectedId={props.selectedGuideStopId} controls={controls} onSelect={props.onGuideStopSelect} onCluster={props.onGuideCluster} />}
    <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.08} minDistance={1.7} maxDistance={100} maxPolarAngle={Math.PI * 0.46} minPolarAngle={0.15} zoomSpeed={0.7} onStart={() => { flight.current = null; }} />
  </>;
}
export function ReliefScene(props: Props) {
  return <Canvas shadows dpr={[1, 1.5]} camera={{ position: [0, 32, 22], fov: 45, near: 0.5, far: 120 }} gl={{ antialias: true }} onCreated={({ gl }) => { gl.shadowMap.type = PCFShadowMap; }}><World {...props} /></Canvas>;
}
