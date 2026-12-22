"use client";

import { simboloMoneda } from "@/lib/formato";
import { useEffect, useRef, useState } from "react";

import {
  maplibregl,
  configurarCartografia,
  CLAVE_MAPTILER as CLAVE,
  CENTRO_BOLIVIA_MARKET as CENTRO,
  estiloMapa,
  coordenadasValidas
} from "@/lib/cartografia";

const FUENTE = "inmuebles";
const INVENTARIO_VACIO = Object.freeze([]);

function textoPrecio(p) {
  if (p.precio == null || !Number.isFinite(Number(p.precio))) {
    return "Consultar";
  }
  const moneda = simboloMoneda(p.moneda);
  const precio = Number(p.precio).toLocaleString("es-BO", {
    maximumFractionDigits: 0
  });
  return `${moneda} ${precio}`;
}

function geojson(items) {
  return {
    type: "FeatureCollection",
    features: items.filter(p =>
      coordenadasValidas(p.lat, p.lng)
    ).map(p => ({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [p.lng, p.lat]
      },
      properties: {
        id: String(p.id),
        precio: textoPrecio(p)
      }
    }))
  };
}

function registrarCapsula(mapa, id, fondo, borde) {
  if (mapa.hasImage(id)) return;

  const canvas = document.createElement("canvas");
  canvas.width = 72;
  canvas.height = 64;

  const ctx = canvas.getContext("2d");
  ctx.beginPath();
  ctx.moveTo(32, 2);
  ctx.lineTo(40, 2);
  ctx.arc(40, 32, 30, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(32, 62);
  ctx.arc(32, 32, 30, Math.PI / 2, Math.PI * 1.5);
  ctx.closePath();
  ctx.fillStyle = fondo;
  ctx.fill();
  ctx.strokeStyle = borde;
  ctx.lineWidth = 2;
  ctx.stroke();

  mapa.addImage(id, ctx.getImageData(0, 0, 72, 64), {
    pixelRatio: 2,
    stretchX: [[32, 40]],
    content: [16, 8, 56, 56]
  });
}

function actualizarCapas(mapa, items) {
  const datos = geojson(items);
  const existente = mapa.getSource(FUENTE);

  if (existente) {
    existente.setData(datos);
    return;
  }

  if (!mapa.isStyleLoaded()) return;

  registrarCapsula(
    mapa, "bm-precio", "#ffffff", "#94a3b8"
  );
  registrarCapsula(
    mapa, "bm-seleccion", "#101827", "#ffffff"
  );

  mapa.addSource(FUENTE, {
    type: "geojson",
    data: datos,
    cluster: true,
    clusterMaxZoom: 16,
    clusterRadius: 48
  });

  mapa.addLayer({
    id: "inmuebles-grupos",
    type: "circle",
    source: FUENTE,
    filter: ["has", "point_count"],
    paint: {
      "circle-color": "#4a3aff",
      "circle-radius": [
        "step", ["get", "point_count"],
        19, 10, 22, 50, 26
      ],
      "circle-stroke-width": 3,
      "circle-stroke-color": "#ffffff"
    }
  });

  mapa.addLayer({
    id: "inmuebles-conteo",
    type: "symbol",
    source: FUENTE,
    filter: ["has", "point_count"],
    layout: {
      "text-field": ["get", "point_count_abbreviated"],
      "text-size": 13,
      "text-allow-overlap": true
    },
    paint: {
      "text-color": "#ffffff"
    }
  });

  mapa.addLayer({
    id: "inmuebles-precios",
    type: "symbol",
    source: FUENTE,
    filter: ["!", ["has", "point_count"]],
    layout: {
      "icon-image": "bm-precio",
      "icon-text-fit": "both",
      "icon-text-fit-padding": [5, 10, 5, 10],
      "text-field": ["get", "precio"],
      "text-size": 13,
      "icon-rotation-alignment": "viewport",
      "icon-pitch-alignment": "viewport",
      "text-rotation-alignment": "viewport",
      "text-pitch-alignment": "viewport"
    },
    paint: {
      "text-color": "#101827"
    }
  });

  mapa.addLayer({
    id: "inmuebles-seleccion",
    type: "symbol",
    source: FUENTE,
    filter: ["==", ["get", "id"], ""],
    layout: {
      "icon-image": "bm-seleccion",
      "icon-text-fit": "both",
      "icon-text-fit-padding": [5, 10, 5, 10],
      "text-field": ["get", "precio"],
      "text-size": 13,
      "icon-allow-overlap": true,
      "text-allow-overlap": true,
      "icon-rotation-alignment": "viewport",
      "icon-pitch-alignment": "viewport",
      "text-rotation-alignment": "viewport",
      "text-pitch-alignment": "viewport"
    },
    paint: {
      "text-color": "#ffffff"
    }
  });
}

function resaltarPropiedad(mapa, id = "") {
  if (!mapa?.getLayer("inmuebles-seleccion")) return;

  mapa.setFilter("inmuebles-seleccion",
    ["==", ["get", "id"], String(id)]
  );

  mapa.setFilter("inmuebles-precios", [
    "all",
    ["!", ["has", "point_count"]],
    ["!=", ["get", "id"], String(id)]
  ]);
}

function crearFicha(p) {
  const ficha = document.createElement("a");
  ficha.href = "/propiedad/" + encodeURIComponent(p.id);
  ficha.className = "bm-ficha-mapa";

  if (p.portada_url) {
    try {
      const url = new URL(p.portada_url);
      if (url.protocol === "https:") {
        const imagen = document.createElement("img");
        imagen.src = url.href;
        imagen.alt = p.titulo || "Propiedad";
        imagen.loading = "lazy";
        imagen.className = "bm-ficha-imagen";
        ficha.append(imagen);
      }
    } catch {}
  }

  const titulo = document.createElement("p");
  titulo.className = "bm-ficha-titulo";
  titulo.textContent = p.titulo || "Propiedad";

  const ubicacion = document.createElement("p");
  ubicacion.className = "mt-1 text-xs text-slate-500";
  ubicacion.textContent = [p.zona, p.ciudad].filter(Boolean).join(", ");

  const precio = document.createElement("p");
  precio.className = "mt-2 text-lg font-display font-semibold text-slate-900";
  precio.textContent = textoPrecio(p);

  const enlace = document.createElement("p");
  enlace.className = "mt-3 rounded-lg bg-slate-900 px-3 py-2 text-center text-white";
  enlace.textContent = "Ver propiedad";

  const aviso = document.createElement("p");
  aviso.className = "mt-2 text-xs text-slate-500";
  aviso.textContent = "Ubicación aproximada";

  const detalles = document.createElement("p");
  detalles.className = "mt-2 text-xs text-slate-600";
  detalles.textContent = [
    p.dormitorios > 0 ? p.dormitorios + " dorm." : "",
    p.banos > 0 ? p.banos + " baños" : "",
    p.parqueos > 0 ? p.parqueos + " garajes" : ""
  ].filter(Boolean).join(" · ");

  ficha.append(precio, titulo, ubicacion);
  if (detalles.textContent) ficha.append(detalles);
  ficha.append(aviso, enlace);
  return ficha;
}

export default function MapaPublico({
  operacion = "",
  tipo = "",
  busqueda = "",
  departamento = "",
  moneda = "",
  minimo = null,
  maximo = null,
  dormitorios = null,
  banos = null,
  superficie = null,
  onResultados,
  onFallo,
  onSeleccion,
  onAgrupacion,
  panelIntegrado = false,
  seleccionActiva = "",
  seleccionada = "",
  propiedadesIniciales = INVENTARIO_VACIO,
  objetivoMapa = null
}) {
  const contenedor = useRef(null);
  const mapaRef = useRef(null);
  const itemsRef = useRef([]);
  const filtros = useRef({
    operacion, tipo, busqueda, departamento,
    moneda, minimo, maximo,
    dormitorios, banos, superficie
  });
  const cargarRef = useRef(null);
  const estiloRef = useRef("calles");
  const eventosRef = useRef({
    onResultados, onFallo, onSeleccion, onAgrupacion, panelIntegrado
  });
  const seleccionRef = useRef(seleccionActiva);
  const enfocarRef = useRef(null);
  const ajustarRef = useRef(null);
  const invalidarRef = useRef(null);
  const inicialesRef = useRef(propiedadesIniciales);

  useEffect(() => {
    inicialesRef.current = propiedadesIniciales;
  }, [propiedadesIniciales]);

  useEffect(() => {
    eventosRef.current = {
      onResultados, onFallo, onSeleccion, onAgrupacion, panelIntegrado
    };
  }, [onResultados, onFallo, onSeleccion, onAgrupacion, panelIntegrado]);

  useEffect(() => {
    seleccionRef.current = seleccionActiva;
    resaltarPropiedad(mapaRef.current, seleccionActiva);
  }, [seleccionActiva]);

  const [estilo, setEstilo] = useState("calles");
  const [capasAbiertas, setCapasAbiertas] = useState(false);
  const [listo, setListo] = useState(false);
  const [intento, setIntento] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [total, setTotal] = useState(0);
  const [mostrando, setMostrando] = useState(0);

  useEffect(() => {
    if (!CLAVE || !contenedor.current) return;

    setError("");
    setCargando(true);
    setListo(false);

    let mapa;
    let activo = true;
    let controlador;
    let temporizador;
    let popup;
    let solicitud = 0;
    let iniciado = false;
    let ultimaConsulta = "";

    try {
      configurarCartografia();
      mapa = new maplibregl.Map({
        container: contenedor.current,
        style: estiloMapa(estiloRef.current),
        center: CENTRO,
        zoom: 12,
        minZoom: 5,
        maxZoom: 19,
        maxPitch: 65,
        renderWorldCopies: false
      });
    } catch (e) {
      const detalle = String(
        e?.message || "Error desconocido"
      ).replace(/https?:\/\/\S+/g, "[URL]")
       .slice(0, 300);

      console.error("MapLibre:", detalle);
      contenedor.current?.replaceChildren();
      setError("El mapa no está disponible en este dispositivo. Te mostramos la lista de propiedades.");
      setCargando(false);
      eventosRef.current.onFallo?.();
      return;
    }

    mapaRef.current = mapa;

    function ajustarVista(items) {
      const puntos = Array.from(new Map(
        items.filter(p =>
          coordenadasValidas(p.lat, p.lng)
        ).map(p => [
          `${p.lng},${p.lat}`, p
        ])
      ).values());

      if (!puntos.length) {
        mapa.jumpTo({
          center: [-64.5, -16.5],
          zoom: 5,
          pitch: 0,
          bearing: 0
        });
        return;
      }

      if (puntos.length === 1) {
        mapa.jumpTo({
          center: [puntos[0].lng, puntos[0].lat],
          zoom: 13,
          pitch: 0,
          bearing: 0
        });
        return;
      }

      const limites = new maplibregl.LngLatBounds();

      for (const p of puntos) {
        limites.extend([p.lng, p.lat]);
      }

      mapa.fitBounds(limites, {
        padding: 65,
        maxZoom: 14,
        pitch: 0,
        bearing: 0,
        duration: 0
      });
    }

    ajustarRef.current = ajustarVista;

    ajustarVista(inicialesRef.current);

    mapa.addControl(
      new maplibregl.NavigationControl(),
      "top-right"
    );

    mapa.addControl(
      new maplibregl.GeolocateControl({
        positionOptions: { enableHighAccuracy: true },
        trackUserLocation: false
      }),
      "top-right"
    );

    mapa.addControl(
      new maplibregl.ScaleControl({ unit: "metric" }),
      "bottom-left"
    );

    async function cargar(forzar = false) {
      if (!activo || !iniciado) return;
      const b = mapa.getBounds();
      const f = filtros.current;

      const params = new URLSearchParams({
        norte: Math.min(90, b.getNorth()).toFixed(5),
        sur: Math.max(-90, b.getSouth()).toFixed(5),
        este: Math.min(180, b.getEast()).toFixed(5),
        oeste: Math.max(-180, b.getWest()).toFixed(5)
      });

      if (f.operacion) params.set("operacion", f.operacion);
      if (f.tipo) params.set("tipo", f.tipo);
      if (f.busqueda) params.set("q", f.busqueda);
      if (f.departamento) params.set("departamento", f.departamento);

      for (const [k, v] of Object.entries({
        moneda: f.moneda,
        min: f.minimo,
        max: f.maximo,
        dormitorios: f.dormitorios,
        banos: f.banos,
        superficie: f.superficie
      })) {
        if (v !== "" && v != null) {
          params.set(k, String(v));
        }
      }

      const consulta = params.toString();

      if (!forzar && consulta === ultimaConsulta) return;

      ultimaConsulta = consulta;
      controlador?.abort();
      controlador = new AbortController();

      const turno = ++solicitud;
      const signal = controlador.signal;

      setCargando(true);
      setError("");

      try {
        const acumulados = new Map();
        let offset = 0;
        let totalZona = 0;
        let parcial = false;

        // Carga progresiva limitada a 1000 inmuebles.
        for (let pagina = 0; pagina < 5; pagina++) {
          params.set("offset", String(offset));

          const respuesta = await fetch(
            "/api/publico/mapa?" + params,
            { signal }
          );

          if (!respuesta.ok) throw new Error("API");

          const datos = await respuesta.json();

          if (!activo || turno !== solicitud) return;

          totalZona = Number(datos.total || 0);

          for (const item of datos.items || []) {
            acumulados.set(String(item.id), item);
          }

          itemsRef.current = [...acumulados.values()];

          actualizarCapas(mapa, itemsRef.current);
          resaltarPropiedad(mapa, seleccionRef.current);
          setTotal(totalZona);
          setMostrando(itemsRef.current.length);

          parcial = datos.siguiente != null;

          const siguiente = Number(datos.siguiente);

          if (
            datos.siguiente == null ||
            !Number.isFinite(siguiente) ||
            siguiente <= offset
          ) break;

          offset = siguiente;
        }

        if (activo && turno === solicitud) {
          eventosRef.current.onResultados?.({
            items: itemsRef.current,
            total: totalZona,
            parcial
          });
        }

      } catch (e) {
        if (activo && turno === solicitud &&
            e.name !== "AbortError") {
          ultimaConsulta = "";
          setError("No se pudieron actualizar las propiedades.");
        }
      } finally {
        if (activo && turno === solicitud) {
          controlador = null;
          setCargando(false);
        }
      }
    }

    cargarRef.current = cargar;

    invalidarRef.current = () => {
      clearTimeout(temporizador);
      controlador?.abort();
      solicitud++;
      ultimaConsulta = "";
      popup?.remove();
      itemsRef.current = [];
      actualizarCapas(mapa, []);
      setTotal(0);
      setMostrando(0);
      setCargando(true);
    };

    mapa.on("style.load", () => {
      if (!activo) return;
      actualizarCapas(mapa, itemsRef.current);
      resaltarPropiedad(mapa, seleccionRef.current);
      setListo(true);
    });

    mapa.on("load", () => {
      if (!activo) return;
      actualizarCapas(mapa, itemsRef.current);
      cargar();
    });

    mapa.on("idle", () => {
      if (activo && !mapa.getSource(FUENTE)) {
        actualizarCapas(mapa, itemsRef.current);
        resaltarPropiedad(mapa, seleccionRef.current);
      }
    });

    mapa.on("error", evento => {
      if (!activo) return;

      const detalle = String(
        evento?.error?.message ||
        "Error cartografico desconocido"
      ).replace(/https?:\/\/\S+/g, "[URL]")
       .replace(/([?&]key=)[^&\s]+/gi, "$1[OCULTO]")
       .slice(0, 300);

      console.error("MapLibre recurso:", detalle);

      setError("Cartografia: " + detalle);
    });

    mapa.on("movestart", () => {
      clearTimeout(temporizador);

      if (controlador && !controlador.signal.aborted) {
        controlador.abort();
        solicitud++;
        ultimaConsulta = "";
      }
    });

    mapa.on("moveend", () => {
      clearTimeout(temporizador);
      temporizador = setTimeout(() => cargar(), 350);
    });

    mapa.on("click", async e => {
      const capas = [
        "inmuebles-grupos",
        "inmuebles-seleccion",
        "inmuebles-precios"
      ].filter(id => mapa.getLayer(id));

      if (!capas.length) return;

      const encontrados = mapa.queryRenderedFeatures(
        [
          [e.point.x - 12, e.point.y - 12],
          [e.point.x + 12, e.point.y + 12]
        ],
        { layers: capas }
      );

      const feature = encontrados[0];
      if (!feature) return;

      let p;

      if (feature.properties.cluster) {
        try {
          const fuente = mapa.getSource(FUENTE);
          const cantidad = Number(
            feature.properties.point_count
          );

          const turno = solicitud;
          const hojas = await fuente.getClusterLeaves(
            feature.properties.cluster_id,
            cantidad,
            0
          );

          if (!activo || turno !== solicitud ||
              fuente !== mapa.getSource(FUENTE)) return;

          const ids = new Set(
            hojas.map(h => String(h.properties.id))
          );

          const agrupadas = itemsRef.current.filter(
            item => ids.has(String(item.id))
          );

          const primera = agrupadas[0];

          const mismaUbicacion =
            primera &&
            agrupadas.length === cantidad &&
            agrupadas.every(item =>
              item.lat === primera.lat &&
              item.lng === primera.lng
            );

          if (mismaUbicacion) {
            p = primera;
          } else {
            const zoom = await fuente
              .getClusterExpansionZoom(
                feature.properties.cluster_id
              );

            if (activo && turno === solicitud &&
                fuente === mapa.getSource(FUENTE)) {
              mapa.easeTo({
                center: feature.geometry.coordinates,
                zoom: Math.min(mapa.getMaxZoom(), zoom)
              });
            }

            return;
          }
        } catch (error) {
          if (activo) {
            console.warn(
              "No se pudo seleccionar la agrupacion",
              error?.name
            );
          }
          return;
        }
      } else {
        p = itemsRef.current.find(
          item => String(item.id) ===
            String(feature.properties.id)
        );
      }

      if (!p) return;

      const coincidentes = itemsRef.current.filter(
        item => item.lat === p.lat && item.lng === p.lng
      );

      if (eventosRef.current.panelIntegrado) {
        popup?.remove();

        if (coincidentes.length > 1) {
          eventosRef.current.onAgrupacion?.(
            coincidentes.map(item => String(item.id))
          );
        } else {
          eventosRef.current.onSeleccion?.(String(p.id));
        }

        return;
      }

      let contenido = crearFicha(p);

      if (coincidentes.length > 1) {
        contenido = document.createElement("div");
        contenido.className =
          "bm-grupo-mapa space-y-2";

        const titulo = document.createElement("p");
        titulo.className = "font-bold text-slate-900";
        titulo.textContent =
          coincidentes.length + " propiedades en esta zona";

        contenido.append(titulo);

        for (const item of coincidentes) {
          const boton = document.createElement("button");
          boton.type = "button";
          boton.className =
            "block w-full rounded-lg border p-3 text-left text-sm hover:bg-slate-50";

          boton.textContent =
            item.titulo + " · " + textoPrecio(item);

          boton.addEventListener("click", () => {
            eventosRef.current.onSeleccion?.(
              String(item.id)
            );

            enfocarRef.current?.(String(item.id));
          });

          contenido.append(boton);
        }
      } else {
        eventosRef.current.onSeleccion?.(String(p.id));
      }

      popup?.remove();
      popup = new maplibregl.Popup({
        offset: 18,
        closeOnClick: false,
        maxWidth: "260px",
        className: "bm-popup"
      })
        .setLngLat([p.lng, p.lat])
        .setDOMContent(contenido)
        .addTo(mapa);
    });

    enfocarRef.current = (id, objetivo = null) => {
      const p = itemsRef.current.find(
        item => String(item.id) === String(id)
      ) || objetivo;

      if (!p || !coordenadasValidas(p.lat, p.lng)) return;

      popup?.remove();

      mapa.easeTo({
        center: [p.lng, p.lat],
        zoom: Math.max(mapa.getZoom(), 14),
        duration: 500
      });

      if (eventosRef.current.panelIntegrado) return;

      popup = new maplibregl.Popup({
        offset: 18,
        closeOnClick: false,
        maxWidth: "260px",
        className: "bm-popup"
      })
        .setLngLat([p.lng, p.lat])
        .setDOMContent(crearFicha(p))
        .addTo(mapa);
    };

    const observador = new ResizeObserver(() => {
      if (activo) mapa.resize();
    });

    observador.observe(contenedor.current);

    iniciado = true;
    cargar();

    return () => {
      activo = false;
      clearTimeout(temporizador);
      controlador?.abort();
      observador.disconnect();
      popup?.remove();
      mapa.remove();
      mapaRef.current = null;
      cargarRef.current = null;
      enfocarRef.current = null;
      ajustarRef.current = null;
      invalidarRef.current = null;
    };
  }, [intento]);

  useEffect(() => {
    filtros.current = {
      operacion, tipo, busqueda, departamento,
      moneda, minimo, maximo,
      dormitorios, banos, superficie
    };
    invalidarRef.current?.();

    const tarea = setTimeout(() => {
      cargarRef.current?.();
    }, 0);

    return () => clearTimeout(tarea);
  }, [
    operacion, tipo, busqueda, departamento,
    moneda, minimo, maximo,
    dormitorios, banos, superficie
  ]);

  useEffect(() => {
    ajustarRef.current?.(propiedadesIniciales);
  }, [propiedadesIniciales]);

  useEffect(() => {
    if (objetivoMapa) {
      enfocarRef.current?.(
        objetivoMapa.id,
        objetivoMapa
      );
    } else if (seleccionada) {
      enfocarRef.current?.(seleccionada);
    }
  }, [seleccionada, objetivoMapa]);

  function cambiarEstilo(nuevo) {
    const mapa = mapaRef.current;
    setCapasAbiertas(false);

    if (!mapa || nuevo === estiloRef.current) return;
    estiloRef.current = nuevo;
    setEstilo(nuevo);
    setListo(false);
    setError("");
    mapa.setStyle(estiloMapa(nuevo), { diff: false });
  }

  if (!CLAVE) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-100 p-6">
        Cartografia no configurada.
      </div>
    );
  }

  return (
    <div className="bm-mapa relative h-full w-full overflow-hidden bg-slate-100">
      <div ref={contenedor} className="absolute inset-0" />

      <div className="absolute left-3 top-3 z-10 flex max-w-[75%] flex-col items-start gap-2">
        <button
          type="button"
          aria-expanded={capasAbiertas}
          onClick={() => setCapasAbiertas(v => !v)}
          className="rounded-xl bg-white px-4 py-2.5 text-xs font-bold shadow-lift"
        >
          Vista: {{ calles: "Mapa", satelite: "Satélite", hibrido: "Híbrido" }[estilo] || "Mapa"}
        </button>

        {capasAbiertas && (
        <div className="flex flex-wrap rounded-xl bg-white p-1 shadow-lift">
          {[
            ["calles", "Mapa"],
            ["satelite", "Satélite"],
            ["hibrido", "Híbrido"]
          ].map(([id, nombre]) => (
            <button
              key={id}
              type="button"
              aria-pressed={estilo === id}
              onClick={() => cambiarEstilo(id)}
              className={"rounded-lg px-3 py-2 text-xs font-semibold " +
                (estilo === id
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100")}
            >
              {nombre}
            </button>
          ))}
          <button
            type="button"
            disabled={!listo}
            className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-700"
            onClick={() => {
              const mapa = mapaRef.current;
              if (mapa) mapa.easeTo({
                pitch: mapa.getPitch() > 10 ? 0 : 55,
                duration: 600
              });
              setCapasAbiertas(false);
            }}
          >
            Perspectiva
          </button>
        </div>
        )}

        {!error && (
        <div aria-live="polite" className="rounded-lg bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-soft">
          {cargando || !listo
            ? "Cargando mapa..."
            : `${mostrando} de ${total} ${total === 1 ? "inmueble" : "inmuebles"}`}
        </div>
        )}

        {error && (
          <div role="alert" className="rounded-lg bg-white p-3 text-xs text-slate-700 shadow-soft">
            {error}
            <button
              type="button"
              className="ml-2 font-bold underline"
              onClick={() => {
                setError("");

                if (!mapaRef.current || !listo) {
                  setIntento(v => v + 1);
                  return;
                }

                cargarRef.current?.(true);
              }}
            >
              Reintentar
            </button>
          </div>
        )}
      </div>

      {listo && (
      <div className="absolute right-3 top-48 z-10">
        <button
          type="button"
          disabled={!listo}
          className="rounded-xl bg-white px-3 py-3 text-xs font-bold shadow-lift disabled:opacity-50"
          onClick={() =>
            ajustarRef.current?.(inicialesRef.current)
          }
        >
          Ver resultados
        </button>
      </div>
      )}
    </div>
  );
}
