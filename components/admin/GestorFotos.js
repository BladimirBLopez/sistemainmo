"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  FiArrowUp, FiArrowDown, FiStar, FiTrash2, FiCheckCircle,
  FiAlertCircle
} from "react-icons/fi";
import { AMBIENTES, recomendados } from "@/lib/ambientes-fotos";

const BTN =
  "flex h-10 flex-1 items-center justify-center rounded-lg border " +
  "border-slate-200 bg-white text-slate-600 transition " +
  "active:scale-95 disabled:opacity-40";

const ETIQUETA =
  "absolute left-2 top-2 rounded-full bg-gold-500 px-2 py-0.5 " +
  "text-[11px] font-bold text-white";
const NO =
  "h-10 rounded-lg border border-slate-200 text-xs font-semibold";
const SI = "h-10 rounded-lg bg-red-600 text-xs font-bold text-white";

export default function GestorFotos({
  propiedadId, fotos = [], tipo, modo = "admin", alActualizar
}) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState("");
  const [borrar, setBorrar] = useState("");
  const api = modo === "agente"
    ? "/api/agente/propiedades" : "/api/admin/propiedades";

  async function pedir(fotoId, url, opciones, exito) {
    if (ocupado) return;
    setOcupado(fotoId);
    try {
      const r = await fetch(url, opciones);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "No se pudo guardar.");
      if (exito) toast.success(exito);
      alActualizar?.();
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error.");
    } finally {
      setOcupado("");
      setBorrar("");
    }
  }

  const cambiar = (fotoId, datos, exito) =>
    pedir(fotoId, `${api}/${propiedadId}/fotos/${fotoId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos)
    }, exito);

  const portada = fotoId =>
    pedir(fotoId, `${api}/${propiedadId}/portada/${fotoId}`,
      { method: "POST" }, "Portada actualizada");

  const eliminar = fotoId =>
    pedir(fotoId, `${api}/${propiedadId}/fotos/${fotoId}`,
      { method: "DELETE" }, "Foto eliminada");

  const rec = recomendados(tipo);
  const hay = new Set(fotos.map(f => f.ambiente));
  const faltan = rec.claves.filter(k => !hay.has(k))
    .map(k => AMBIENTES.find(([c]) => c === k)?.[1]);
  const completo = fotos.length >= rec.minimo && faltan.length === 0;

  return (
    <div className="space-y-3">
      <h4 className="font-bold">Fotografías ({fotos.length})</h4>

      <div className={`flex items-start gap-2 rounded-xl p-3 text-xs ${
        completo ? "bg-emerald-50 text-emerald-700"
          : "bg-amber-50 text-amber-800"}`}>
        {completo
          ? <FiCheckCircle size={16} className="mt-0.5 shrink-0" />
          : <FiAlertCircle size={16} className="mt-0.5 shrink-0" />}
        <span>
          {completo
            ? "Fotos completas. ¡Buen anuncio!"
            : `Recomendado: ${rec.minimo} fotos o más.` +
              (faltan.length ? ` Falta: ${faltan.join(", ")}.` : "")}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {fotos.map((foto, i) => {
          const id = String(foto.id);
          const enUso = ocupado === id;
          return (
            <div key={id}
              className={`overflow-hidden rounded-xl border bg-white ${
                foto.es_portada ? "border-gold-400" : "border-slate-200"}`}>
              <div className="relative aspect-video bg-slate-100">
                <Image src={foto.secure_url} alt={`Foto ${i + 1}`}
                  fill sizes="(max-width: 640px) 50vw, 280px"
                  className={`object-cover ${enUso ? "opacity-50" : ""}`} />
                {foto.es_portada && (
                  <span className={ETIQUETA}>
                    ⭐ Portada
                  </span>
                )}
              </div>

              <div className="space-y-2 p-2">
                <select
                  aria-label="Ambiente de la foto"
                  value={foto.ambiente || "otros"}
                  disabled={enUso}
                  onChange={e => cambiar(id, { ambiente: e.target.value })}
                  className="input h-10 w-full py-1 text-xs"
                >
                  {AMBIENTES.map(([k, nombre, icono]) => (
                    <option key={k} value={k}>{icono} {nombre}</option>
                  ))}
                </select>

                {borrar === id ? (
                  <div className="grid grid-cols-2 gap-1">
                    <button type="button" onClick={() => setBorrar("")}
                      className={NO}>
                      No
                    </button>
                    <button type="button" onClick={() => eliminar(id)}
                      disabled={enUso}
                      className={SI}>
                      Borrar
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-1">
                    <button type="button" aria-label="Mover antes"
                      disabled={enUso || foto.es_portada || i === 0 ||
                        fotos[i - 1]?.es_portada}
                      onClick={() => cambiar(id, { mover: "arriba" })}
                      className={BTN}>
                      <FiArrowUp size={16} />
                    </button>
                    <button type="button" aria-label="Mover después"
                      disabled={enUso || foto.es_portada ||
                        i === fotos.length - 1}
                      onClick={() => cambiar(id, { mover: "abajo" })}
                      className={BTN}>
                      <FiArrowDown size={16} />
                    </button>
                    {!foto.es_portada && (
                      <button type="button" aria-label="Elegir portada"
                        disabled={enUso} onClick={() => portada(id)}
                        className={BTN}>
                        <FiStar size={16} />
                      </button>
                    )}
                    {modo === "admin" && (
                      <button type="button" aria-label="Eliminar foto"
                        disabled={enUso} onClick={() => setBorrar(id)}
                        className={`${BTN} text-red-500`}>
                        <FiTrash2 size={16} />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
