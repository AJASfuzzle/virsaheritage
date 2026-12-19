/// <reference types="google.maps" />
import states from "@/lib/atlas-states.json";
import { flightFrame, stateCamera } from "./state-flight";

// Boundary source: https://github.com/RajShukla1/india-geojson (CC BY 4.0).
// Simplified display outlines; not certified survey boundaries.
export function installStateRelief(map: google.maps.Map, onSelect: (name: string | null) => void) {
  const g = google.maps;
  const ns = "http://www.w3.org/2000/svg";
  let selected: string | null = null;
  let frame = 0;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const overview = { center: map.getCenter()?.toJSON() ?? { lat: 22.6, lng: 80.3 }, zoom: map.getZoom() ?? 5 };
  const data = new g.Data({ map });
  data.addGeoJson({ type: "FeatureCollection", features: states.map((state) => ({
    type: "Feature", properties: { name: state.name },
    geometry: { type: "MultiPolygon", coordinates: state.rings.map((ring) => [ring]) },
  })) });
  data.setStyle({ fillOpacity: 0, strokeWeight: 0, clickable: true });
  const svg = document.createElementNS(ns, "svg");
  Object.assign(svg.style, { position: "absolute", width: "1px", height: "1px", overflow: "visible", pointerEvents: "none" });
  svg.setAttribute("aria-hidden", "true");
  const groups = states.map((state) => {
    const group = document.createElementNS(ns, "g");
    group.dataset['state'] = state.name;
    const side = document.createElementNS(ns, "path");
    const face = document.createElementNS(ns, "path");
    side.setAttribute("fill", "var(--primary)");
    side.setAttribute("fill-opacity", "0.4");
    face.setAttribute("fill", "var(--primary)");
    face.setAttribute("stroke", "var(--primary)");
    face.setAttribute("stroke-width", "0.8");
    face.setAttribute("fill-rule", "evenodd");
    group.append(side, face); svg.append(group);
    return { state, group, side, face, elevation: 0 };
  });
  const paintSelection = () => {
    for (const { state, group, face, side, elevation } of groups) {
      const active = state.name === selected;
      face.setAttribute("fill-opacity", String(0.12 + 0.6 * elevation));
      face.style.transform = `translateY(${-2 - 10 * elevation}px)`;
      side.setAttribute("stroke", "var(--primary)");
      side.setAttribute("stroke-width", String(1 + 2 * elevation));
      group.style.filter = elevation > 0 ? `drop-shadow(0 ${2 + 5 * elevation}px ${2 + elevation}px rgba(0,0,0,${0.3 * elevation}))` : "none";
      group.dataset['raised'] = String(active);
      if (active) svg.append(group);
    }
  };
  const overlay = new g.OverlayView();
  overlay.onAdd = () => { overlay.getPanes()?.overlayLayer.append(svg); paintSelection(); };
  overlay.draw = () => {
    const projection = overlay.getProjection();
    if (!projection) return;
    for (const { state, face, side } of groups) {
      const d = state.rings.map((ring) => ring.map(([lng, lat], i) => {
        if (lat === undefined || lng === undefined) return "";
        const p = projection.fromLatLngToDivPixel(new g.LatLng(lat, lng));
        return p ? `${i ? "L" : "M"}${p.x.toFixed(2)},${p.y.toFixed(2)}` : "";
      }).join("") + "Z").join("");
      face.setAttribute("d", d); side.setAttribute("d", d);
    }
  };
  overlay.onRemove = () => svg.remove();
  overlay.setMap(map);
  const stopFlight = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    // User gestures take control of the camera without leaving a half-raised state.
    for (const item of groups) item.elevation = item.state.name === selected ? 1 : 0;
    paintSelection();
  };
  const flyToSelection = () => {
    cancelAnimationFrame(frame);
    const from = { center: map.getCenter()?.toJSON() ?? overview.center, zoom: map.getZoom() ?? overview.zoom };
    const state = states.find((item) => item.name === selected);
    const host = map.getDiv();
    const to = state ? stateCamera(state.rings, host.clientWidth, host.clientHeight) : overview;
    const elevations = groups.map((item) => item.elevation);
    const start = performance.now();
    const tick = (now: number) => {
      const progress = reducedMotion.matches ? 1 : Math.min(1, (now - start) / 1200);
      const { camera, eased } = flightFrame(from, to, progress);
      map.moveCamera(camera);
      groups.forEach((item, index) => {
        const initial = elevations[index] ?? 0;
        item.elevation = initial + ((item.state.name === selected ? 1 : 0) - initial) * eased;
      });
      paintSelection();
      if (progress < 1) frame = requestAnimationFrame(tick);
      else frame = 0;
    };
    frame = requestAnimationFrame(tick);
  };
  const click = data.addListener("click", (event: google.maps.Data.MouseEvent) => {
    const name = String(event.feature.getProperty("name"));
    selected = selected === name ? null : name;
    paintSelection(); onSelect(selected); flyToSelection();
  });
  const drag = map.addListener("dragstart", stopFlight);
  const host = map.getDiv();
  host.addEventListener("wheel", stopFlight, { passive: true });
  host.addEventListener("pointerdown", stopFlight);
  host.addEventListener("keydown", stopFlight);
  return () => {
    cancelAnimationFrame(frame); click.remove(); drag.remove();
    host.removeEventListener("wheel", stopFlight);
    host.removeEventListener("pointerdown", stopFlight);
    host.removeEventListener("keydown", stopFlight);
    data.setMap(null); overlay.setMap(null);
  };
}
