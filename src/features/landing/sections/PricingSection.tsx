import { ArrowRight, Check, Sparkles } from 'lucide-react';
import { Link } from 'react-router';

const FREE_FEATURES = [
  '1 Workspace Free milik sendiri',
  'Jumlah prospek, proyek, dan pembayaran tidak dibatasi',
  'Dashboard BI, Export CSV, dan cetak kwitansi pembayaran',
  'Ubah nama pipeline & kategori bebas + hingga 5 item kustom per jenis',
  'Tetap bisa bergabung sebagai Admin/Member di Workspace Pro tim lain',
  'Tema tampilan Default (Light)',
] as const;

const PRO_FEATURES = [
  'Workspace tak terbatas milik sendiri (otomatis Workspace Pro)',
  'Undang & kelola Admin serta Member tanpa biaya tambahan per kursi',
  'Kelola pipeline, status proyek, dan kategori kustom penuh',
  'Semua fitur CRM, Proyek, Keuangan, BI Dashboard & Export tanpa batas',
  'Pilihan tema tampilan Default, Dark Mode, Pro & tema eksklusif mendatang',
  'Prioritas dukungan aktivasi & pembaruan fitur',
] as const;

export function PricingSection() {
  return (
    <section id="harga" className="border-t border-border/80 bg-surface py-20 sm:py-24">
      <div className="mx-auto max-w-[1100px] px-5 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary-soft px-3.5 py-1 text-xs font-semibold text-primary">
            <Sparkles size={13} aria-hidden="true" />
            <span>Harga transparan tanpa biaya per kursi</span>
          </p>
          <h2 className="landing-display mt-4 text-3xl font-bold tracking-tight text-text sm:text-4xl">
            Mulai gratis, upgrade saat tim mulai tumbuh.
          </h2>
          <p className="mt-3 text-base text-muted">
            Satu paket Pro per akun langsung membuka multi-workspace dan kolaborasi tim
            tanpa tagihan dikali jumlah anggota.
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col rounded-2xl border border-border bg-canvas/50 p-7 sm:p-8">
            <div>
              <h3 className="landing-display text-xl font-bold text-text">Free Plan</h3>
              <p className="mt-1.5 text-sm text-muted">
                Ideal untuk freelancer, konsultan independen, dan uji coba alur kerja penuh.
              </p>
              <div className="mt-6 flex items-baseline gap-1.5">
                <span className="landing-display text-4xl font-extrabold tracking-tight text-text">
                  Rp0
                </span>
                <span className="text-sm text-muted">/ selamanya</span>
              </div>
            </div>

            <ul className="mt-7 flex-1 space-y-3 text-sm text-text">
              {FREE_FEATURES.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check
                    size={16}
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-primary"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <Link
              to="/register"
              className="mt-8 inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-5 text-sm font-semibold text-text transition-colors hover:bg-canvas"
            >
              <span>Mulai gratis sekarang</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <div className="relative flex flex-col rounded-2xl border-2 border-primary bg-surface p-7 shadow-[0_14px_38px_rgba(67,56,202,0.10)] sm:p-8">
            <span className="absolute -top-3 right-6 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-on-primary shadow-sm">
              Untuk Tim &amp; Agency
            </span>

            <div>
              <h3 className="landing-display text-xl font-bold text-text">Pro Plan</h3>
              <p className="mt-1.5 text-sm text-muted">
                Untuk agency, studio, dan bisnis yang mengelola banyak klien &amp; anggota tim.
              </p>
              <div className="mt-6 flex items-baseline gap-1.5">
                <span className="landing-display text-4xl font-extrabold tracking-tight text-text">
                  Rp149.000
                </span>
                <span className="text-sm text-muted">/ bulan per akun</span>
              </div>
            </div>

            <ul className="mt-7 flex-1 space-y-3 text-sm text-text">
              {PRO_FEATURES.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check
                    size={16}
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-primary"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <Link
              to="/register"
              className="mt-8 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-on-primary shadow-[0_4px_14px_rgba(67,56,202,0.24)] transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-primary-hover"
            >
              <span>Daftar &amp; Upgrade ke Pro</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
