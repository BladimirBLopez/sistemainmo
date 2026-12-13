import BotonSalir from "@/components/BotonSalir";
export default function BotonSalirAgente() {
  return <BotonSalir apiUrl="/api/agente/logout" redirectUrl="/agente/login" />;
}
