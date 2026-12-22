import NoEncontrado from "@/components/NoEncontrado";

export default function NotFound() {
  return <NoEncontrado volver={{ href: "/admin", texto: "Volver al inicio" }} />;
}
