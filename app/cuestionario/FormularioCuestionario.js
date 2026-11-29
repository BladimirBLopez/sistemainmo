"use client";

import { useState } from "react";

const NUMERO = "59169356292";

export default function FormularioCuestionario({ cuestionario }) {
  const PREGUNTAS = cuestionario.preguntas;
  const [resp, setResp] = useState({});
  const [aviso, setAviso] = useState("");

  function poner(id, valor) {
    setResp(a => ({ ...a, [id]: valor }));
  }

  function alternar(id, opcion) {
    setResp(a => {
      const actual = a[id] || [];
      return {
        ...a,
        [id]: actual.includes(opcion)
          ? actual.filter(x => x !== opcion)
          : [...actual, opcion]
      };
    });
  }

  function enviar(evento) {
    evento.preventDefault();
    const sin = PREGUNTAS.filter(p => {
      const r = resp[p.id];
      return !r || (Array.isArray(r) ? r.length === 0 : !String(r).trim());
    });
    if (sin.length > 0) {
      setAviso("Faltan responder: " + sin.map(p => p.texto.split(".")[0]).join(", "));
      return;
    }
    setAviso("");
    const lineas = PREGUNTAS.map(p => {
      const r = resp[p.id];
      return p.texto + "\nR: " + (Array.isArray(r) ? r.join(", ") : String(r).trim());
    });
    const mensaje = cuestionario.titulo + "\n\n" + lineas.join("\n\n");
    window.location.href =
      "https://wa.me/" + NUMERO + "?text=" + encodeURIComponent(mensaje);
  }

  return (
    <form onSubmit={enviar} className="mt-6 space-y-5">
      {PREGUNTAS.map(p => (
        <section key={p.id} className="card">
          <p className="label">{p.texto}</p>

          {p.tipo === "texto" && (
            <textarea
              className="input"
              rows={3}
              value={resp[p.id] || ""}
              onChange={e => poner(p.id, e.target.value)}
              aria-label={p.texto}
            />
          )}

          {p.tipo === "opciones" && (
            <div className="space-y-2">
              {p.opciones.map(o => (
                <label key={o} className="flex items-center gap-3 text-sm text-slate-700">
                  <input
                    type="radio"
                    name={p.id}
                    checked={resp[p.id] === o}
                    onChange={() => poner(p.id, o)}
                  />
                  {o}
                </label>
              ))}
            </div>
          )}

          {p.tipo === "multiple" && (
            <div className="space-y-2">
              {p.opciones.map(o => (
                <label key={o} className="flex items-center gap-3 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={(resp[p.id] || []).includes(o)}
                    onChange={() => alternar(p.id, o)}
                  />
                  {o}
                </label>
              ))}
            </div>
          )}
        </section>
      ))}

      {aviso && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {aviso}
        </p>
      )}

      <button type="submit" className="btn-primary w-full px-5 py-3">
        Enviar por WhatsApp
      </button>
    </form>
  );
}
