/** @type {import('next').NextConfig} */
const cloudName = process.env.CLOUDINARY_CLOUD_NAME;

const nextConfig = {
  // Inversionistas solo por invitacion: la pagina publica se retiro.
  async redirects() {
    return [{ source: "/invertir", destination: "/", permanent: true }];
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" }
        ]
      },
      {
        source: "/:ruta(acceso|recuperar-contrasena)",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" }
        ]
      }
    ];
  },
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: {
    "/api/admin/reportes": ["./node_modules/pdfkit/js/data/**/*"],
    "/api/admin/contratos/[[]id[]]/pdf": ["./node_modules/pdfkit/js/standard-fonts/**/*", "./node_modules/pdfkit/js/data/**/*"],
    "/api/admin/propiedades/[[]id[]]/ficha": ["./lib/fuentes/**/*", "./node_modules/pdfkit/js/standard-fonts/**/*", "./node_modules/pdfkit/js/data/**/*"],
    "/api/admin/propiedades/[[]id[]]/diseno": ["./lib/fuentes/**/*"],
    "/api/agente/propiedades/[[]id[]]/ficha": ["./lib/fuentes/**/*", "./node_modules/pdfkit/js/standard-fonts/**/*", "./node_modules/pdfkit/js/data/**/*"],
    "/api/agente/propiedades/[[]id[]]/diseno": ["./lib/fuentes/**/*"]
  },
  images: {
    remotePatterns: cloudName
      ? [
          {
            protocol: "https",
            hostname: "res.cloudinary.com",
            pathname: `/${cloudName}/image/upload/**`
          }
        ]
      : []
  }
};

module.exports = nextConfig;
