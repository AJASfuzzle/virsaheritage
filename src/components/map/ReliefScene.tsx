import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Environment, Lightformer, Grid } from '@react-three/drei';
import { EdgesGeometry, ExtrudeGeometry, Float32BufferAttribute, Group, PCFShadowMap, Shape, Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { reliefStates, projectPoint, focusFrame, containsPoint, type Region } from './relief-data';
import type { AtlasPin } from '@/lib/atlas-pins';

export type ReliefHandle = { zoom: (factor: number) => void; reset: () => void; locate: (lat: number, lng: number) => void };
type Props = {
  selected: string | null; hovered: string | null; region: Region; pins: AtlasPin[];
  onSelect: (name: string | null) => void; onHover: (name: string | null) => void;
  onPin: (pin: AtlasPin) => void; onReady: () => void; api: RefObject<ReliefHandle | null>;
  userPos: { lat: number; lng: number } | null; visitedIds: Set<string>;
};
function StateShape({ state, active, hovered, muted, groupRef, onSelect, onHover }: {
  state: typeof reliefStates[number]; active: boolean; hovered: boolean; muted: boolean;
  groupRef: (group: Group | null) => void; onSelect: Props['onSelect']; onHover: Props['onHover'];
}) {
  const geometry = useMemo(() => {
    const shapes = state.rings.map(ring => {
      const shape = new Shape();
      ring.forEach(([lng, lat], i) => { const [x, z] = projectPoint(lng!, lat!); if (!i) shape.moveTo(x, -z); else shape.lineTo(x, -z); });
      shape.closePath(); return shape;
    });
    const g = new ExtrudeGeometry(shapes, { depth: 0.5, bevelEnabled: false, steps: 1 });
    g.rotateX(-Math.PI / 2);
    // Collapse per-island material groups into one draw, retaining dark extrusion sides.
    g.clearGroups();
    const normals = g.getAttribute('normal');
    const colors = new Float32Array(normals.count * 3);
    for (let i = 0; i < normals.count; i++) { const shade = normals.getY(i) > 0.5 ? 1 : 0.43; colors.set([shade, shade, shade], i * 3); }
    g.setAttribute('color', new Float32BufferAttribute(colors, 3));
    return g;
  }, [state]);
  const edges = useMemo(() => new EdgesGeometry(geometry, 35), [geometry]);
  useEffect(() => () => { geometry.dispose(); edges.dispose(); }, [geometry, edges]);
  return <group ref={groupRef} name={state.name}>
    <mesh geometry={geometry} castShadow receiveShadow
      onPointerOver={e => { e.stopPropagation(); onHover(state.name); }}
      onPointerOut={() => onHover(null)}
      onClick={e => { e.stopPropagation(); if (e.delta < 5) onSelect(active ? null : state.name); }}>
      <meshStandardMaterial vertexColors color={active || hovered ? '#ffe0a0' : muted ? '#626877' : state.color} roughness={0.85} />
    </mesh>
    <lineSegments geometry={edges}><lineBasicMaterial color={active ? '#fff0c4' : '#3b3835'} transparent opacity={active ? 0.7 : 0.35} /></lineSegments>
  </group>;
}
function World(props: Props) {
  const { camera, gl, size } = useThree();
  const controls = useRef<OrbitControlsImpl>(null);
  const groups = useRef(new Map<string, Group>());
  const flight = useRef<{ from: Vector3; to: Vector3; fromTarget: Vector3; toTarget: Vector3; elapsed: number } | null>(null);
  const ready = useRef(false);
  const pinNodes = useRef(new Map<string, HTMLButtonElement>());
  const userNode = useRef<HTMLSpanElement | null>(null);
  const latest = useRef(props); latest.current = props;
  const reduced = useRef(false);
  const pinStates = useMemo(() => new Map(props.pins.map(pin => [pin.id, reliefStates.find(s => containsPoint(s.name, pin.lng, pin.lat))?.name])), [props.pins]);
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
    for (const pin of props.pins) {
      const button = document.createElement('button');
      button.className = 'relief-pin'; button.setAttribute('aria-label', `Explore ${pin.name}`); button.title = pin.name;
      Object.assign(button.style, { position: 'absolute', zIndex: '12', left: '0', top: '0' });
      button.addEventListener('click', () => latest.current.onPin(pin));
      host.append(button); pinNodes.current.set(pin.id, button);
    }
    const user = document.createElement('span'); user.className = 'relief-user'; user.title = 'You are here';
    Object.assign(user.style, { position: 'absolute', zIndex: '13', display: 'none' }); host.append(user); userNode.current = user;
    return () => { pinNodes.current.forEach(node => node.remove()); pinNodes.current.clear(); user.remove(); userNode.current = null; };
  }, [gl, props.pins]);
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
    const occupied: Array<[number, number]> = [];
    for (const pin of props.pins) {
      const node = pinNodes.current.get(pin.id); if (!node) continue;
      const [x, z] = projectPoint(pin.lng, pin.lat);
      const name = pinStates.get(pin.id), lift = name ? groups.current.get(name)?.position.y ?? 0 : 0;
      projected.set(x, 0.6 + lift, z).project(camera);
      const baseX = (projected.x + 1) * size.width / 2, baseY = (1 - projected.y) * size.height / 2;
      let px = baseX, py = baseY;
      for (let step = 0; step < 120 && occupied.some(([ox, oy]) => Math.hypot(px - ox, py - oy) < 23); step++) {
        const radius = 12 + 5 * Math.sqrt(step), angle = step * 2.4;
        px = baseX + Math.cos(angle) * radius; py = baseY + Math.sin(angle) * radius;
      }
      occupied.push([px, py]);
      node.style.transform = `translate(${px - 5}px, ${py - 5}px)`;
      node.style.visibility = Math.abs(projected.x) <= 1 && Math.abs(projected.y) <= 1 && projected.z < 1 ? 'visible' : 'hidden';
      node.classList.toggle('is-visited', props.visitedIds.has(pin.trail?.id ?? pin.id));
    }
    if (userNode.current) {
      userNode.current.style.display = props.userPos ? 'block' : 'none';
      if (props.userPos) { const [x,z] = projectPoint(props.userPos.lng, props.userPos.lat); projected.set(x,0.8,z).project(camera); userNode.current.style.transform = `translate(${(projected.x+1)*size.width/2-7}px, ${(1-projected.y)*size.height/2-7}px)`; }
    }
    gl.domElement.parentElement?.setAttribute('data-camera-moving', String(!!flight.current));
    if (!ready.current) { ready.current = true; gl.domElement.parentElement?.setAttribute('data-scene-ready', 'true'); props.onReady(); }
  });
  return <>
    <color attach="background" args={['#222332']} />
    <fog attach="fog" args={['#222332', 65, 110]} />
    <Environment resolution={64}><Lightformer intensity={1.4} position={[0, 18, 0]} rotation-x={-Math.PI / 2} scale={40} /><Lightformer intensity={0.65} color="#9faacb" position={[-20, 8, 8]} scale={30} /></Environment>
    <directionalLight position={[-12, 25, 12]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]} shadow-normalBias={0.06} shadow-camera-left={-22} shadow-camera-right={22} shadow-camera-top={22} shadow-camera-bottom={-22} shadow-camera-near={1} shadow-camera-far={70} />
    <mesh rotation-x={-Math.PI / 2} position={[0, -0.15, 0]} receiveShadow><planeGeometry args={[140, 140]} /><meshStandardMaterial color="#2e2f40" roughness={1} /></mesh>
    <Grid position={[0, -0.12, 0]} args={[120, 120]} cellSize={1} sectionSize={5} cellThickness={0.45} sectionThickness={0.8} cellColor="#515366" sectionColor="#69687b" fadeDistance={120} fadeStrength={0.8} infiniteGrid />
    {reliefStates.map(state => <StateShape key={state.name} state={state} active={props.selected === state.name} hovered={props.hovered === state.name} muted={props.region !== 'All India' && props.region !== state.region} groupRef={group => { if (group) groups.current.set(state.name, group); else groups.current.delete(state.name); }} onSelect={props.onSelect} onHover={props.onHover} />)}
    <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.08} minDistance={6} maxDistance={75} maxPolarAngle={Math.PI * 0.46} minPolarAngle={0.15} zoomSpeed={0.7} onStart={() => { flight.current = null; }} />
  </>;
}
export function ReliefScene(props: Props) {
  return <Canvas shadows dpr={[1, 1.5]} camera={{ position: [0, 32, 22], fov: 45, near: 0.5, far: 120 }} gl={{ antialias: true }} onCreated={({ gl }) => { gl.shadowMap.type = PCFShadowMap; }}><World {...props} /></Canvas>;
}
