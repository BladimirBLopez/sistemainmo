"use client";

import { toast } from "sonner";
import Image from "next/image";
import AvisoCambios from "@/components/AvisoCambios";
import { useEffect, useRef, useState } from "react";
import AsistenteGemini from "@/components/admin/AsistenteGemini";
import CargaAsistidaIA from "@/components/admin/CargaAsistidaIA";
import { useRouter } from "next/navigation";
import Link from "next/link";
import SelectorUbicacion from "@/components/admin/SelectorUbicacion";
import { subirFotosPropiedad } from "@/lib/subir-fotos-cliente";
import {
  OPERACIONES, CAMPOS_POR_TIPO, TIPOS, RANGOS_COLUMNAS
} from "@/lib/tipos-propiedad";
import {
  FiArrowLeft, FiArrowRight, FiSave, FiCheck, FiHome, FiLayers, FiMap,
  FiShoppingBag, FiBriefcase, FiTruck, FiSun, FiMoreHorizontal,
  FiTag, FiKey, FiRepeat, FiEye
} from "react-icons/fi";

const BASE = [
  { id: "inmueble", nombre: "Inmueble" },
  { id: "operaciones", nombre: "Operaciones" },
  { id: "ubicacion", nombre: "Ubicación" },
  { id: "detalles", nombre: "Detalles" }
];
const PASOS_EDITAR = [...BASE, { id: "publicar", nombre: "Publicar" }];
const PASOS_CREAR = [
  ...BASE,
  { id: "fotos", nombre: "Fotos" },
  { id: "publicar", nombre: "Resumen" }
];

const genericas = [
  { key: "dormitorios", label: "Dormitorios", decimales: 0 },
  { key: "banos", label: "Baños", decimales: 0 },
  { key: "parqueos", label: "Parqueos", decimales: 0 },
  { key: "superficie_terreno_m2", label: "Terreno", decimales: 2, unidad: "m²" },
  { key: "superficie_construida_m2", label: "Construcción", decimales: 2, unidad: "m²" }
];

const c = {
  input: "w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100",
  label: "mb-1.5 block text-sm font-semibold text-slate-700"
};

const pasoPorCampo = {
  titulo: "inmueble", tipo: "inmueble", descripcion: "inmueble",
  proyecto_id: "inmueble",
  tipo_operacion: "operaciones", precio: "operaciones", moneda: "operaciones",
  departamento: "ubicacion", ciudad: "ubicacion", zona: "ubicacion",
  direccion_privada: "ubicacion", geo_place_id: "ubicacion",
  latitud: "ubicacion", longitud: "ubicacion",
  dormitorios: "detalles", banos: "detalles", parqueos: "detalles",
  superficie_terreno_m2: "detalles", superficie_construida_m2: "detalles",
  estado_publicacion: "publicar", estado_comercial: "publicar"
};

const aTexto = (d, v) =>
  d.tipo === "lista" && d.multiple
    ? (Array.isArray(v) ? v : [])
    : (v == null ? "" : String(v));

const aValor = (d, v) => {
  if (d.tipo === "lista" && d.multiple) return Array.isArray(v) ? v : [];
  if (v == null || v === "") return null;
  return d.tipo === "numero" ? String(v).trim().replace(",", ".") : v;
};

const construir = (defs, est) =>
  Object.fromEntries(defs.map(d => [d.key, aValor(d, est?.[d.key])]));

const normalizar = v =>
  String(v || "").trim().replace(/\s+/g, "").replace(",", ".");

function inicial(p) {
  const lista = Array.isArray(p.operaciones) && p.operaciones.length
    ? p.operaciones
    : [{ tipo_operacion: p.tipo_operacion || "venta", precio: p.precio,
         moneda: p.moneda || "BOB", es_principal: true, activa: true,
         condiciones: {} }];

  const ops = {};
  for (const op of OPERACIONES) {
    const e = lista.find(x => x.tipo_operacion === op.value);
    ops[op.value] = {
      on: Boolean(e),
      activa: e ? e.activa !== false : true,
      precio: e ? String(e.precio ?? "") : "",
      moneda: e?.moneda || "BOB",
      cond: Object.fromEntries(
        op.condiciones.map(d => [d.key, aTexto(d, e?.condiciones?.[d.key])])
      )
    };
  }
  const principal =
    lista.find(x => x.es_principal)?.tipo_operacion || lista[0].tipo_operacion;
  return { ops, principal };
}

