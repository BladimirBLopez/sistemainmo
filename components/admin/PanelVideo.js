"use client";

import HojaInferior from "@/components/HojaInferior";
import GeneradorVideo from "./GeneradorVideo";

export default function PanelVideo({ propiedadId, modo = "admin", alCerrar }) {
  const api = modo === "agente" ? "/api/agente/propiedades" : "/api/admin/propiedades";
  return (
    <HojaInferior titulo="Video para redes" alCerrar={alCerrar}>
      <GeneradorVideo api={api} propiedadId={propiedadId} />
    </HojaInferior>
  );
}
