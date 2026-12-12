"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LuPlus as Plus, LuX as X, LuStickyNote as StickyNote, LuPhone as Phone, LuMessageCircle as MessageCircle, LuMail as Mail, LuUsers as Users, LuMapPin as MapPin, LuClipboardCheck as ClipboardCheck, LuRefreshCw as RefreshCw, LuMoreHorizontal as MoreHorizontal, LuCheck as Check, LuRotateCcw as RotateCcw, LuBan as Ban } from "react-icons/lu";
import AvisoCambios from "@/components/AvisoCambios";
import { AlertaSeguimiento } from "@/components/leads/UiLead";

const tipos = {
  nota: "Nota",
  llamada: "Llamada",
  whatsapp: "WhatsApp",
  correo: "Correo",
  reunion: "Reunión",
  visita: "Visita",
  tarea: "Tarea",
  cambio_estado: "Cambio de estado",
  otro: "Otro"
};

const estados = {
  pendiente: "Pendiente",
  completada: "Completada",
  cancelada: "Cancelada"
};

const ICONOS = {
  nota: [StickyNote, "bg-slate-100 text-slate-600"],
  llamada: [Phone, "bg-sky-100 text-sky-700"],
  whatsapp: [MessageCircle, "bg-emerald-100 text-emerald-700"],
  correo: [Mail, "bg-indigo-100 text-indigo-700"],
  reunion: [Users, "bg-amber-100 text-amber-700"],
  visita: [MapPin, "bg-violet-100 text-violet-700"],
  tarea: [ClipboardCheck, "bg-orange-100 text-orange-700"],
  cambio_estado: [RefreshCw, "bg-slate-100 text-slate-500"],
  otro: [MoreHorizontal, "bg-slate-100 text-slate-600"]
};

const TITULOS = {
  nota: "Nota del prospecto",
  llamada: "Llamada de seguimiento",
  whatsapp: "Conversación por WhatsApp",
  correo: "Correo al prospecto",
  reunion: "Reunión con el prospecto",
  visita: "Visita a la propiedad",
  tarea: "Tarea de seguimiento",
  otro: "Otra actividad"
};

const RAPIDOS = ["nota", "llamada", "whatsapp", "visita", "tarea"];

function fecha(valor) {
  if (!valor) return "No registrada";

  const d = new Date(valor);

  return Number.isNaN(d.getTime())
    ? "No registrada"
    : d.toLocaleString("es-BO", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "America/La_Paz"
      });
}

