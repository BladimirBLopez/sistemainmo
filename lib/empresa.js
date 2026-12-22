// Datos de la empresa que se muestran en la web. Se cambian solo
// aqui. DIRECCION y HORARIO son datos de prueba por ahora.
const WHATSAPP_DIGITOS = String(process.env.NEXT_PUBLIC_WHATSAPP || "59169356292").replace(/\D/g, "");

export const EMPRESA = Object.freeze({
  nombre: "Bolivia Market",
  rubro: "Constructora y bienes raíces",
  whatsapp: WHATSAPP_DIGITOS,
  telefonoVisible: "+591 " + WHATSAPP_DIGITOS.slice(-8),
  direccion: "Santa Cruz de la Sierra, Bolivia",
  horario: "Lunes a viernes 8:30 a 18:30 · Sábados 9:00 a 12:30",
  correo: null
});

export function enlaceWhatsappEmpresa(texto) {
  return `https://wa.me/${EMPRESA.whatsapp}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
}
