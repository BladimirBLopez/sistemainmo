"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LuFingerprint, LuKeyRound, LuMonitorSmartphone, LuSmartphone } from "react-icons/lu";
import HojaInferior from "@/components/HojaInferior";
import ActivarApp from "@/components/seguridad/ActivarApp";
import CodigosRespaldo from "@/components/seguridad/CodigosRespaldo";
import { conConfirmacion } from "@/components/seguridad/ConfirmarIdentidad";
import { ejecutarMfa, enviarCodigo } from "@/lib/mfa-cliente";

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

function Fila({ Icono, titulo, estado, tono = "neutro", texto, children }) {
  const fondo = tono === "ok" ? "bg-emerald-50 text-emerald-600"
    : tono === "alerta" ? "bg-amber-50 text-amber-600"
    : "bg-slate-100 text-slate-500";

  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${fondo}`}>
          <Icono size={19} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
            {titulo}
            {estado && <span className={`badge ${tono === "ok" ? "badge-ok" : tono === "alerta" ? "badge-warn" : "badge-neutral"}`}>{estado}</span>}
          </p>
          <p className="mt-0.5 text-sm text-slate-500">{texto}</p>
        </div>
      </div>
      <div className="flex shrink-0 gap-2 pl-[52px] sm:pl-0">{children}</div>
    </li>
  );
}

// Formas de confirmar del administrador: app de códigos, huella,
// códigos de respaldo y equipos recordados.
export default function PanelSeguridad({ metodos }) {
  const router = useRouter();
  const [hoja, setHoja] = useState(null);       // { tipo: "app", app } | { tipo: "respaldo", codigos }
  const [ocupado, setOcupado] = useState(null);
  const [olvidar, setOlvidar] = useState(false);

  async function hacer(clave, accion, alFallar) {
    if (ocupado) return;
    setOcupado(clave);
    try {
      await accion();
    } catch (fallo) {
      if (fallo?.message !== "CANCELADO") toast.error(alFallar);
    }
    setOcupado(null);
  }

  const cerrarHoja = () => {
    setHoja(null);
    router.refresh();
  };

  const activarApp = () => hacer("app", async () => {
    const app = await conConfirmacion(() => enviarCodigo("iniciar_app"));
    setHoja({ tipo: "app", app });
  }, "No pudimos preparar el código. Intenta de nuevo.");

  const crearRespaldo = () => hacer("respaldo", async () => {
    const { codigos } = await conConfirmacion(() => enviarCodigo("respaldo"));
    setHoja({ tipo: "respaldo", codigos });
  }, "No pudimos crear los códigos. Intenta de nuevo.");

  const agregarHuella = () => hacer("huella", async () => {
    await conConfirmacion(() => ejecutarMfa("registrar_factor"));
    toast.success("Huella activada en este celular.");
    router.refresh();
  }, "No se pudo activar la huella. Ábrelo desde el celular (Chrome o Safari).");

  const olvidarEquipos = () => hacer("olvidar", async () => {
    await enviarCodigo("olvidar_equipos");
    setOlvidar(false);
    toast.success("Listo. La próxima vez cada equipo te pedirá confirmar.");
    router.refresh();
  }, "No se pudo completar. Intenta de nuevo.");

  const pocos = metodos.respaldo > 0 && metodos.respaldo <= 3;

  return (
    <>
      {!metodos.app && (
        <p className="alert alert-info">
          Activa la app de códigos para entrar desde cualquier computadora, sin depender de la huella del celular.
        </p>
      )}

      <section className="card">
        <ul className="divide-y divide-slate-100">
          <Fila Icono={LuSmartphone} titulo="App de códigos"
            estado={metodos.app ? "Activa" : "Sin activar"} tono={metodos.app ? "ok" : "alerta"}
            texto={metodos.app
              ? "Al entrar escribes el código de 6 números de tu app. Sirve en computadora y celular."
              : "Google Authenticator o Microsoft Authenticator. Sirve en computadora y celular."}>
            <button type="button" onClick={activarApp} disabled={!!ocupado}
              className={metodos.app ? "btn-secondary btn-sm" : "btn-primary btn-sm"}>
              {ocupado === "app" ? "Preparando..." : metodos.app ? "Cambiar de celular" : "Activar"}
            </button>
          </Fila>

          <Fila Icono={LuKeyRound} titulo="Códigos de respaldo"
            estado={metodos.respaldo ? `Quedan ${metodos.respaldo}` : "Sin códigos"}
            tono={metodos.respaldo > 3 ? "ok" : "alerta"}
            texto={pocos
              ? "Te quedan pocos. Crea nuevos para no quedarte sin forma de entrar."
              : "10 códigos de un solo uso, por si pierdes o cambias de celular."}>
            <button type="button" onClick={crearRespaldo} disabled={!!ocupado}
              className={metodos.respaldo > 3 ? "btn-secondary btn-sm" : "btn-primary btn-sm"}>
              {ocupado === "respaldo" ? "Creando..." : metodos.respaldo ? "Crear nuevos" : "Crear códigos"}
            </button>
          </Fila>

          <Fila Icono={LuFingerprint} titulo="Huella o llave"
            estado={metodos.huellas ? plural(metodos.huellas, "activa", "activas") : null}
            tono={metodos.huellas ? "ok" : "neutro"}
            texto="La huella o el bloqueo de pantalla del celular. Solo sirve en el celular donde la activas.">
            <button type="button" onClick={agregarHuella} disabled={!!ocupado} className="btn-secondary btn-sm">
              {ocupado === "huella" ? "Esperando..." : "Activar aquí"}
            </button>
          </Fila>

          <Fila Icono={LuMonitorSmartphone} titulo="Equipos recordados"
            estado={metodos.recordados ? plural(metodos.recordados, "equipo", "equipos") : null}
            texto={metodos.recordados
              ? "No te piden confirmar durante 30 días. Olvídalos si usaste una computadora ajena."
              : "Ningún equipo está recordado ahora."}>
            {metodos.recordados > 0 && (olvidar ? (
              <>
                <button type="button" onClick={() => setOlvidar(false)} className="btn-ghost btn-sm">No</button>
                <button type="button" onClick={olvidarEquipos} disabled={!!ocupado} className="btn-danger btn-sm">
                  {ocupado === "olvidar" ? "Olvidando..." : "Sí, olvidarlos"}
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setOlvidar(true)} className="btn-secondary btn-sm">Olvidarlos</button>
            ))}
          </Fila>
        </ul>
      </section>

      {hoja?.tipo === "app" && (
        <HojaInferior titulo="Activar la app de códigos" alCerrar={cerrarHoja}>
          <ActivarApp inicial={hoja.app} crearRespaldo={!metodos.respaldo} alListo={cerrarHoja} textoListo="Listo" />
        </HojaInferior>
      )}

      {hoja?.tipo === "respaldo" && (
        <HojaInferior titulo="Tus códigos de respaldo" alCerrar={cerrarHoja}>
          <CodigosRespaldo codigos={hoja.codigos} alListo={cerrarHoja} />
        </HojaInferior>
      )}
    </>
  );
}
