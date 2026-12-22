"use client";

import { Pestanas } from "@/components/ui";
import { useState } from "react";

export default function PestanasFicha({ pestanas, paneles, inicial }) {
  const [activa, setActiva] = useState(inicial || pestanas[0]?.[0]);

  return (
    <div>
      <div className="mb-4">
        <Pestanas items={pestanas} activa={activa} alCambiar={setActiva} />
      </div>

      {pestanas.map(([clave]) => (
        <div key={clave} role="tabpanel" hidden={activa !== clave}>
          {paneles[clave]}
        </div>
      ))}
    </div>
  );
}
