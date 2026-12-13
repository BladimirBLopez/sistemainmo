import BotonSalir from "@/components/BotonSalir";
export default function BotonSalirAdmin() {
  return <BotonSalir apiUrl="/api/logout" redirectUrl="/admin/login" />;
}
