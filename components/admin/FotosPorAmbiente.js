"use client";

// Fotos de una propiedad agrupadas por ambiente.
// Ojo: va dentro de formularios, por eso ningún control lleva "name"
// y todos los botones son type="button".
import { useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  FiArrowLeft, FiArrowRight, FiStar, FiTrash2, FiPlus, FiX,
  FiCheckCircle, FiAlertCircle, FiShuffle
} from "react-icons/fi";
import { AMBIENTES, CLAVES_AMBIENTE, recomendados } from "@/lib/ambientes-fotos";
import { IconoAmbiente } from "@/lib/ambientes-iconos";
import { subirFotosPropiedad } from "@/lib/subir-fotos-cliente";

const TIPOS = ["image/jpeg", "image/png", "image/webp"];
const MAXIMO = 20;
const BTN =
  "flex h-10 flex-1 items-center justify-center gap-1 rounded-lg border " +
  "border-slate-200 bg-white text-xs font-semibold text-slate-600 " +
  "transition active:scale-95 disabled:opacity-40";

const amb = f => f.ambiente || "otros";
const pos = k => CLAVES_AMBIENTE.indexOf(k);

export default function FotosPorAmbiente({
  propiedadId, fotos = [], tipo, modo = "admin", alActualizar
}) {
  const router = useRouter();
  const inputRef = useRef(null);
  const destino = useRef("otros");
  const [ocupado, setOcupado] = useState("");
  const [progreso, setProgreso] = useState("");
  const [abierta, setAbierta] = useState("");
  const [borrar, setBorrar] = useState(false);
  const [extra, setExtra] = useState([]);
  const api = modo === "agente"
    ? "/api/agente/propiedades" : "/api/admin/propiedades";

  function refrescar() {
    alActualizar?.();
    router.refresh();
  }

  async function pedir(fotoId, url, opciones, exito) {
    if (ocupado) return;
    setOcupado(fotoId);
    try {
      const r = await fetch(url, opciones);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "No se pudo guardar.");
      if (exito) toast.success(exito);
      refrescar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error.");
    } finally {
      setOcupado("");
      setBorrar(false);
    }
  }

  const cambiar = (fotoId, datos, exito) =>
    pedir(fotoId, api + "/" + propiedadId + "/fotos/" + fotoId, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos)
    }, exito);

  const portada = fotoId =>
    pedir(fotoId, api + "/" + propiedadId + "/portada/" + fotoId,
      { method: "POST" }, "Portada actualizada");

  const eliminar = fotoId => {
    setAbierta("");
    pedir(fotoId, api + "/" + propiedadId + "/fotos/" + fotoId,
      { method: "DELETE" }, "Foto eliminada");
  };

  function elegir(clave) {
    if (ocupado) return;
    destino.current = clave;
    inputRef.current?.click();
  }

  async function alElegir(e) {
    const archivos = Array.from(e.target.files || []);
    e.target.value = "";
    if (!archivos.length || ocupado) return;
    if (archivos.some(a => !TIPOS.includes(a.type))) {
      toast.error("Solo se permiten JPG, PNG o WebP");
      return;
    }
    if (archivos.length > MAXIMO) {
      toast.error("Máximo " + MAXIMO + " fotos por vez");
      return;
    }
    setOcupado("subir");
    try {
      const { exitos, pendientes, error } = await subirFotosPropiedad(
        propiedadId, archivos,
        {
          modo, ambiente: destino.current,
          alProgreso: ({ actual, total }) =>
            setProgreso("Subiendo " + actual + " de " + total + "…")
        });
      if (exitos) refrescar();
      if (pendientes.length) {
        toast.error(exitos + " subida(s). Faltan " + pendientes.length +
          ": " + (error || "error al subir"));
      } else {
        toast.success(exitos === 1 ? "Foto subida" : exitos + " fotos subidas");
      }
    } finally {
      setOcupado("");
      setProgreso("");
    }
  }

  const rec = recomendados(tipo);
  const con = new Set(fotos.map(amb));
  const visibles = AMBIENTES.filter(([k]) =>
    rec.claves.includes(k) || con.has(k) || extra.includes(k));
  const ocultos = AMBIENTES.filter(([k]) => !visibles.some(([v]) => v === k));
  const faltan = rec.claves.filter(k => !con.has(k))
    .map(k => AMBIENTES.find(([c]) => c === k)?.[1]);
  const completo = fotos.length >= rec.minimo && faltan.length === 0;

  const sinPortada = fotos.filter(f => !f.es_portada);
  const desordenado = sinPortada.some((f, i) =>
    i > 0 && pos(amb(f)) < pos(amb(sinPortada[i - 1])));

  const fotoAbierta = fotos.find(f => String(f.id) === abierta);

  return (
    <div className="space-y-3">
      <input ref={inputRef} type="file" multiple hidden
        accept="image/jpeg,image/png,image/webp" onChange={alElegir} />

      <div className="flex items-center justify-between gap-2">
        <h4 className="font-bold">Fotografías ({fotos.length})</h4>
        {desordenado && (
          <button type="button" disabled={!!ocupado}
            onClick={() => cambiar(String(fotos[0].id), { ordenar: true },
              "Fotos ordenadas por ambiente")}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-brand-200 px-3 text-xs font-semibold text-brand-700 disabled:opacity-40">
            <FiShuffle size={14} /> Ordenar por ambiente
          </button>
        )}
      </div>

      <div className={"flex items-start gap-2 rounded-xl p-3 text-xs " +
        (completo ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800")}>
        {completo
          ? <FiCheckCircle size={16} className="mt-0.5 shrink-0" />
          : <FiAlertCircle size={16} className="mt-0.5 shrink-0" />}
        <span>
          {completo
            ? "Fotos completas. ¡Buen anuncio!"
            : "Recomendado: " + rec.minimo + " fotos o más." +
              (faltan.length ? " Falta: " + faltan.join(", ") + "." : "")}
        </span>
      </div>

      {progreso && (
        <p className="rounded-lg bg-slate-50 p-2 text-sm text-slate-600">{progreso}</p>
      )}

      {visibles.map(([clave, nombre]) => {
        const lista = fotos.filter(f => amb(f) === clave);
        const falta = rec.claves.includes(clave) && lista.length === 0;
        const aqui = fotoAbierta && amb(fotoAbierta) === clave;
        const i = aqui ? lista.findIndex(f => String(f.id) === abierta) : -1;
        const enUso = aqui && ocupado === abierta;

        return (
          <section key={clave} className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="mb-2 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600"><IconoAmbiente clave={clave} size={18} /></span>
              <span className="flex-1 text-sm font-bold">
                {nombre} <span className="font-normal text-slate-500">({lista.length})</span>
              </span>
              {falta && (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                  Falta
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {lista.map(foto => {
                const id = String(foto.id);
                return (
                  <button key={id} type="button"
                    onClick={() => { setAbierta(abierta === id ? "" : id); setBorrar(false); }}
                    aria-label={"Opciones de la foto de " + nombre}
                    className={"relative aspect-square overflow-hidden rounded-lg border-2 " +
                      (abierta === id ? "border-brand-500"
                        : foto.es_portada ? "border-gold-400" : "border-transparent")}>
                    <Image src={foto.secure_url} alt={nombre} fill sizes="120px"
                      className={"object-cover " + (ocupado === id ? "opacity-50" : "")} />
                    {foto.es_portada && (
                      <span className="absolute left-1 top-1 rounded-full bg-gold-500 px-1.5 text-[10px] font-bold text-white">
                        Portada
                      </span>
                    )}
                  </button>
                );
              })}
              <button type="button" onClick={() => elegir(clave)} disabled={!!ocupado}
                aria-label={"Agregar fotos de " + nombre}
                className="flex aspect-square items-center justify-center rounded-lg border-2 border-dashed border-slate-300 text-slate-500 disabled:opacity-40">
                <FiPlus size={22} />
              </button>
            </div>

            {aqui && (
              <div className="mt-3 space-y-2 rounded-lg bg-slate-50 p-2">
                <select aria-label="Mover a otro ambiente" value={clave} disabled={enUso}
                  onChange={e => { setAbierta(""); cambiar(abierta, { ambiente: e.target.value }); }}
                  className="input h-10 w-full py-1 text-xs">
                  {AMBIENTES.map(([k, n]) => (
                    <option key={k} value={k}>{n}</option>
                  ))}
                </select>

                {borrar ? (
                  <div className="grid grid-cols-2 gap-1">
                    <button type="button" onClick={() => setBorrar(false)}
                      className="h-10 rounded-lg border border-slate-200 text-xs font-semibold">
                      No
                    </button>
                    <button type="button" disabled={enUso} onClick={() => eliminar(abierta)}
                      className="h-10 rounded-lg bg-red-600 text-xs font-bold text-white">
                      Borrar
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-1">
                    <button type="button" aria-label="Mover antes"
                      disabled={enUso || fotoAbierta.es_portada || i <= 0 || lista[i - 1]?.es_portada || desordenado}
                      onClick={() => cambiar(abierta, { mover: "arriba" })} className={BTN}>
                      <FiArrowLeft size={16} />
                    </button>
                    <button type="button" aria-label="Mover después"
                      disabled={enUso || fotoAbierta.es_portada || i >= lista.length - 1 || desordenado}
                      onClick={() => cambiar(abierta, { mover: "abajo" })} className={BTN}>
                      <FiArrowRight size={16} />
                    </button>
                    {!fotoAbierta.es_portada && (
                      <button type="button" aria-label="Elegir portada" disabled={enUso}
                        onClick={() => portada(abierta)} className={BTN}>
                        <FiStar size={16} />
                      </button>
                    )}
                    {modo === "admin" && (
                      <button type="button" aria-label="Eliminar foto" disabled={enUso}
                        onClick={() => setBorrar(true)} className={BTN + " text-red-500"}>
                        <FiTrash2 size={16} />
                      </button>
                    )}
                    <button type="button" aria-label="Cerrar" onClick={() => setAbierta("")} className={BTN}>
                      <FiX size={16} />
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}

      {ocultos.length > 0 && (
        <select aria-label="Agregar otro ambiente" value=""
          onChange={e => e.target.value && setExtra(x => [...x, e.target.value])}
          className="input h-10 w-full text-sm">
          <option value="">+ Otro ambiente…</option>
          {ocultos.map(([k, n]) => (
            <option key={k} value={k}>{n}</option>
          ))}
        </select>
      )}
    </div>
  );
}
