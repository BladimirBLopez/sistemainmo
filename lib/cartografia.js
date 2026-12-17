import * as maplibregl from "maplibre-gl";

let workerConfigurado = false;

export function configurarCartografia() {
  if (typeof window === "undefined") return;

  if (!workerConfigurado) {
    maplibregl.setWorkerUrl(
      new URL(
        "maplibre-gl/dist/maplibre-gl-worker.mjs",
        import.meta.url
      ).href
    );

    workerConfigurado = true;
  }
}

export { maplibregl };

export const CLAVE_MAPTILER =
  process.env.NEXT_PUBLIC_MAPTILER_KEY;

export const CENTRO_BOLIVIA_MARKET =
  Object.freeze([-63.1821, -17.7833]);

export const ESTILOS_MAPA = Object.freeze({
  calles: "streets-v2",
  satelite: "satellite",
  hibrido: "hybrid"
});

export function estiloMapa(tipo = "calles") {
  if (!CLAVE_MAPTILER) {
    throw new Error("Cartografia no configurada");
  }

  const estilo = ESTILOS_MAPA[tipo];

  if (!estilo) {
    throw new Error("Estilo cartografico invalido");
  }

  return `https://api.maptiler.com/maps/${estilo}/style.json?key=${encodeURIComponent(CLAVE_MAPTILER)}`;
}

export function coordenadasValidas(lat, lng) {
  return Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180;
}
