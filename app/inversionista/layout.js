import MarcoPortal from "@/components/panel/MarcoPortal";

export const viewport = { themeColor: "#0c1728" };

export default function Layout({ children }) {
  return <MarcoPortal etiqueta="Inversionista">{children}</MarcoPortal>;
}
