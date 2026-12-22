import { useState } from "react";
import Image from "next/image";
import { LuCheck, LuPlus, LuStar, LuX } from "react-icons/lu";
import { AMBIENTES, recomendados } from "@/lib/ambientes-fotos";
import { IconoAmbiente } from "@/lib/ambientes-iconos";

const MAXIMO = 15;

export default function FotosNuevas({ tipo, archivos, setArchivos, miniaturas,
  ambientes, setAmbientes, portada, setPortada }) {
  const [aviso, setAviso] = useState("");
  const marcados = new Set(archivos.map((_, i) => ambientes[i] || "otros"));
  const claves = recomendados(tipo).claves;

  function agregar(e) {
    const elegidas = Array.from(e.target.files || []);
    e.target.value = "";
    const nuevas = elegidas.filter(n => !archivos.some(a =>
      a.name === n.name && a.size === n.size && a.lastModified === n.lastModified));
    const caben = nuevas.slice(0, MAXIMO - archivos.length);
    setAviso(caben.length < nuevas.length
      ? "Solo entran " + MAXIMO + " fotos. Algunas no se agregaron." : "");
    setAmbientes([
      ...archivos.map((_, i) => ambientes[i] || "otros"),
      ...caben.map(() => "otros")
    ]);
    setArchivos([...archivos, ...caben]);
  }

  function quitar(i) {
    setAviso("");
    setArchivos(archivos.filter((_, n) => n !== i));
    setAmbientes(ambientes.filter((_, n) => n !== i));
    setPortada(i === portada ? 0 : i < portada ? portada - 1 : portada);
  }

  function marcar(i, valor) {
    setAmbientes(archivos.map((_, n) =>
      n === i ? valor : ambientes[n] || "otros"));
  }

  return (
    <>
      <div className="rounded-2xl border border-slate-200 p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold text-slate-900">Fotografías</p>
          <span className="text-xs font-semibold text-slate-500">
            {archivos.length} de {MAXIMO}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500">Ambientes recomendados</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {AMBIENTES.filter(([k]) => claves.includes(k)).map(([k, nombre]) => (
            <span key={k} className={"flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold " +
              (marcados.has(k) ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-500")}>
              {marcados.has(k) ? <LuCheck size={12} /> : <IconoAmbiente clave={k} size={12} />}{nombre}
            </span>
          ))}
        </div>
      </div>

      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 p-5 text-center">
        <span className="flex items-center gap-2 text-sm font-semibold text-brand-600">
          <LuPlus size={18} /> Agregar fotos
        </span>
        <span className="text-xs text-slate-500">JPG, PNG o WebP. Opcional.</span>
        <input id="fotos" type="file" multiple className="sr-only"
          accept="image/jpeg,image/png,image/webp" onChange={agregar} />
      </label>
      {aviso && <p role="alert" className="text-xs text-red-600">{aviso}</p>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {archivos.map((a, i) => (
          <div key={a.name + a.size + a.lastModified}
            className={"overflow-hidden rounded-2xl border-2 bg-white " +
              (portada === i ? "border-brand-500" : "border-slate-200")}>
            <div className="relative h-32 bg-slate-100">
              {miniaturas[i] && (
                <Image src={miniaturas[i]} alt={"Fotografía " + (i + 1)} width={300}
                  height={200} unoptimized className="h-32 w-full object-cover" />
              )}
              <button type="button" onClick={() => quitar(i)} aria-label="Quitar foto"
                className="absolute right-2 top-2 rounded-full bg-black/60 p-2 text-white">
                <LuX size={14} />
              </button>
            </div>
            <div className="space-y-2 p-2">
              <select aria-label="Ambiente" value={ambientes[i] || "otros"}
                onChange={e => marcar(i, e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs">
                {AMBIENTES.map(([k, nombre]) => (
                  <option key={k} value={k}>{nombre}</option>
                ))}
              </select>
              <button type="button" onClick={() => setPortada(i)} aria-pressed={portada === i}
                className={"flex w-full items-center justify-center gap-1 rounded-lg p-2 text-xs font-semibold " +
                  (portada === i ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600")}>
                <LuStar size={12} /> {portada === i ? "Portada" : "Usar de portada"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
// fin FotosNuevas
