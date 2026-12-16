"use client";

import { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const CLAVE = process.env.NEXT_PUBLIC_MAPTILER_KEY;
const CENTRO = [-17.7833, -63.1821];
const iconos = new Map();

function textoPrecio(p) {
  if (p.precio == null) return "Consultar";
  const sim = p.moneda === "BOB" ? "Bs " : "$";
  const v = Number(p.precio);
  if (p.operacion === "alquiler") return sim + v.toLocaleString("es-BO") + "/mes";
  if (v >= 1000000) return sim + (v / 1000000).toFixed(1).replace(".0", "") + "M";
  if (v >= 10000) return sim + Math.round(v / 1000) + "k";
  return sim + v.toLocaleString("es-BO");
}

function icono(texto) {
  if (!iconos.has(texto)) {
    iconos.set(texto, L.divIcon({
      className: "",
      html: '<span style="display:inline-block;transform:translate(-50%,-50%);background:#fff;color:#0f172a;font:700 12px system-ui,sans-serif;padding:5px 10px;border-radius:999px;box-shadow:0 2px 8px rgba(15,23,42,.25);white-space:nowrap;">' + texto + "</span>",
      iconSize: [0, 0]
    }));
  }
  return iconos.get(texto);
}

function Cargador({ operacion, tipo, busqueda, alCargar }) {
  const map = useMap();
  const timer = useRef(null);
  const ctrl = useRef(null);

  function cargar() {
    const b = map.getBounds();
    const q = new URLSearchParams({
      norte: b.getNorth(), sur: b.getSouth(), este: b.getEast(), oeste: b.getWest()
    });
    if (operacion) q.set("operacion", operacion);
    if (tipo) q.set("tipo", tipo);
    if (busqueda) q.set("q", busqueda);
    ctrl.current?.abort();
    ctrl.current = new AbortController();
    fetch("/api/publico/mapa?" + q.toString(), { signal: ctrl.current.signal })
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(d => alCargar(d))
      .catch(() => {});
  }

  function programar() {
    clearTimeout(timer.current);
    timer.current = setTimeout(cargar, 300);
  }

  useMapEvents({ moveend: programar });

  useEffect(() => {
    cargar();
    return () => {
      clearTimeout(timer.current);
      ctrl.current?.abort();
    };
  }, [operacion, tipo, busqueda]);

  return null;
}

export default function MapaPublico({ operacion = "", tipo = "", busqueda = "" }) {
  const [datos, setDatos] = useState({ total: 0, mostrando: 0, items: [] });

  if (!CLAVE) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center text-sm text-slate-500">
        El mapa aún no está configurado.
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      <MapContainer center={CENTRO} zoom={12} minZoom={6} className="h-full w-full">
        <TileLayer
          url={"https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key=" + CLAVE}
          attribution="&copy; MapTiler &copy; OpenStreetMap contributors"
        />
        <Cargador operacion={operacion} tipo={tipo} busqueda={busqueda} alCargar={setDatos} />
        {datos.items.map(p => (
          <Marker key={p.id} position={[p.lat, p.lng]} icon={icono(textoPrecio(p))}>
            <Popup>
              <a href={"/propiedad/" + p.id} style={{ display: "block", width: 190, textDecoration: "none", color: "#0f172a" }}>
                {p.portada_url && (
                  <img src={p.portada_url} alt="" style={{ width: "100%", height: 100, objectFit: "cover", borderRadius: 8 }} />
                )}
                <strong style={{ display: "block", marginTop: 6, fontSize: 13 }}>{p.titulo}</strong>
                <span style={{ fontSize: 12, color: "#64748b" }}>{[p.zona, p.ciudad].filter(Boolean).join(", ")}</span>
                <span style={{ display: "block", marginTop: 4, fontWeight: 800, color: "#3d2de0" }}>{textoPrecio(p)}</span>
              </a>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
      <p className="absolute left-3 top-3 z-[1000] rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow">
        Mostrando {datos.mostrando} de {datos.total} propiedades
      </p>
    </div>
  );
}
