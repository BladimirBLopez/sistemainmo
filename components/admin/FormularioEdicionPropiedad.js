"use client";

import { toast } from "sonner";
import AvisoCambios from "@/components/AvisoCambios";
import { useRef, useState } from "react";
import AsistenteGemini from "@/components/admin/AsistenteGemini";
import { useRouter } from "next/navigation";
import Link from "next/link";
import SelectorUbicacion from "@/components/admin/SelectorUbicacion";
import { OPERACIONES, CAMPOS_POR_TIPO, TIPOS } from "@/lib/tipos-propiedad";
import { FiArrowLeft, FiArrowRight, FiSave, FiCheck } from "react-icons/fi";

const PASOS = [
  { id: "inmueble", nombre: "Inmueble" },
  { id: "operaciones", nombre: "Operaciones" },
  { id: "ubicacion", nombre: "Ubicación" },
  { id: "detalles", nombre: "Detalles" },
  { id: "publicar", nombre: "Publicar" }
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
  titulo: 0, tipo: 0, descripcion: 0, proyecto_id: 0,
  tipo_operacion: 1, precio: 1, moneda: 1,
  departamento: 2, ciudad: 2, zona: 2, direccion_privada: 2,
  geo_place_id: 2, latitud: 2, longitud: 2,
  dormitorios: 3, banos: 3, parqueos: 3,
  superficie_terreno_m2: 3, superficie_construida_m2: 3,
  estado_publicacion: 4, estado_comercial: 4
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
  const [paso, setPaso] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [tipo, setTipo] = useState(propiedad.tipo);
  const [titulo, setTitulo] = useState(propiedad.titulo || "");
  const [ini] = useState(() => inicial(propiedad));
  const [ops, setOps] = useState(ini.ops);
  const [principal, setPrincipal] = useState(ini.principal);
  const [detalle, setDetalle] = useState(propiedad.detalle ?? {});

  const defs = CAMPOS_POR_TIPO[tipo] || [];
  const defsDetalle = defs.filter(d => !d.columna);
  const defsCols = defs.length ? defs.filter(d => d.columna) : genericas;
  const base = modo === "agente" ? "/agente/propiedades" : "/admin/propiedades";
  const activas = OPERACIONES.filter(o => ops[o.value].on);
  const ultimo = paso === PASOS.length - 1;
  const pr = ops[principal];

  const set = (v, cambios) =>
    setOps(p => ({ ...p, [v]: { ...p[v], ...cambios } }));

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
      set(v, {
        on: true,
        moneda: !e.precio && pr?.on ? pr.moneda : e.moneda
      });
    }
  }

  const leerTitulo = () =>
    String(formRef.current?.elements?.titulo?.value ?? "").trim();

  function validarPaso(n) {
    if (n === 0 && !leerTitulo()) return "Escribe el nombre del inmueble.";
    if (n === 1) {
      for (const o of activas) {
        const x = Number(String(ops[o.value].precio).replace(",", "."));
        if (!Number.isFinite(x) || x <= 0)
          return `Introduce un precio válido para ${o.label}.`;
      }
    }
    return "";
  }

  function irA(n) {
    setTitulo(leerTitulo());
    setError("");
    setPaso(n);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function siguiente() {
    const msg = validarPaso(paso);
    if (msg) { setError(msg); return; }
    irA(Math.min(paso + 1, PASOS.length - 1));
  }

  async function guardar(ev) {
    ev.preventDefault();
    if (guardando) return;

    if (!ultimo) { siguiente(); return; }

    for (let n = 0; n < PASOS.length; n++) {
      const msg = validarPaso(n);
      if (msg) { irA(n); setError(msg); return; }
    }

    const datos = Object.fromEntries(new FormData(formRef.current).entries());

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
      const r = await fetch(
        `/api/${modo === "agente" ? "agente" : "admin"}/propiedades/${propiedad.id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...datos,
            operaciones,
            detalle: construir(defsDetalle, detalle)
          })
        }
      );
      const res = await r.json().catch(() => ({}));

      if (!r.ok) {
        const msg = res.error || "";
        const m = msg.match(/^Dato invalido:\s*(.+)$/);
        if (m && pasoPorCampo[m[1]] !== undefined) irA(pasoPorCampo[m[1]]);
        else if (msg.includes("operaciones")) irA(1);
        else if (msg.includes("detalle")) irA(3);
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

  return (
    <form ref={formRef} onSubmit={guardar} noValidate
      className="overflow-visible rounded-2xl border border-slate-200 bg-white shadow-sm">

      {/* Reflejo de la principal (lo lee AsistenteGemini) */}
      <input type="hidden" name="tipo_operacion" value={principal} readOnly />
      <input type="hidden" name="precio" value={pr?.precio ?? ""} readOnly />
      <input type="hidden" name="moneda" value={pr?.moneda ?? "BOB"} readOnly />

      {/* PROGRESO */}
      <header className="border-b border-slate-100 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Editar inmueble #{propiedad.id}
            </p>
            <h2 className="text-lg font-bold text-slate-900">
              {PASOS[paso].nombre}
            </h2>
          </div>
          <span className="text-xs font-semibold text-slate-500">
            Paso {paso + 1} de {PASOS.length}
          </span>
        </div>

        <ol className="mt-4 flex items-center gap-1.5">
          {PASOS.map((p, i) => (
            <li key={p.id} className="flex-1">
              <button type="button" onClick={() => i <= paso && irA(i)}
                aria-label={p.nombre}
                className={`h-1.5 w-full rounded-full transition ${
                  i <= paso ? "bg-brand-600" : "bg-slate-200"} ${
                  i < paso ? "cursor-pointer" : "cursor-default"}`} />
            </li>
          ))}
        </ol>
      </header>

      <div className="p-4 sm:p-6">

        {/* 1. INMUEBLE */}
        <section hidden={paso !== 0} className="space-y-5">
          <div>
            <label htmlFor="titulo" className={c.label}>Nombre del inmueble *</label>
            <input id="titulo" name="titulo" maxLength={150}
              defaultValue={propiedad.titulo} className={c.input}
              placeholder="Ej. Casa moderna en Equipetrol" />
          </div>

          <div>
            <label htmlFor="tipo" className={c.label}>Tipo de inmueble *</label>
            <select id="tipo" name="tipo" value={tipo}
              onChange={e => setTipo(e.target.value)} className={c.input}>
              {TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          <div>
            <label htmlFor="descripcion" className={c.label}>Descripción</label>
            <textarea id="descripcion" name="descripcion" rows={5} maxLength={4000}
              defaultValue={propiedad.descripcion ?? ""} className={c.input}
              placeholder="Ventajas, acabados, entorno..." />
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

        {/* 2. OPERACIONES */}
        <section hidden={paso !== 1} className="space-y-3">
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
                  <span className="text-sm font-bold text-slate-800">{o.label}</span>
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
              <label htmlFor="principal" className={c.label}>
                Operación principal
              </label>
              <select id="principal" value={principal}
                onChange={e => setPrincipal(e.target.value)} className={c.input}>
                {activas.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-slate-500">
                Es la que se muestra primero en el listado.
              </p>
            </div>
          )}
        </section>

        {/* 3. UBICACION */}
        <section hidden={paso !== 2} className="space-y-5">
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

        {/* 4. DETALLES */}
        <section hidden={paso !== 3} className="space-y-5">
          <p className="text-xs text-slate-500">
            Campos para: <b>{tipo}</b>. Deja vacío lo que no aplique.
          </p>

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

        {/* 5. PUBLICAR */}
        <section hidden={paso !== 4} className="space-y-5">
          <div>
            <label htmlFor="estado_publicacion" className={c.label}>Publicación</label>
            <select id="estado_publicacion" name="estado_publicacion"
              defaultValue={propiedad.estado_publicacion} className={c.input}>
              <option value="borrador">Borrador</option>
              <option value="pendiente">Pendiente</option>
              <option value="publicada">Publicada</option>
              <option value="oculta">Oculta</option>
            </select>
          </div>

          <div>
            <label htmlFor="estado_comercial" className={c.label}>Estado comercial</label>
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

          <div className="rounded-xl bg-slate-50 p-4 text-sm">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">
              Resumen
            </p>
            <p className="font-bold text-slate-900">{titulo || "Sin nombre"}</p>
            <p className="text-slate-600">{tipo}</p>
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
          </div>
        </section>
      </div>

      {/* NAVEGACION */}
      <footer className="sticky bottom-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
        {error && (
          <p role="alert" className="mb-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
        )}
        <div className="flex gap-3">
          {paso === 0 ? (
            <Link href={`${base}?ficha=${propiedad.id}`}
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
              <FiSave size={17} />{guardando ? "Guardando..." : "Guardar cambios"}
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
  );
}
