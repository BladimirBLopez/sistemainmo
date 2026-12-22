import PaginaLegal from "@/components/legal/PaginaLegal";
import { EMPRESA } from "@/lib/empresa";

export const metadata = {
  title: "Términos de uso | BOLIVIA MARKET",
  description: "Reglas para usar la web de Bolivia Market."
};

export default function TerminosPage() {
  return (
    <PaginaLegal
      titulo="Términos de uso"
      actualizado="diciembre de 2026"
      secciones={[
        ["Información de los inmuebles", [
          "Los precios, fotos y características son referenciales y pueden cambiar. La disponibilidad y el precio final se confirman con un asesor antes de cualquier reserva o contrato."
        ]],
        ["Reservas, compras y pagos", [
          "Una reserva, una venta o un plan de cuotas existen solo cuando se firma el documento correspondiente. Lo que ves en tu cuenta (cuotas, pagos, avance de obra) es un reflejo de ese acuerdo."
        ]],
        ["Publicar tu inmueble", [
          "Publicar es gratis. Revisamos cada inmueble antes de mostrarlo y podemos no publicarlo si la información no se puede verificar. Si se vende o se alquila por nuestra gestión, se cobra la comisión acordada con tu asesor.",
          "Al publicar confirmas que eres el dueño o que tienes permiso del dueño para ofrecerlo."
        ]],
        ["Tu cuenta", [
          "Entras con tu cuenta de Google. Cuida el acceso a esa cuenta: lo que se haga con ella se considera hecho por ti. Si crees que alguien entró sin permiso, avísanos de inmediato."
        ]],
        ["Contacto", [
          `Para cualquier consulta sobre estos términos, escríbenos por WhatsApp al ${EMPRESA.telefonoVisible}.`
        ]]
      ]}
    />
  );
}
