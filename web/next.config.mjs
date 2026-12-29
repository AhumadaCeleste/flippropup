/** @type {import('next').NextConfig} */
const nextConfig = {
  // Archivos que el informe en PDF lee del disco: hay que subirlos junto con la función.
  outputFileTracingIncludes: {
    "/informe/pdf": ["./lib/informe/recursos/*", "./public/fondo-app.jpg"],
  },
};
export default nextConfig;
