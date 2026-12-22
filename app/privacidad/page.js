import PaginaLegal from "@/components/legal/PaginaLegal";
import { EMPRESA } from "@/lib/empresa";

export const metadata = {
  title: "Privacidad | BOLIVIA MARKET",
  description: "Qué datos guardamos, para qué los usamos y cómo pedir que los corrijamos o borremos."
};

export default function PrivacidadPage() {
  return (
    <PaginaLegal
      titulo="Política de privacidad"
      actualizado="diciembre de 2026"
      secciones={[
        ["Qué datos guardamos", [
          "Cuando nos escribes o consultas por un inmueble: tu nombre, tu celular, tu correo si lo das, y lo que nos cuentas que buscas.",
          "Cuando entras con Google: tu nombre y tu correo, que Google nos entrega verificado. No recibimos tu contraseña de Google.",
          "Si compras, reservas, publicas un inmueble o inviertes con nosotros: los datos del contrato, tus cuotas, pagos y documentos."
        ]],
        ["Para qué los usamos", [
          "Para responder tus consultas, agendar visitas, preparar contratos, registrar tus pagos y mostrarte tu información en tu cuenta.",
          "Contamos las visitas a cada inmueble de forma anónima, para saber qué interesa más. No usamos tus datos para publicidad de terceros y no los vendemos."
        ]],
        ["Quién los ve", [
          "Nuestro equipo y el asesor que te atiende. Cada asesor ve solo las personas y los inmuebles a su cargo.",
          "Usamos servicios de confianza para que la web funcione: alojamiento y base de datos, almacenamiento de fotos, mapas y un asistente de inteligencia artificial que ayuda a responder el chat. Solo reciben lo necesario para dar ese servicio."
        ]],
        ["Cookies", [
          "Usamos una cookie para mantener tu sesión abierta cuando entras a tu cuenta. Los administradores pueden recordar su celular de confianza por 30 días. No usamos cookies de publicidad."
        ]],
        ["Tus derechos", [
          `Puedes pedirnos ver, corregir o borrar tus datos escribiéndonos por WhatsApp al ${EMPRESA.telefonoVisible}. Algunos datos de compras y pagos debemos conservarlos por obligaciones legales y contables.`
        ]]
      ]}
    />
  );
}
