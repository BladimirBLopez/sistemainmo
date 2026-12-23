"use client";

// Casilla para escribir un código.
// tipo="app": 6 números; al completar el sexto se envía solo.
// tipo="respaldo": 8 letras y números (XXXX-XXXX).
// El formulario lo lee con leerCodigo (el estado de React puede
// ir un paso atrás cuando se envía solo).
export default function CampoCodigo({ tipo = "app", valor, alCambiar, autoFocus = true, etiqueta }) {
  const esApp = tipo === "app";

  function cambiar(evento) {
    const limpio = esApp
      ? evento.target.value.replace(/\D/g, "").slice(0, 6)
      : evento.target.value.toUpperCase().replace(/[^0-9A-Z-\s]/g, "").slice(0, 10);

    alCambiar(limpio);

    if (esApp && limpio.length === 6) {
      evento.target.form?.requestSubmit();
    }
  }

  return (
    <input
      name="codigo"
      value={valor}
      onChange={cambiar}
      autoFocus={autoFocus}
      required
      aria-label={etiqueta || (esApp ? "Código de 6 números" : "Código de respaldo")}
      inputMode={esApp ? "numeric" : "text"}
      autoComplete={esApp ? "one-time-code" : "off"}
      autoCapitalize="characters"
      spellCheck={false}
      pattern={esApp ? "[0-9]{6}" : undefined}
      placeholder={esApp ? "000000" : "XXXX-XXXX"}
      className="input h-14 text-center text-2xl font-semibold tabular-nums tracking-[0.35em] placeholder:text-slate-300"
    />
  );
}

export function leerCodigo(formulario, tipo = "app") {
  const valor = String(formulario.elements.namedItem("codigo")?.value ?? "");
  return tipo === "app" ? valor.replace(/\D/g, "").slice(0, 6) : valor.trim();
}

// "No volver a pedir en este equipo por 30 días".
export function CasillaRecordar({ valor, alCambiar }) {
  return (
    <label className="flex items-start gap-3 text-sm text-slate-700">
      <input type="checkbox" checked={valor} onChange={e => alCambiar(e.target.checked)}
        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-500" />
      <span>
        No volver a pedir en este equipo por 30 días
        <span className="block text-xs text-slate-500">Desmárcalo si la computadora o el celular no es tuyo.</span>
      </span>
    </label>
  );
}
