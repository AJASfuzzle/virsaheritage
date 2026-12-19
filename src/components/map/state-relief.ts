/// <reference types="google.maps" />
import states from "@/lib/atlas-states.json";

// Boundary source: https://github.com/RajShukla1/india-geojson (CC BY 4.0).
// Simplified display outlines; not certified survey boundaries.
export function installStateRelief(map: google.maps.Map, onSelect: (name: string | null) => void) {
  const g = google.maps;
  const ns = "http://www.w3.org/2000/svg";
  let selected: string | null = null;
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
    face.style.transition = "transform 200ms ease, fill-opacity 200ms ease";
    group.append(side, face); svg.append(group);
    return { state, group, side, face };
  });
  const paintSelection = () => {
    for (const { state, group, face, side } of groups) {
      const active = state.name === selected;
      face.setAttribute("fill-opacity", active ? "0.72" : "0.12");
      face.style.transform = `translateY(${active ? -7 : -2}px)`;
      side.setAttribute("stroke", "var(--primary)");
      side.setAttribute("stroke-width", active ? "3" : "1");
      group.style.filter = active ? "drop-shadow(0 5px 3px rgba(0,0,0,0.3))" : "none";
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
  const click = data.addListener("click", (event: google.maps.Data.MouseEvent) => {
    const name = String(event.feature.getProperty("name"));
    selected = selected === name ? null : name;
    paintSelection(); onSelect(selected);
  });
  return () => { click.remove(); data.setMap(null); overlay.setMap(null); };
}
