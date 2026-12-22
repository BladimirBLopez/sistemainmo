import MarcoPanel from "@/components/panel/MarcoPanel";

export default function AdminLayout({ children }) {
  return <MarcoPanel espacio="admin">{children}</MarcoPanel>;
}
