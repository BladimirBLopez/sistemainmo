import NoEncontrado from "@/components/NoEncontrado";

export const metadata = { title: "Página no encontrada", robots: { index: false } };

export default function NotFound() {
  return (
    <main className="bg-lienzo">
      <NoEncontrado alto="min-h-dvh" />
    </main>
  );
}
