import {
  iniciarApp,
  confirmarApp,
  verificarCodigo,
  crearCodigosRespaldo,
  estadoMetodos,
  olvidarEquipos
} from "@/lib/mfa-codigo";
import {
  responderMfa as responder,
  leerSolicitudMfa,
  ponerSesionVerificada
} from "@/lib/http-mfa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ACCIONES = new Set([
  "estado", "iniciar_app", "confirmar_app", "verificar", "respaldo", "olvidar_equipos"
]);

const texto = (valor, maximo) =>
  typeof valor === "string" && valor.length > 0 && valor.length <= maximo;

const NO_SE_PUDO = { error: "No se pudo completar" };

// Verificación con un código: la app de códigos (Google o
// Microsoft Authenticator) o un código de respaldo.
export async function POST(request) {
  try {
    const { token, datos, respuesta } = await leerSolicitudMfa(request, 4096);
    if (respuesta) return respuesta;

    const { accion } = datos;
    if (!ACCIONES.has(accion)) return responder(400, { error: "Operacion incorrecta" });

    if (accion === "estado") {
      const metodos = await estadoMetodos(token);
      return metodos ? responder(200, { ok: true, metodos }) : responder(403, NO_SE_PUDO);
    }

    if (accion === "iniciar_app") {
      const password = datos.password ?? null;
      if (password !== null && (!texto(password, 200) || Buffer.byteLength(password, "utf8") > 72)) {
        return responder(400, { error: "Solicitud incorrecta" });
      }

      const app = await iniciarApp(token, request, password);
      return app ? responder(200, { ok: true, ...app }) : responder(403, NO_SE_PUDO);
    }

    if (accion === "respaldo") {
      const codigos = await crearCodigosRespaldo(token);
      return codigos ? responder(200, { ok: true, codigos }) : responder(403, NO_SE_PUDO);
    }

    if (accion === "olvidar_equipos") {
      const total = await olvidarEquipos(token);
      return total === null ? responder(403, NO_SE_PUDO) : responder(200, { ok: true, total });
    }

    // confirmar_app | verificar: dejan la sesión verificada.
    if (!texto(datos.codigo, 20)) return responder(400, { error: "Solicitud incorrecta" });

    const codigo = datos.codigo.trim();
    const resultado = accion === "confirmar_app"
      ? await confirmarApp(token, request, codigo)
      : await verificarCodigo(token, request, codigo);

    if (!resultado?.nuevoToken) {
      return responder(403, { error: "Código incorrecto o vencido" });
    }

    return ponerSesionVerificada(responder(200, { ok: true }), resultado.nuevoToken, datos.recordar);
  } catch (error) {
    console.error("MFA codigo:", error?.code);
    return responder(503, { error: "Servicio temporalmente no disponible" });
  }
}