function Icono({ tipo, tam = 16 }) {
  const [Cmp, color] = ICONOS[tipo] || ICONOS.otro;
  return (
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${color}`}>
      <Cmp size={tam} />
    </span>
  );
}

export default function PanelActividadesLead({
  leadId,
  modo = "admin",
  actividades = []
}) {
  const router = useRouter();

  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [actualizandoId, setActualizandoId] = useState(null);
  const [expandido, setExpandido] = useState(null);
  const [tipoActividad, setTipoActividad] = useState("nota");
  const [estadoActividad, setEstadoActividad] = useState("completada");
  const [titulo, setTitulo] = useState(TITULOS.nota);
  const [descripcion, setDescripcion] = useState("");
  const [programado, setProgramado] = useState("");
  const [error, setError] = useState("");
  const [errorActualizacion, setErrorActualizacion] = useState("");

  const base = modo === "admin"
    ? `/api/admin/leads/${leadId}/actividades`
    : `/api/agente/leads/${leadId}/actividades`;

  useEffect(() => {
    if (!abierto) return;
    const alTeclear = e => { if (e.key === "Escape") setAbierto(false); };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [abierto]);

  function abrir(tipo) {
    const pendiente = tipo === "visita" || tipo === "tarea";
    setTipoActividad(tipo);
    setEstadoActividad(pendiente ? "pendiente" : "completada");
    setTitulo(TITULOS[tipo] || "");
    setDescripcion("");
    setProgramado("");
    setError("");
    setAbierto(true);
  }

  function elegirTipo(tipo) {
    setTipoActividad(tipo);
    setTitulo(TITULOS[tipo] || "");
    if (tipo === "visita") setEstadoActividad("pendiente");
  }

  async function guardar(e) {
    e.preventDefault();
    if (guardando) return;

    const formulario = e.currentTarget;
    const programa = estadoActividad === "pendiente";

    if ((programa || tipoActividad === "visita") && !programado) {
      setError("Elige la fecha y hora");
      return;
    }

    const datos = {
      tipo: tipoActividad,
      estado: estadoActividad,
      titulo,
      descripcion,
      programado_en: programa && programado
        ? new Date(programado).toISOString()
        : null
    };

    try {
      setGuardando(true);
      setError("");

      const respuesta = await fetch(base, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos)
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(resultado.error || "No se pudo registrar la actividad");
      }

      formulario.dispatchEvent(new Event("guardado"));
      toast.success("Actividad registrada");
      setAbierto(false);
      router.refresh();

    } catch (fallo) {
      toast.error(fallo.message || "Error al guardar");
      setError(fallo.message || "Error al guardar");
    } finally {
      setGuardando(false);
    }
  }

  async function cambiarEstado(actividadId, nuevoEstado) {
    if (actualizandoId !== null) return;

    try {
      setActualizandoId(String(actividadId));
      setErrorActualizacion("");

      const respuesta = await fetch(`${base}/${actividadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: nuevoEstado })
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(resultado.error || "No se pudo actualizar");
      }

      router.refresh();

    } catch (fallo) {
      setErrorActualizacion(
        fallo.message || "No se pudo cambiar el estado"
      );
    } finally {
      setActualizandoId(null);
    }
  }

  const pendientes = actividades
    .filter(a => a.estado === "pendiente")
    .sort((a, b) => {
      if (!a.programado_en) return 1;
      if (!b.programado_en) return -1;
      return new Date(a.programado_en) - new Date(b.programado_en);
    });
  const otras = actividades.filter(a => a.estado !== "pendiente");
  const lista = [...pendientes, ...otras];
  const proxima = pendientes[0] || null;

  return (
    <div className="space-y-4">

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-slate-900">Actividad comercial</h3>
          <button type="button" onClick={() => abrir("nota")}
            className="btn-primary btn-sm">
            <Plus size={16} /> Actividad
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {RAPIDOS.map(t => {
            const [Cmp, color] = ICONOS[t];
            return (
              <button key={t} type="button" onClick={() => abrir(t)}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">
                <span className={`flex h-5 w-5 items-center justify-center rounded-full ${color}`}>
                  <Cmp size={12} />
                </span>
                {tipos[t]}
              </button>
            );
          })}
        </div>
      </section>

      {proxima && (
        <section className="rounded-2xl border border-amber-200 border-l-4 border-l-amber-500 bg-amber-50 p-4 shadow-soft">
          <p className="text-xs font-bold uppercase text-amber-700">Próxima acción</p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Icono tipo={proxima.tipo} />
              <div className="min-w-0">
                <p className="truncate font-bold text-slate-900">{proxima.titulo}</p>
                <div className="mt-1">
                  <AlertaSeguimiento fecha={proxima.programado_en} />
                </div>
              </div>
            </div>
            <button type="button"
              disabled={actualizandoId !== null}
              onClick={() => cambiarEstado(proxima.id, "completada")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
              <Check size={14} />
              {actualizandoId === String(proxima.id) ? "Actualizando..." : "Completar"}
            </button>
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-slate-900">Historial comercial</h3>
          <span className="text-sm text-slate-500">{actividades.length} actividades</span>
        </div>

        {errorActualizacion && (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {errorActualizacion}
          </p>
        )}

        {lista.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            Todavía no hay actividades. Toca “+ Actividad” para registrar la primera.
          </p>
        ) : (
          <ol className="mt-4 space-y-3">
            {lista.map(a => {
              const id = String(a.id);
              const abiertaTarjeta = expandido === id;
              return (
                <li key={id} className="flex gap-3">
                  <Icono tipo={a.tipo} />
                  <div
                    onClick={() => setExpandido(abiertaTarjeta ? null : id)}
                    className={`min-w-0 flex-1 cursor-pointer rounded-xl border p-3 transition hover:shadow-soft ${
                      a.estado === "pendiente"
                        ? "border-amber-200 bg-amber-50"
                        : a.estado === "cancelada"
                          ? "border-slate-200 bg-slate-50 opacity-70"
                          : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900">{a.titulo}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {tipos[a.tipo] || a.tipo} · {fecha(a.creado_en)}
                        </p>
                      </div>
                      <span className={`badge ${
                        a.estado === "pendiente" ? "badge-warn"
                          : a.estado === "cancelada" ? "badge-neutral" : "badge-ok"
                      }`}>
                        {estados[a.estado] || a.estado}
                      </span>
                    </div>

                    {a.descripcion && (
                      <p className={`mt-2 whitespace-pre-wrap text-sm text-slate-600 ${abiertaTarjeta ? "" : "line-clamp-2"}`}>
                        {a.descripcion}
                      </p>
                    )}

                    {abiertaTarjeta && (
                      <div className="mt-3 space-y-1 text-xs text-slate-600">
                        {a.programado_en && <p>Programada: {fecha(a.programado_en)}</p>}
                        {a.completado_en && <p>Completada: {fecha(a.completado_en)}</p>}
                        <p>
                          Registrada por: {
                            a.creado_por_tipo === "admin"
                              ? "Administrador"
                              : a.creado_por_tipo === "agente"
                                ? a.agente_nombre || "Agente"
                                : "Sistema"
                          }
                        </p>
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap gap-2" onClick={e => e.stopPropagation()}>
                      {a.estado === "pendiente" && (
                        <>
                          <button type="button"
                            disabled={actualizandoId !== null}
                            onClick={() => cambiarEstado(a.id, "completada")}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                            <Check size={13} />
                            {actualizandoId === id ? "Actualizando..." : "Completar"}
                          </button>
                          <button type="button"
                            disabled={actualizandoId !== null}
                            onClick={() => cambiarEstado(a.id, "cancelada")}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700 disabled:opacity-50">
                            <Ban size={13} /> Cancelar
                          </button>
                        </>
                      )}
                      {(a.estado === "completada" || a.estado === "cancelada") && abiertaTarjeta && (
                        <button type="button"
                          disabled={actualizandoId !== null}
                          onClick={() => cambiarEstado(a.id, "pendiente")}
                          className="inline-flex items-center gap-1 rounded-lg border border-brand-300 px-3 py-1.5 text-xs font-semibold text-brand-700 disabled:opacity-50">
                          <RotateCcw size={13} /> Reabrir
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {abierto && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center"
          onClick={() => setAbierto(false)}>
          <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-lift sm:max-w-lg sm:rounded-3xl"
            onClick={e => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Registrar actividad</h3>
              <button type="button" onClick={() => setAbierto(false)}
                className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Cerrar">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={guardar} className="space-y-4">
              <AvisoCambios />

              <div>
                <p className="label">¿Qué tipo de actividad es?</p>
                <div className="flex flex-wrap gap-2">
                  {Object.keys(tipos).filter(t => t !== "cambio_estado").map(t => {
                    const [Cmp] = ICONOS[t];
                    const activo = tipoActividad === t;
                    return (
                      <button key={t} type="button" onClick={() => elegirTipo(t)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          activo
                            ? "border-brand-600 bg-brand-600 text-white"
                            : "border-slate-200 bg-white text-slate-700"
                        }`}>
                        <Cmp size={13} /> {tipos[t]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="label">¿Ya la hiciste o la vas a programar?</p>
                <div className="grid grid-cols-2 gap-2">
                  {[["completada", "Ya la hice"], ["pendiente", "Programar"]].map(([v, t]) => (
                    <button key={v} type="button"
                      disabled={tipoActividad === "visita" && v === "completada"}
                      onClick={() => setEstadoActividad(v)}
                      className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition disabled:opacity-40 ${
                        estadoActividad === v
                          ? "border-brand-600 bg-brand-50 text-brand-700"
                          : "border-slate-200 bg-white text-slate-700"
                      }`}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {estadoActividad === "pendiente" && (
                <div>
                  <label className="label">Fecha y hora *</label>
                  <input type="datetime-local" required value={programado}
                    onChange={e => setProgramado(e.target.value)} className="input" />
                </div>
              )}

              <div>
                <label className="label">Título *</label>
                <input required minLength={2} maxLength={160} value={titulo}
                  onChange={e => setTitulo(e.target.value)} className="input" />
              </div>

              <div>
                <label className="label">Detalle</label>
                <textarea rows={3} maxLength={3000} value={descripcion}
                  onChange={e => setDescripcion(e.target.value)}
                  placeholder="¿Qué se habló o qué hay que hacer?" className="input" />
              </div>

              {error && (
                <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>
              )}

              <div className="flex gap-3">
                <button disabled={guardando} type="submit" className="btn-primary flex-1">
                  {guardando ? "Guardando..." : "Guardar"}
                </button>
                <button type="button" onClick={() => setAbierto(false)} className="btn-ghost">
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
