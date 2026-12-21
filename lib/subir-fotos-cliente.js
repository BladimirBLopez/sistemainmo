import { comprimirFoto } from "@/lib/fotos/comprimir";

// Sube fotos una por una: comprime, envía ambiente y se detiene en el primer error.
// archivos: File[] o [{ archivo, ambiente }]
// opciones: { modo: "admin" | "agente" | "propietario", ambiente, alProgreso({ actual, total }) }
const RUTAS = {
  admin: "/api/admin/upload",
  agente: "/api/agente/upload",
  propietario: "/api/cliente/fotos"
};

export async function subirFotosPropiedad(propiedadId, archivos, opciones = {}) {
  const { modo = "admin", ambiente = "otros", alProgreso } = opciones;
  const lista = Array.from(archivos || []);
  const pendientes = [];
  const subidas = [];
  let exitos = 0;
  let error = "";

  for (let indice = 0; indice < lista.length; indice++) {
    const item = lista[indice];
    const archivo = item?.archivo instanceof Blob ? item.archivo : item;
    const amb = item?.ambiente || ambiente;
    alProgreso?.({ actual: indice + 1, total: lista.length });

    try {
      const listo = await comprimirFoto(archivo);
      const datos = new FormData();
      datos.append("imagen", listo);
      datos.append("propiedad_id", String(propiedadId));
      datos.append("ambiente", amb);

      const respuesta = await fetch(RUTAS[modo] || RUTAS.admin, {
        method: "POST",
        body: datos
      });
      const resultado = await respuesta.json().catch(() => ({}));

      if (!respuesta.ok || resultado.ok !== true) {
        throw new Error(resultado.error || "Error al subir fotografía");
      }
      exitos++;
      subidas.push(resultado);
    } catch (fallo) {
      error = fallo instanceof Error ? fallo.message : "Error al subir fotografía";
      pendientes.push(...lista.slice(indice));
      break;
    }
  }

  return { exitos, pendientes, subidas, error };
}
