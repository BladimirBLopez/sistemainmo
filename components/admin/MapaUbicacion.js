"use client";

import { useEffect, useRef, useState } from "react";


import {
  maplibregl,
  configurarCartografia,
  CLAVE_MAPTILER,
  estiloMapa,
  coordenadasValidas
} from "@/lib/cartografia";

export default function MapaUbicacion({
  position,
  onPositionChange
}) {
  const contenedor = useRef(null);
  const mapaRef = useRef(null);
  const marcadorRef = useRef(null);
  const posicionRef = useRef(position);
  const cambioRef = useRef(onPositionChange);

  const [error, setError] = useState("");

  useEffect(() => {
    cambioRef.current = onPositionChange;
  }, [onPositionChange]);

  useEffect(() => {
    posicionRef.current = position;

    const lat = Number(position.lat);
    const lng = Number(position.lng);

    if (!coordenadasValidas(lat, lng)) return;

    const mapa = mapaRef.current;
    const marcador = marcadorRef.current;

    if (!mapa || !marcador) return;

    const actual = marcador.getLngLat();

    if (
      Math.abs(actual.lat - lat) < 0.0000001 &&
      Math.abs(actual.lng - lng) < 0.0000001
    ) return;

    marcador.setLngLat([lng, lat]);

    mapa.easeTo({
      center: [lng, lat],
      zoom: Math.max(mapa.getZoom(), 15),
      duration: 600
    });

  }, [position.lat, position.lng]);

  useEffect(() => {
    if (!CLAVE_MAPTILER || !contenedor.current) return;

    const inicial = posicionRef.current;
    const lat = Number(inicial.lat);
    const lng = Number(inicial.lng);

    if (!coordenadasValidas(lat, lng)) return;

    let mapa;
    let marcador;
    let observador;
    let activo = true;

    try {
      configurarCartografia();
      mapa = new maplibregl.Map({
        container: contenedor.current,
        style: estiloMapa("calles"),
        center: [lng, lat],
        zoom: 15,
        maxZoom: 19,
        scrollZoom: false,
        dragRotate: false,
        pitchWithRotate: false
      });

      mapaRef.current = mapa;

      mapa.addControl(
        new maplibregl.NavigationControl({
          showCompass: false
        }),
        "top-right"
      );

      marcador = new maplibregl.Marker({
        color: "#2563eb",
        draggable: true
      })
        .setLngLat([lng, lat])
        .addTo(mapa);

      marcadorRef.current = marcador;

      function actualizar(punto) {
        if (!activo) return;

        const normalizado = punto.wrap();

        if (!coordenadasValidas(
          normalizado.lat, normalizado.lng
        )) return;

        marcador.setLngLat(normalizado);

        cambioRef.current?.({
          lat: normalizado.lat,
          lng: normalizado.lng
        });
      }

      mapa.on("click", evento => {
        actualizar(evento.lngLat);
      });

      marcador.on("dragend", () => {
        actualizar(marcador.getLngLat());
      });

      mapa.on("load", () => {
        if (activo) setError("");
      });

      mapa.on("error", () => {
        if (activo && !mapa.isStyleLoaded()) {
          setError("No se pudo cargar la cartografia.");
        }
      });

      observador = new ResizeObserver(() => {
        if (activo) mapa.resize();
      });

      observador.observe(contenedor.current);

    } catch {
      setError("No se pudo iniciar el mapa.");
    }

    return () => {
      activo = false;
      observador?.disconnect();
      marcador?.remove();
      mapa?.remove();
      mapaRef.current = null;
      marcadorRef.current = null;
    };
  }, []);

  if (!CLAVE_MAPTILER) {
    return (
      <p role="alert" className="rounded-xl bg-slate-100 p-4 text-sm">
        Cartografia no configurada.
      </p>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-200">
      <div
        ref={contenedor}
        className="h-[350px] w-full"
      />

      {error && (
        <p role="alert" className="absolute left-3 top-3 rounded-lg bg-white p-3 text-xs text-red-700 shadow-soft">
          {error}
        </p>
      )}
    </div>
  );
}
