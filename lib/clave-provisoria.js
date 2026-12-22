// Contraseña provisoria fácil de dictar o copiar: tres palabras y un
// número, por ejemplo "Lago-Monte-Sol-4821" (más de 15 caracteres).
// Se genera en el navegador del administrador con números aleatorios
// seguros; la persona la cambia al entrar por primera vez.
const PALABRAS = [
  "Arbol", "Barco", "Cielo", "Dulce", "Fuego", "Grano", "Huerto", "Isla", "Jardin", "Lago",
  "Luna", "Mango", "Monte", "Nube", "Oro", "Palma", "Perla", "Piedra", "Plaza", "Puente",
  "Rio", "Roca", "Ruta", "Selva", "Sol", "Tierra", "Torre", "Trigo", "Valle", "Verde",
  "Viento", "Yuca", "Cedro", "Coral", "Cumbre", "Duna", "Faro", "Lomas", "Nogal", "Pampa"
];

function aleatorio(max) {
  const n = new Uint32Array(1);
  crypto.getRandomValues(n);
  return n[0] % max;
}

export function generarClaveProvisoria() {
  const palabras = Array.from({ length: 3 }, () => PALABRAS[aleatorio(PALABRAS.length)]);
  const numero = String(1000 + aleatorio(9000));
  return [...palabras, numero].join("-");
}
