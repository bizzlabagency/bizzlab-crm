import { Link } from 'react-router';

function Message({ title }: { title: string }) {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <h1 className="text-xl font-semibold">{title}</h1>
        <Link to="/" className="mt-4 inline-block text-primary underline">
          Kembali ke beranda
        </Link>
      </div>
    </main>
  );
}

export function NotFoundPage() {
  return <Message title="Halaman tidak ditemukan" />;
}

export function RouteErrorPage() {
  return <Message title="Terjadi kesalahan saat memuat halaman" />;
}