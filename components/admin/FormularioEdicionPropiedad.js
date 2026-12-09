"use client";

import { toast } from "sonner";
import AvisoCambios from "@/components/AvisoCambios";
import { useRef, useState } from "react";
import AsistenteGemini from "@/components/admin/AsistenteGemini";
import { useRouter } from "next/navigation";
import Link from "next/link";
import SelectorUbicacion from "@/components/admin/SelectorUbicacion";
import { OPERACIONES, CAMPOS_POR_TIPO, TIPOS } from "@/lib/tipos-propiedad";
import {
  FiHome, FiMapPin, FiGrid, FiSettings,
  FiSave, FiArrowLeft, FiStar
} from "react-icons/fi";

const secciones = [
  { id: "datos", nombre: "Datos", icono: FiHome },
  { id: "ubicacion", nombre: "Ubicación", icono: FiMapPin },
  { id: "detalles", nombre: "Detalles", icono: FiGrid },
  { id: "estado", nombre: "Estado", icono: FiSettings }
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

const seccionPorCampo = {
  titulo: "datos", tipo: "datos", tipo_operacion: "datos", precio: "datos",
  moneda: "datos", descripcion: "datos", proyecto_id: "datos",
  departamento: "ubicacion", ciudad: "ubicacion", zona: "ubicacion",
  direccion_privada: "ubicacion", geo_place_id: "ubicacion",
  latitud: "ubicacion", longitud: "ubicacion",
  dormitorios: "detalles", banos: "detalles", parqueos: "detalles",
  superficie_terreno_m2: "detalles", superficie_construida_m2: "detalles",
  estado_publicacion: "estado", estado_comercial: "estado"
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

export default function FormularioEdicionPropiedad({ propiedad, modo = "admin", proyectos = [] }) {
  const router = useRouter();
  const formRef = useRef(null);
  const [seccion, setSeccion] = useState("datos");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [tipo, setTipo] = useState(propiedad.tipo);
  const [ini] = useState(() => inicial(propiedad));
  const [ops, setOps] = useState(ini.ops);
  const [principal, setPrincipal] = useState(ini.principal);
  const [abierta, setAbierta] = useState(null);
  const [detalle, setDetalle] = useState(propiedad.detalle ?? {});

  const defs = CAMPOS_POR_TIPO[tipo] || [];
  const defsDetalle = defs.filter(d => !d.columna);
  const defsCols = defs.length ? defs.filter(d => d.columna) : genericas;
  const base = modo === "agente" ? "/agente/propiedades" : "/admin/propiedades";

  const set = (v, cambios) =>
    setOps(p => ({ ...p, [v]: { ...p[v], ...cambios } }));

  function tocar(v) {
    const e = ops[v];
    if (!e.on) {
      setOps(p => ({
        ...p,
        [v]: {
          ...e,
          on: true,
          moneda: !e.precio && ops[principal]?.on ? ops[principal].moneda : e.moneda
        }
      }));
      setAbierta(v);
    } else {
      setAbierta(abierta === v ? null : v);
    }
  }

  function quitar(v) {
    const otras = OPERACIONES
      .filter(o => o.value !== v && ops[o.value].on)
      .map(o => o.value);
    if (!otras.length) return;
    set(v, { on: false });
    if (principal === v) setPrincipal(otras[0]);
    setAbierta(null);
  }

  async function guardar(ev) {
    ev.preventDefault();
    if (guardando) return;
    setError("");

    const datos = Object.fromEntries(new FormData(ev.currentTarget).entries());

    for (const [k, et, dest] of [
      ["titulo", "el título", "datos"],
      ["tipo", "el tipo", "datos"],
      ["estado_publicacion", "el estado de publicación", "estado"],
      ["estado_comercial", "el estado comercial", "estado"]
    ]) {
      if (!String(datos[k] ?? "").trim()) {
        setSeccion(dest); setError(`Debes completar ${et}.`); return;
      }
    }

    const incl = OPERACIONES.filter(o => ops[o.value].on);
    for (const o of incl) {
      const n = Number(String(ops[o.value].precio).replace(",", "."));
      if (!Number.isFinite(n) || n <= 0) {
        setSeccion("datos");
        setError(`Introduce un precio válido para ${o.label}.`);
        return;
      }
    }

    const operaciones = incl.map(o => ({
      tipo_operacion: o.value,
      precio: String(ops[o.value].precio).trim().replace(",", "."),
      moneda: ops[o.value].moneda,
      es_principal: o.value === principal,
      activa: ops[o.value].activa,
      condiciones: construir(o.condiciones, ops[o.value].cond)
    }));

    setGuardando(true);
    try {
      const r = await fetch(`/api/${modo === "agente" ? "agente" : "admin"}/propiedades/${propiedad.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...datos, operaciones, detalle: construir(defsDetalle, detalle) })
      });
      const res = await r.json().catch(() => ({}));

      if (!r.ok) {
        const msg = res.error || "";
        const m = msg.match(/^Dato invalido:\s*(.+)$/);
        if (m && seccionPorCampo[m[1]]) setSeccion(seccionPorCampo[m[1]]);
        else if (msg.includes("operaciones")) setSeccion("datos");
        else if (msg.includes("detalle")) setSeccion("detalles");
        throw new Error(msg || "No se pudieron guardar los cambios.");
      }

      toast.success("Cambios guardados");
      formRef.current?.dispatchEvent(new Event("guardado"));
      router.replace(`${base}?ficha=${propiedad.id}`);
      router.refresh();
    } catch (f) {
      toast.error(f instanceof Error ? f.message : "No se pudieron guardar los cambios.");
    } finally {
      setGuardando(false);
    }
  }

  const pr = ops[principal];
  const etPrincipal = OPERACIONES.find(o => o.value === principal)?.label;

  return (
    <form ref={formRef} onSubmit={guardar} noValidate
      className="overflow-visible rounded-2xl border border-slate-200 bg-white shadow-sm">

      {/* Reflejo de la principal para AsistenteGemini */}
      <input type="hidden" name="tipo_operacion" value={principal} readOnly />
      <input type="hidden" name="precio" value={pr?.precio ?? ""} readOnly />
      <input type="hidden" name="moneda" value={pr?.moneda ?? "BOB"} readOnly />

      <header className="border-b border-slate-100 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">Editar inmueble</h2>
          <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
            #{propiedad.id}
          </span>
        </div>
        <nav role="tablist" className="mt-4 grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1">
          {secciones.map(({ id, nombre, icono: I }) => (
            <button key={id} type="button" role="tab" aria-selected={seccion === id}
              onClick={() => { setSeccion(id); setError(""); }}
              className={`flex flex-col items-center gap-1 rounded-lg py-2.5 text-[11px] font-semibold sm:flex-row sm:justify-center sm:gap-2 sm:text-sm ${
                seccion === id ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}>
              <I size={17} /><span>{nombre}</span>
            </button>
          ))}
        </nav>
      </header>

      <div className="p-4 sm:p-6">

        <section hidden={seccion !== "datos"} className="space-y-5">
          <div>
            <label htmlFor="titulo" className={c.label}>Nombre del inmueble *</label>
            <input id="titulo" name="titulo" required maxLength={150}
              defaultValue={propiedad.titulo} className={c.input} />
          </div>

          <div>
            <label htmlFor="tipo" className={c.label}>Tipo de inmueble *</label>
            <select id="tipo" name="tipo" value={tipo}
              onChange={e => setTipo(e.target.value)} className={c.input}>
              {TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          <div>
            <p className={c.label}>Operaciones *</p>
            <div className="space-y-2">
              {OPERACIONES.map(o => {
                const e = ops[o.value];
                const abierto = abierta === o.value && e.on;
                const esP = principal === o.value;
                const cuantas = OPERACIONES.filter(x => ops[x.value].on).length;
                return (
                  <div key={o.value}
                    className={`rounded-xl border transition ${
                      e.on ? "border-brand-400 bg-brand-50/30" : "border-slate-200"}`}>
                    <button type="button" onClick={() => tocar(o.value)}
                      aria-expanded={abierto}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left">
                      <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                        <span className={`h-2.5 w-2.5 rounded-full ${
                          e.on ? "bg-brand-600" : "bg-slate-300"}`} />
                        {o.label}
                        {e.on && esP && <FiStar size={13} className="text-amber-500" />}
                      </span>
                      <span className="text-xs text-slate-500">
                        {e.on
                          ? (e.precio ? `${e.precio} ${e.moneda}` : "Falta precio")
                          : "Tocar para agregar"}
                      </span>
                    </button>

                    {abierto && (
                      <div className="space-y-3 border-t border-slate-200 p-4">
                        <div className="grid grid-cols-[1fr_auto] gap-2">
                          <input type="number" inputMode="decimal" min="0.01" step="0.01"
                            placeholder="Precio" aria-label={`Precio ${o.label}`}
                            value={e.precio}
                            onChange={ev => set(o.value, { precio: ev.target.value })}
                            className={c.input} />
                          <select aria-label={`Moneda ${o.label}`} value={e.moneda}
                            onChange={ev => set(o.value, { moneda: ev.target.value })}
                            className={c.input}>
                            <option value="BOB">Bs</option>
                            <option value="USD">USD</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          {o.condiciones.map(d => (
                            <Campo key={d.key} id={`c-${o.value}-${d.key}`} def={d}
                              valor={e.cond[d.key] ?? aTexto(d, null)}
                              onChange={v => set(o.value, { cond: { ...e.cond, [d.key]: v } })} />
                          ))}
                        </div>

                        <div className="flex items-center justify-between pt-1 text-xs font-semibold">
                          {!esP ? (
                            <button type="button" onClick={() => setPrincipal(o.value)}
                              className="inline-flex items-center gap-1 text-amber-600">
                              <FiStar size={13} /> Hacer principal
                            </button>
                          ) : <span className="text-amber-600">Operación principal</span>}
                          {cuantas > 1 && (
                            <button type="button" onClick={() => quitar(o.value)}
                              className="text-red-600">
                              Quitar
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="descripcion" className={c.label}>Descripción</label>
            <textarea id="descripcion" name="descripcion" rows={5} maxLength={4000}
              defaultValue={propiedad.descripcion ?? ""} className={c.input} />
          </div>

          {modo === "admin" && (
            <div>
              <label htmlFor="proyecto_id" className={c.label}>Proyecto (opcional)</label>
              <select id="proyecto_id" name="proyecto_id"
                defaultValue={propiedad.proyecto_id || ""} className={c.input}>
                <option value="">Sin proyecto</option>
                {proyectos.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
            </div>
          )}

          <AsistenteGemini propiedadId={propiedad.id} modo={modo} formRef={formRef} />
        </section>

        <section hidden={seccion !== "ubicacion"} className="space-y-5">
          <SelectorUbicacion
            inicial={{
              departamento: propiedad.departamento, ciudad: propiedad.ciudad,
              zona: propiedad.zona, direccion_privada: propiedad.direccion_privada,
              geo_place_id: propiedad.geo_place_id,
              latitud: propiedad.latitud, longitud: propiedad.longitud
            }}
            modo={modo}
          />
        </section>

        <section hidden={seccion !== "detalles"} className="space-y-5">
          <h3 className="font-bold text-slate-900">Características: {tipo}</h3>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {defsCols.map(d => (
              <div key={tipo + d.key}>
                <label htmlFor={d.key} className={c.label}>
                  {d.label}{d.unidad ? ` (${d.unidad})` : ""}
                </label>
                <input id={d.key} name={d.key} type="number" min="0"
                  step={d.decimales > 0 ? "0.01" : "1"}
                  defaultValue={propiedad[d.key] ?? ""} className={c.input} />
              </div>
            ))}
          </div>

          {defsDetalle.length > 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {defsDetalle.map(d => (
                <Campo key={tipo + d.key} id={`det-${d.key}`} def={d}
                  valor={aTexto(d, detalle[d.key])}
                  onChange={v => setDetalle(p => ({ ...p, [d.key]: v }))} />
              ))}
            </div>
          )}
        </section>

        <section hidden={seccion !== "estado"} className="space-y-5">
          <div>
            <label htmlFor="estado_publicacion" className={c.label}>Publicación *</label>
            <select id="estado_publicacion" name="estado_publicacion"
              defaultValue={propiedad.estado_publicacion} className={c.input}>
              <option value="borrador">Borrador</option>
              <option value="pendiente">Pendiente</option>
              <option value="publicada">Publicada</option>
              <option value="oculta">Oculta</option>
            </select>
          </div>
          <div>
            <label htmlFor="estado_comercial" className={c.label}>Estado comercial *</label>
            <select id="estado_comercial" name="estado_comercial"
              defaultValue={propiedad.estado_comercial} className={c.input}>
              <option value="disponible">Disponible</option>
              <option value="reservada">Reservada</option>
              <option value="vendida">Vendida</option>
              <option value="alquilada">Alquilada</option>
              <option value="anticretada">Anticretada</option>
              <option value="retirada">Retirada</option>
            </select>
          </div>
        </section>
      </div>

      <footer className="sticky bottom-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
        {error && (
          <p role="alert" className="mb-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
        )}
        {pr?.precio && (
          <p className="mb-2 text-xs font-semibold text-slate-500">
            {etPrincipal} · {pr.precio} {pr.moneda}
          </p>
        )}
        <div className="flex gap-3">
          <Link href={`${base}?ficha=${propiedad.id}`}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700">
            <FiArrowLeft size={17} /><span>Volver</span>
          </Link>
          <button type="submit" disabled={guardando}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">
            <FiSave size={17} />{guardando ? "Guardando..." : "Guardar cambios"}
          </button>
        </div>
      </footer>
      <AvisoCambios />
    </form>
  );
}