const ICONOS = {
  "Casa": FiHome, "Departamento": FiLayers, "Terreno": FiMap,
  "Local comercial": FiShoppingBag, "Oficina": FiBriefcase,
  "Galpon": FiTruck, "Quinta": FiSun, "Otro": FiMoreHorizontal
};
const ICON_OP = { venta: FiTag, alquiler: FiKey, anticretico: FiRepeat };

const dinero = n => {
  const x = Number(String(n).replace(",", "."));
  return Number.isFinite(x) && x > 0 ? x.toLocaleString("es-BO") : "—";
};

function PreviewAnuncio({ titulo, tipo, ops, principal, activas, foto, ubicacion, vistas }) {
  const Ic = ICONOS[tipo] || FiHome;
  const pr = ops[principal];
  const otras = activas.filter(o => o.value !== principal);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-soft">
      <div className="relative flex h-40 items-center justify-center bg-gradient-to-br from-brand-50 to-brand-100 text-brand-300">
        {foto
          ? <Image src={foto} alt="" fill unoptimized className="object-cover" />
          : <Ic size={44} />}
        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-brand-700">
          {OPERACIONES.find(o => o.value === principal)?.label || "Operación"}
        </span>
      </div>

      <div className="space-y-2 p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          Vista previa del anuncio
        </p>
        <h4 className="line-clamp-2 font-display text-base font-bold text-slate-900">
          {titulo || "Título del inmueble"}
        </h4>
        <p className="text-xs text-slate-500">
          {[tipo || "Tipo", ubicacion].filter(Boolean).join(" · ")}
        </p>
        <p className="text-xl font-bold text-brand-700">
          {dinero(pr?.precio)}{" "}
          <span className="text-sm font-semibold text-slate-500">
            {pr?.moneda === "USD" ? "USD" : "Bs"}
          </span>
        </p>

        {otras.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {otras.map(o => (
              <span key={o.value}
                className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                {o.label} {dinero(ops[o.value].precio)} {ops[o.value].moneda === "USD" ? "USD" : "Bs"}
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center gap-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <FiEye size={14} />
          {vistas
            ? <span><b className="text-slate-800">{vistas.total}</b> personas lo vieron · {vistas.hoy} hoy</span>
            : <span>Las vistas aparecerán al publicar</span>}
        </div>
      </div>
    </div>
  );
}

function Campo({ def, valor, onChange, id }) {
  const et = def.label + (def.unidad ? ` (${def.unidad})` : "");
  let ctl = null;

  if (def.tipo === "numero") {
    ctl = <input id={id} type="number" inputMode="decimal" min={def.min ?? 0}
      max={def.max} step={def.decimales > 0 ? "0.01" : "1"} value={valor}
      onChange={e => onChange(e.target.value)} className={c.input} />;
  } else if (def.tipo === "texto") {
    ctl = <input id={id} type="text" maxLength={def.maxLength ?? 120}
      value={valor} onChange={e => onChange(e.target.value)} className={c.input} />;
  } else if (def.tipo === "si_no") {
    ctl = (
      <select id={id} value={valor} onChange={e => onChange(e.target.value)} className={c.input}>
        <option value="">Sin indicar</option>
        <option value="true">Sí</option>
        <option value="false">No</option>
      </select>
    );
  } else if (def.tipo === "lista" && def.multiple) {
    ctl = (
      <div className="flex flex-wrap gap-2">
        {def.opciones.map(o => {
          const m = valor.includes(o);
          return (
            <button key={o} type="button"
              onClick={() => onChange(m ? valor.filter(x => x !== o) : [...valor, o])}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                m ? "border-brand-500 bg-brand-50 text-brand-700"
                  : "border-slate-300 text-slate-600"}`}>
              {o}
            </button>
          );
        })}
      </div>
    );
  } else if (def.tipo === "lista") {
    ctl = (
      <select id={id} value={valor} onChange={e => onChange(e.target.value)} className={c.input}>
        <option value="">Sin indicar</option>
        {def.opciones.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  }
  if (!ctl) return null;
  return <div><label htmlFor={id} className={c.label}>{et}</label>{ctl}</div>;
}

function CampoColumna({ def, tipo, inicialValor, usarRango }) {
  const rango = usarRango ? RANGOS_COLUMNAS[tipo]?.[def.key] : null;
  const et = def.label + (def.unidad ? ` (${def.unidad})` : "");

  if (rango) {
    const [desde, hasta] = rango;
    return (
      <div>
        <label htmlFor={def.key} className={c.label}>{et}</label>
        <select id={def.key} name={def.key} defaultValue={inicialValor}
          className={c.input}>
          <option value="">No especificado</option>
          {Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i)
            .map(n => <option key={n} value={String(n)}>{n}</option>)}
        </select>
      </div>
    );
  }

  const dec = def.decimales > 0;
  return (
    <div>
      <label htmlFor={def.key} className={c.label}>{et}</label>
      <input id={def.key} name={def.key} type="text"
        inputMode={dec ? "decimal" : "numeric"} autoComplete="off"
        defaultValue={inicialValor} placeholder={dec ? "Ej. 85.5" : "0"}
        onBlur={e => { e.target.value = normalizar(e.target.value); }}
        className={c.input} />
    </div>
  );
}

export default function FormularioPropiedad({ propiedad = null, modo = "admin", proyectos = [] }) {
  const crear = !propiedad;
  const p = propiedad || {};
  const pasos = crear ? PASOS_CREAR : PASOS_EDITAR;

  const router = useRouter();
  const formRef = useRef(null);
  const fotosRef = useRef(null);
  const pendientesRef = useRef([]);

  const [paso, setPaso] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [propiedadId, setPropiedadId] = useState(null);
  const [tipo, setTipo] = useState(p.tipo || "");
  const [titulo, setTitulo] = useState(p.titulo || "");
  const [ini] = useState(() => inicial(p));
  const [ops, setOps] = useState(ini.ops);
  const [principal, setPrincipal] = useState(ini.principal);
  const [detalle, setDetalle] = useState(p.detalle ?? {});
  const [archivos, setArchivos] = useState([]);
  const [miniaturas, setMiniaturas] = useState([]);
  const [portadaIndex, setPortadaIndex] = useState(0);
  const pendIA = useRef(null);
  const [marcaIA, setMarcaIA] = useState(0);
  const [inicio, setInicio] =
    useState(crear && modo === "admin");
  const [listoIA, setListoIA] = useState(false);

  useEffect(() => {
    const nums = pendIA.current;
    const f = formRef.current;
    if (!nums || !f || !tipo) return;
    pendIA.current = null;
    for (const [k, v] of Object.entries(nums)) {
      const el = f.elements.namedItem(k);
      if (!el || el.value) continue;
      el.value = String(v);
      if (el.value !== String(v)) el.value = "";
    }
  }, [marcaIA, tipo]);

  useEffect(() => {
    const urls = archivos.map(a => URL.createObjectURL(a));
    setMiniaturas(urls);
    return () => urls.forEach(u => URL.revokeObjectURL(u));
  }, [archivos]);

  const defs = CAMPOS_POR_TIPO[tipo] || [];
  const defsDetalle = defs.filter(d => !d.columna);
  const defsCols = defs.length ? defs.filter(d => d.columna) : genericas;
  const base = modo === "agente" ? "/agente/propiedades" : "/admin/propiedades";
  const activas = OPERACIONES.filter(o => ops[o.value].on);
  const idPaso = pasos[paso].id;
  const ultimo = paso === pasos.length - 1;
  const pr = ops[principal];

  const set = (v, cambios) =>
    setOps(prev => ({ ...prev, [v]: { ...prev[v], ...cambios } }));

  function alternar(v) {
    const e = ops[v];
    if (e.on) {
      const otras = activas.filter(o => o.value !== v);
      if (!otras.length) {
        toast.info("Debe quedar al menos una operación.");
        return;
      }
      set(v, { on: false });
      if (principal === v) setPrincipal(otras[0].value);
    } else {
      set(v, { on: true, moneda: !e.precio && pr?.on ? pr.moneda : e.moneda });
    }
  }

  const leer = nombre =>
    String(formRef.current?.elements?.namedItem(nombre)?.value ?? "").trim();

  function validarPaso(id) {
    if (id === "inmueble") {
      if (!leer("titulo")) return "Escribe el nombre del inmueble.";
      if (!tipo) return "Selecciona el tipo de inmueble.";
    }
    if (id === "operaciones") {
      for (const o of activas) {
        const x = Number(String(ops[o.value].precio).replace(",", "."));
        if (!Number.isFinite(x) || x <= 0)
          return `Introduce un precio válido para ${o.label}.`;
      }
    }
    if (id === "ubicacion" && crear) {
      if (!leer("ciudad") || !leer("geo_place_id") ||
          !leer("latitud") || !leer("longitud"))
        return "Selecciona una localidad y ubica el inmueble en el mapa.";
    }
    if (id === "fotos") {
      const ok = new Set(["image/jpeg", "image/png", "image/webp"]);
      const mal = archivos.some(a =>
        !ok.has(a.type) || a.size < 1 || a.size > 3 * 1024 * 1024);
      if (archivos.length > 15 || mal)
        return "Hasta 15 fotos JPG, PNG o WebP, de máximo 3 MB cada una.";
    }
    return "";
  }

  function aplicarIA(d) {
    const f = formRef.current;
    if (!f) return;
    for (const k of ["titulo", "descripcion"]) {
      const el = f.elements.namedItem(k);
      if (el && d[k] && !el.value.trim())
        el.value = d[k];
    }
    setTitulo(leer("titulo"));
    if (d.tipo && !tipo) {
      setTipo(d.tipo);
      setDetalle({});
    }
    const op = d.tipo_operacion ||
      (d.precio != null ? principal : "");
    if (op && ops[op]) {
      setOps(prev => {
        const n = { ...prev };
        for (const k of Object.keys(n))
          if (k !== op && !String(n[k].precio).trim())
            n[k] = { ...n[k], on: false };
        const e = n[op];
        const tiene = String(e.precio).trim();
        n[op] = {
          ...e, on: true,
          precio: tiene || (d.precio != null
            ? String(d.precio) : ""),
          moneda: tiene ? e.moneda
            : (d.moneda || e.moneda)
        };
        return n;
      });
      setPrincipal(op);
    }
    pendIA.current = d.numeros || null;
    setMarcaIA(x => x + 1);
    f.dispatchEvent(new Event("input"));
  }

  function irA(n) {
    setTitulo(leer("titulo"));
    setError("");
    setPaso(n);
    if (typeof window !== "undefined")
      window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const irId = id => irA(pasos.findIndex(x => x.id === id));

  function siguiente() {
    const msg = validarPaso(idPaso);
    if (msg) { setError(msg); return; }
    irA(Math.min(paso + 1, pasos.length - 1));
  }

  function mapearError(msg) {
    const m = msg.match(/^Dato invalido:\s*(.+)$/);
    if (m && pasoPorCampo[m[1]]) return irId(pasoPorCampo[m[1]]);
    if (msg.includes("operaciones")) return irId("operaciones");
    if (msg.includes("detalle") ||
        /Dormitorios|Baños|Parqueos|Superficie/.test(msg))
      return irId("detalles");
    if (msg.includes("localidad")) return irId("ubicacion");
    if (msg.includes("Título")) return irId("inmueble");
  }

  async function guardar(ev) {
    ev.preventDefault();
    if (guardando) return;
    if (!ultimo) { siguiente(); return; }

    for (const x of pasos) {
      const msg = validarPaso(x.id);
      if (msg) { irId(x.id); setError(msg); return; }
    }

    const operaciones = activas.map(o => ({
      tipo_operacion: o.value,
      precio: String(ops[o.value].precio).trim().replace(",", "."),
      moneda: ops[o.value].moneda,
      es_principal: o.value === principal,
      activa: ops[o.value].activa,
      condiciones: construir(o.condiciones, ops[o.value].cond)
    }));

    setGuardando(true);
    try {
      if (!crear) {
        const datos = Object.fromEntries(new FormData(formRef.current).entries());
        const r = await fetch(
          `/api/${modo === "agente" ? "agente" : "admin"}/propiedades/${p.id}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...datos, operaciones, detalle: construir(defsDetalle, detalle)
            })
          }
        );
        const res = await r.json().catch(() => ({}));
        if (!r.ok) {
          mapearError(res.error || "");
          throw new Error(res.error || "No se pudieron guardar los cambios.");
        }
        toast.success("Cambios guardados");
        formRef.current?.dispatchEvent(new Event("guardado"));
        router.replace(`${base}?ficha=${p.id}`);
        router.refresh();
        return;
      }

      // ---- CREAR ----
      let id = propiedadId;

      if (!id) {
        const datos = Object.fromEntries(new FormData(formRef.current).entries());
        datos.tipo = tipo;
        datos.operaciones = operaciones;
        datos.detalle = construir(defsDetalle, detalle);

        const r = await fetch("/api/admin/propiedades", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(datos)
        });
        const res = await r.json().catch(() => ({}));
        if (!r.ok || !res.id) {
          mapearError(res.error || "");
          throw new Error(res.error || "No se pudo guardar la propiedad.");
        }

        id = String(res.id);
        setPropiedadId(id);

        const elegidas = Array.from(fotosRef.current?.files || []);
        const portada = elegidas[portadaIndex];
        pendientesRef.current = portada
          ? [portada, ...elegidas.filter((_, i) => i !== portadaIndex)]
          : [];
      }

      if (pendientesRef.current.length > 0) {
        const { pendientes } = await subirFotosPropiedad(id, pendientesRef.current);
        pendientesRef.current = pendientes;
        if (pendientes.length > 0) {
          setError(
            `Propiedad ${id} guardada. Faltan ${pendientes.length} fotografías. Pulsa Reintentar fotografías.`
          );
          return;
        }
      }

      toast.success("Propiedad creada");
      formRef.current?.dispatchEvent(new Event("guardado"));
      router.push(`/admin/propiedades/${id}`);
      router.refresh();
    } catch (f) {
      const msg = f instanceof Error ? f.message : "Error al guardar.";
      toast.error(msg);
      setError(msg);
    } finally {
      setGuardando(false);
    }
  }

  const textoGuardar = guardando
    ? "Procesando..."
    : crear
      ? (propiedadId ? "Reintentar fotografías" : "Guardar propiedad")
      : "Guardar cambios";

  const vistaPrevia = (
    <PreviewAnuncio
      titulo={titulo} tipo={tipo} ops={ops} principal={principal}
      activas={activas} foto={miniaturas[portadaIndex]}
      ubicacion={[p.zona, p.ciudad].filter(Boolean).join(", ")}
      vistas={p.vistas ?? null}
    />
  );

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-6">
    <form ref={formRef} onSubmit={guardar} noValidate
      className="overflow-visible rounded-2xl border border-slate-200/70 bg-white shadow-soft">

      {!crear && (
        <>
          <input type="hidden" name="tipo_operacion" value={principal} readOnly />
          <input type="hidden" name="precio" value={pr?.precio ?? ""} readOnly />
          <input type="hidden" name="moneda" value={pr?.moneda ?? "BOB"} readOnly />
        </>
      )}

      {inicio && (
        <div className="animate-entrada space-y-4 p-4 sm:p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Nueva propiedad
            </p>
            <h2 className="text-lg font-bold text-slate-900">
              ¿Cómo quieres empezar?
            </h2>
          </div>

          <CargaAsistidaIA
            alAplicar={d => { aplicarIA(d); setListoIA(true); }}
          />

          {listoIA ? (
            <button type="button"
              onClick={() => {
                setInicio(false);
                toast.info("Revisa los datos que completó la IA ✨");
              }}
              className="btn btn-primary min-h-[48px] w-full">
              Revisar y continuar <FiArrowRight size={17} />
            </button>
          ) : (
            <button type="button" onClick={() => setInicio(false)}
              className="btn btn-ghost min-h-[48px] w-full">
              ✍️ Prefiero llenarlo a mano
            </button>
          )}

          <Link href="/admin/propiedades"
            className="block py-2 text-center text-sm font-semibold text-slate-500">
            Cancelar
          </Link>
        </div>
      )}

      <header hidden={inicio} className="border-b border-slate-100 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              {crear ? "Nueva propiedad" : `Editar inmueble #${p.id}`}
            </p>
            <h2 className="text-lg font-bold text-slate-900">{pasos[paso].nombre}</h2>
          </div>
          <span className="text-xs font-semibold text-slate-500">
            Paso {paso + 1} de {pasos.length}
          </span>
        </div>

        <ol className="mt-5 flex items-center">
          {pasos.map((x, i) => {
            const hecho = i < paso;
            const actual = i === paso;
            return (
              <li key={x.id} className={`flex items-center ${i < pasos.length - 1 ? "flex-1" : ""}`}>
                <button type="button" onClick={() => i <= paso && irA(i)}
                  aria-label={x.nombre} aria-current={actual ? "step" : undefined}
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                    hecho ? "bg-brand-600 text-white"
                    : actual ? "bg-brand-50 text-brand-700 ring-2 ring-brand-600"
                    : "bg-slate-100 text-slate-400"}`}>
                  {hecho ? <FiCheck size={14} /> : i + 1}
                </button>
                {i < pasos.length - 1 && (
                  <span className={`mx-1.5 h-0.5 flex-1 rounded ${hecho ? "bg-brand-600" : "bg-slate-200"}`} />
                )}
              </li>
            );
          })}
        </ol>
      </header>

      <fieldset hidden={inicio} disabled={Boolean(propiedadId)} className="min-w-0 p-4 sm:p-6">

        {/* INMUEBLE */}
        <section hidden={idPaso !== "inmueble"} className="animate-entrada space-y-5">
          <div>
            <label htmlFor="titulo" className={c.label}>Nombre del inmueble *</label>
            <input id="titulo" name="titulo" maxLength={150}
              defaultValue={p.titulo ?? ""} onChange={e => setTitulo(e.target.value)} className={c.input}
              placeholder="Ej. Casa moderna en Equipetrol" />
          </div>

          <div>
            <p className={c.label}>Tipo de inmueble *</p>
            <input type="hidden" name="tipo" value={tipo} readOnly />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TIPOS.map(t => {
                const I = ICONOS[t] || FiMoreHorizontal;
                const on = tipo === t;
                return (
                  <button key={t} type="button" aria-pressed={on}
                    onClick={() => { setTipo(t); setDetalle({}); }}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-xs font-semibold transition ${
                      on ? "border-brand-600 bg-brand-50 text-brand-700 shadow-soft"
                         : "border-slate-200 text-slate-600 hover:border-brand-300"}`}>
                    <I size={20} />{t}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="descripcion" className={c.label}>Descripción</label>
            <textarea id="descripcion" name="descripcion" rows={5} maxLength={4000}
              defaultValue={p.descripcion ?? ""} className={c.input}
              placeholder="Ventajas, acabados, entorno..." />
          </div>

          {modo === "admin" && proyectos.length > 0 && (
            <div>
              <label htmlFor="proyecto_id" className={c.label}>Proyecto (opcional)</label>
              <select id="proyecto_id" name="proyecto_id"
                defaultValue={p.proyecto_id || ""} className={c.input}>
                <option value="">Sin proyecto</option>
                {proyectos.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}
              </select>
            </div>
          )}

          {!crear && (
            <AsistenteGemini propiedadId={p.id} modo={modo} formRef={formRef} />
          )}
        </section>

        {/* OPERACIONES */}
        <section hidden={idPaso !== "operaciones"} className="animate-entrada space-y-3">
          <p className="text-xs text-slate-500">
            Activa las operaciones que ofrece este inmueble.
          </p>

          {OPERACIONES.map(o => {
            const e = ops[o.value];
            return (
              <div key={o.value}
                className={`rounded-xl border ${
                  e.on ? "border-brand-300 bg-brand-50/20" : "border-slate-200"}`}>
                <div className="flex items-center justify-between gap-3 p-4">
                  <span className="flex items-center gap-2.5 text-sm font-bold text-slate-800">
                    <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                      e.on ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-500"}`}>
                      {(() => { const I = ICON_OP[o.value] || FiTag; return <I size={16} />; })()}
                    </span>
                    {o.label}
                  </span>
                  <button type="button" role="switch" aria-checked={e.on}
                    aria-label={`Ofrecer ${o.label}`}
                    onClick={() => alternar(o.value)}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                      e.on ? "bg-brand-600" : "bg-slate-300"}`}>
                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                      e.on ? "left-[22px]" : "left-0.5"}`} />
                  </button>
                </div>

                {e.on && (
                  <div className="space-y-4 border-t border-slate-200 p-4">
                    <div className="grid grid-cols-[1fr_auto] gap-2">
                      <div>
                        <label htmlFor={`p-${o.value}`} className={c.label}>Precio *</label>
                        <input id={`p-${o.value}`} type="number" inputMode="decimal"
                          min="0.01" step="0.01" placeholder="0.00"
                          value={e.precio}
                          onChange={ev => set(o.value, { precio: ev.target.value })}
                          className={c.input} />
                      </div>
                      <div>
                        <label htmlFor={`m-${o.value}`} className={c.label}>Moneda</label>
                        <select id={`m-${o.value}`} value={e.moneda}
                          onChange={ev => set(o.value, { moneda: ev.target.value })}
                          className={c.input}>
                          <option value="BOB">Bs</option>
                          <option value="USD">USD</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {o.condiciones.map(d => (
                        <Campo key={d.key} id={`c-${o.value}-${d.key}`} def={d}
                          valor={e.cond[d.key] ?? aTexto(d, null)}
                          onChange={v => set(o.value, { cond: { ...e.cond, [d.key]: v } })} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {activas.length > 1 && (
            <div className="pt-2">
              <label htmlFor="principal" className={c.label}>Operación principal</label>
              <select id="principal" value={principal}
                onChange={e => setPrincipal(e.target.value)} className={c.input}>
                {activas.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
              <p className="mt-1.5 text-xs text-slate-500">
                Es la que se muestra primero en el listado.
              </p>
            </div>
          )}
        </section>

        {/* UBICACION */}
        <section hidden={idPaso !== "ubicacion"} className="animate-entrada space-y-5">
          {crear ? (
            <SelectorUbicacion />
          ) : (
            <SelectorUbicacion
              inicial={{
                departamento: p.departamento, ciudad: p.ciudad,
                zona: p.zona, direccion_privada: p.direccion_privada,
                geo_place_id: p.geo_place_id,
                latitud: p.latitud, longitud: p.longitud
              }}
              modo={modo}
            />
          )}
        </section>

        {/* DETALLES */}
        <section hidden={idPaso !== "detalles"} className="animate-entrada space-y-5">
          {!tipo ? (
            <p className="text-sm text-slate-500">
              Selecciona primero el tipo de inmueble en el paso 1.
            </p>
          ) : (
            <>
              <p className="text-xs text-slate-500">
                Campos para: <b>{tipo}</b>. Deja vacío lo que no aplique.
              </p>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {defsCols.map(d => (
                  <CampoColumna key={tipo + d.key} def={d} tipo={tipo}
                    usarRango={crear}
                    inicialValor={p[d.key] ?? ""} />
                ))}
              </div>

              {defsDetalle.length > 0 && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {defsDetalle.map(d => (
                    <Campo key={tipo + d.key} id={`det-${d.key}`} def={d}
                      valor={aTexto(d, detalle[d.key])}
                      onChange={v => setDetalle(prev => ({ ...prev, [d.key]: v }))} />
                  ))}
                </div>
              )}
            </>
          )}
        </section>

        {/* FOTOS (solo crear) */}
        {crear && (
          <section hidden={idPaso !== "fotos"} className="animate-entrada space-y-4">
            <input ref={fotosRef} id="fotos" type="file" multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={e => {
                setArchivos(Array.from(e.target.files || []));
                setPortadaIndex(0);
              }}
              className="w-full rounded-xl border border-slate-300 p-3 text-sm" />
            <p className="text-xs text-slate-500">
              Hasta 15 fotos JPG, PNG o WebP, máximo 3 MB cada una. Opcional.
            </p>

            {miniaturas.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {miniaturas.map((src, i) => (
                  <label key={src}
                    className={`cursor-pointer rounded-xl border p-2 ${
                      portadaIndex === i ? "border-brand-500" : "border-slate-200"}`}>
                    <Image src={src} alt={`Fotografía ${i + 1}`} width={200}
                      height={140} unoptimized
                      className="h-28 w-full rounded-lg object-cover" />
                    <span className="mt-2 flex items-center gap-2 text-xs font-semibold text-slate-600">
                      <input type="radio" name="portada"
                        checked={portadaIndex === i}
                        onChange={() => setPortadaIndex(i)} />
                      Portada
                    </span>
                  </label>
                ))}
              </div>
            )}
          </section>
        )}

        {/* PUBLICAR / RESUMEN */}
        <section hidden={idPaso !== "publicar"} className="animate-entrada space-y-5">
          {!crear && (
            <>
              <div>
                <label htmlFor="estado_publicacion" className={c.label}>Publicación</label>
                <select id="estado_publicacion" name="estado_publicacion"
                  defaultValue={p.estado_publicacion} className={c.input}>
                  <option value="borrador">Borrador</option>
                  <option value="pendiente">Pendiente</option>
                  <option value="publicada">Publicada</option>
                  <option value="oculta">Oculta</option>
                </select>
              </div>

              <div>
                <label htmlFor="estado_comercial" className={c.label}>Estado comercial</label>
                <select id="estado_comercial" name="estado_comercial"
                  defaultValue={p.estado_comercial} className={c.input}>
                  <option value="disponible">Disponible</option>
                  <option value="reservada">Reservada</option>
                  <option value="vendida">Vendida</option>
                  <option value="alquilada">Alquilada</option>
                  <option value="anticretada">Anticretada</option>
                  <option value="retirada">Retirada</option>
                </select>
              </div>
            </>
          )}

          <div className="lg:hidden">{vistaPrevia}</div>

          <div className="rounded-xl bg-slate-50 p-4 text-sm">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">
              Resumen
            </p>
            <p className="font-bold text-slate-900">{titulo || "Sin nombre"}</p>
            <p className="text-slate-600">{tipo || "Sin tipo"}</p>
            <ul className="mt-3 space-y-1">
              {activas.map(o => (
                <li key={o.value} className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-700">
                    <FiCheck size={14} className="text-brand-600" />
                    {o.label}{o.value === principal && activas.length > 1 ? " (principal)" : ""}
                  </span>
                  <span className="font-semibold text-slate-900">
                    {ops[o.value].precio} {ops[o.value].moneda}
                  </span>
                </li>
              ))}
            </ul>
            {crear && (
              <p className="mt-3 text-xs text-slate-500">
                {archivos.length} foto(s). Se registrará como publicada y disponible.
              </p>
            )}
          </div>
        </section>
      </fieldset>

      <footer hidden={inicio} className="sticky bottom-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
        {error && (
          <p role="alert" className="mb-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
        )}
        <div className="flex gap-3">
          {paso === 0 ? (
            <Link href={crear ? "/admin/propiedades" : `${base}?ficha=${p.id}`}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700">
              Cancelar
            </Link>
          ) : (
            <button type="button" onClick={() => irA(paso - 1)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700">
              <FiArrowLeft size={17} /> Atrás
            </button>
          )}

          {ultimo ? (
            <button type="submit" disabled={guardando}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">
              <FiSave size={17} />{textoGuardar}
            </button>
          ) : (
            <button type="button" onClick={siguiente}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white">
              Siguiente <FiArrowRight size={17} />
            </button>
          )}
        </div>
      </footer>
      <AvisoCambios />
    </form>

    <aside className="hidden lg:sticky lg:top-4 lg:block">
      {vistaPrevia}
    </aside>
    </div>
  );
}
