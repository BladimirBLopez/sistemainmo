"use client";

import { useEffect } from "react";

export default function RegistrarVista({ id }) {
  useEffect(() => {
    const clave = `vista-${id}`;
    try {
      if (sessionStorage.getItem(clave)) return;
      sessionStorage.setItem(clave, "1");
    } catch {}
    fetch(`/api/propiedades/${id}/vista`, {
      method: "POST",
      keepalive: true
    }).catch(() => {});
  }, [id]);

  return null;
}
