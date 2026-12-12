import { redirect, notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function DetallePropiedad({ params }) {
  const { id } = await params;

  if (!/^[1-9]\d*$/.test(id)) {
    notFound();
  }

  redirect(`/admin/propiedades?ficha=${id}`);
}
