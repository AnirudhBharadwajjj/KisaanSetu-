import React from "react";
import "leaflet/dist/leaflet.css";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Tooltip,
  Polyline,
} from "react-leaflet";
import { farms } from "./engine.mjs";
export default function MapView({ batch, line }) {
  const pins = [
    ...new Set(batch.flatMap((o) => o.items.map((p) => p.farm))),
  ].map((name) => ({ name, point: farms[name], color: "#059669" }));
  for (const o of batch)
    pins.push({ name: o.area + " #" + o.id, point: o.point, color: "#2563eb" });
  return (
    <MapContainer
      key={batch.map((o) => o.id).join()}
      style={{ height: 360, background: "#eef4ed" }}
      bounds={pins.length ? pins.map((p) => p.point) : Object.values(farms)}
      boundsOptions={{ padding: [35, 35] }}
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      />
      {line.length > 0 && (
        <Polyline positions={line} color="#0f766e" weight={4} />
      )}
      {pins.map((p) => (
        <CircleMarker
          key={p.name}
          center={p.point}
          radius={9}
          pathOptions={{
            color: "white",
            weight: 2,
            fillColor: p.color,
            fillOpacity: 1,
          }}
        >
          <Tooltip permanent direction="top">
            {line.length ? line.indexOf(p.point) + 1 + ". " : ""}
            {p.name}
          </Tooltip>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
