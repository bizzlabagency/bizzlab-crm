import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Building2,
  Check,
  History,
  LockKeyhole,
  MailCheck,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

gsap.registerPlugin(ScrollTrigger);

interface SecurityWorkspaceSectionProps {
  reducedMotion: boolean;
}

const SAMPLE_WORKSPACES = [
  {
    id: 'karsa-digital',
    name: 'Karsa Digital',
    role: 'Owner',
    roleTone: 'bg-primary-soft text-primary',
    members: '8 anggota',
    permissions: [
      'Akses penuh ke prospek, proyek, dan pembayaran',
      'Mengatur anggota, peran, dan pengaturan workspace',
      'Mencatat, mengubah, dan mencetak dokumen tagihan',
    ],
    logs: [
      { action: 'Termin 2 dicatat · Rp36 jt', actor: 'Rina (Owner)', time: '10 mnt lalu' },
      { action: 'Undangan dikirim ke Dimas', actor: 'Rina (Owner)', time: '1 jam lalu' },
    ],
  },
  {
    id: 'karsa-advisory',
    name: 'Karsa Advisory',
    role: 'Admin',
    roleTone: 'bg-info-soft text-info',
    members: '5 anggota',
    permissions: [
      'Mengelola prospek, proyek, kategori, dan status',
      'Mencatat pembayaran serta mencetak kwitansi',
      'Mengundang anggota dan memantau laporan BI',
    ],
    logs: [
      { action: 'Prospek Won dikonversi ke proyek', actor: 'Andi (Admin)', time: '25 mnt lalu' },
      { action: 'Status proyek diubah ke Review', actor: 'Andi (Admin)', time: '3 jam lalu' },
    ],
  },
  {
    id: 'retainer-klien',
    name: 'Tim Retainer Klien',
    role: 'Member',
    roleTone: 'bg-surface-alt text-body',
    members: '4 anggota',
    permissions: [
      'Mengelola prospek dan catatan interaksi klien',
      'Memantau status proyek dan jadwal follow-up',
      'Akses baca untuk pembayaran demi menjaga kontrol keuangan',
    ],
    logs: [
      { action: 'Catatan rapat klien ditambahkan', actor: 'Sari (Member)', time: '40 mnt lalu' },
      { action: 'Follow-up dijadwalkan besok 10.00', actor: 'Sari (Member)', time: '2 jam lalu' },
    ],
  },
] as const;

const SECURITY_PILLARS = [
  {
    title: 'Pemisahan data antar workspace',
    description:
      'Setiap workspace memiliki ruang data tersendiri sehingga daftar klien, proyek, dan catatan pembayaran satu tim tidak bercampur dengan workspace lain.',
    icon: Building2,
  },
  {
    title: 'Pembagian peran Owner, Admin, dan Member',
    description:
      'Atur kewenangan setiap anggota tim secara jelas—mulai dari siapa yang dapat mencatat pembayaran hingga siapa yang boleh mengubah pengaturan workspace.',
    icon: UsersRound,
  },
  {
    title: 'Undangan anggota terkendali',
    description:
      'Anggota baru hanya dapat masuk melalui tautan undangan khusus yang dikirim oleh pengelola workspace, sehingga akses tim selalu berada dalam kendali Anda.',
    icon: MailCheck,
  },
  {
    title: 'Riwayat aktivitas dan kontrol sesi',
    description:
      'Perubahan penting pada prospek, proyek, dan pembayaran tersimpan rapi dalam riwayat aktivitas, didukung pengelolaan sesi masuk dan keluar akun yang tertib.',
    icon: History,
  },
] as const;

export function SecurityWorkspaceSection({
  reducedMotion,
}: SecurityWorkspaceSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [selectedId, setSelectedId] = useState<string>(SAMPLE_WORKSPACES[0].id);

  const currentWorkspace =
    SAMPLE_WORKSPACES.find((w) => w.id === selectedId) ?? SAMPLE_WORKSPACES[0];

  useEffect(() => {
    if (reducedMotion || !sectionRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from('[data-sec-head]', {
        y: 18,
        opacity: 0,
        duration: 0.6,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 80%',
          once: true,
        },
      });

      gsap.from('[data-sec-panel]', {
        y: 22,
        opacity: 0,
        duration: 0.65,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: '[data-sec-grid]',
          start: 'top 80%',
          once: true,
        },
      });

      gsap.from('[data-sec-pillar]', {
        y: 18,
        opacity: 0,
        duration: 0.55,
        stagger: 0.1,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '[data-sec-grid]',
          start: 'top 78%',
          once: true,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <section
      ref={sectionRef}
      id="keamanan"
      aria-labelledby="security-heading"
      className="py-20 sm:py-28 lg:py-32"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
        <div data-sec-head className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.08em] text-primary uppercase">
            Multi-Workspace &amp; Keamanan
          </p>
          <h2
            id="security-heading"
            className="landing-display mt-3 text-[clamp(1.75rem,3vw,2.65rem)] leading-[1.15] font-bold tracking-[-0.025em] text-text"
          >
            Terpisah rapi antar ruang kerja, terjaga sesuai peran tim.
          </h2>
          <p className="mt-4 text-base leading-[1.65] text-body">
            Baik Anda mengelola satu agency maupun beberapa unit konsultasi sekaligus,
            setiap tim bekerja di ruangnya sendiri dengan kontrol akses yang jelas.
          </p>
        </div>

        <div
          data-sec-grid
          className="mt-12 grid items-start gap-8 lg:grid-cols-12"
        >
          {/* Kiri: Interactive Multi-Workspace Mockup */}
          <div
            data-sec-panel
            className="landing-mockup-shadow overflow-hidden rounded-[22px] border border-border bg-surface lg:col-span-5"
          >
            <div className="flex items-center justify-between border-b border-border bg-canvas/85 px-5 py-3.5">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-text">
                <ShieldCheck size={15} className="text-primary" aria-hidden="true" />
                Simulasi Pindah Workspace
              </span>
              <span className="text-[11px] text-muted">Klik untuk coba</span>
            </div>

            <div className="p-5">
              {/* Switcher List */}
              <div
                role="radiogroup"
                aria-label="Pilih contoh workspace"
                className="space-y-2"
              >
                {SAMPLE_WORKSPACES.map((ws) => {
                  const isSelected = ws.id === currentWorkspace.id;
                  return (
                    <button
                      key={ws.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setSelectedId(ws.id)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                        isSelected
                          ? 'border-primary/40 bg-primary-soft/55 shadow-[0_2px_10px_rgba(65,50,205,0.08)]'
                          : 'border-border bg-surface hover:border-border-strong hover:bg-canvas/70'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-text">{ws.name}</p>
                        <p className="text-[11px] text-muted">{ws.members}</p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${ws.roleTone}`}
                      >
                        {ws.role}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Hak Akses Peran Aktif */}
              <div className="mt-5 rounded-xl border border-border bg-canvas/70 p-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-muted uppercase">
                    <LockKeyhole size={12} aria-hidden="true" />
                    Akses Peran {currentWorkspace.role}
                  </span>
                </div>
                <ul className="mt-3 space-y-2">
                  {currentWorkspace.permissions.map((perm) => (
                    <li
                      key={perm}
                      className="flex items-start gap-2 text-xs leading-[1.55] text-text"
                    >
                      <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                        <Check size={10} strokeWidth={3} aria-hidden="true" />
                      </span>
                      <span>{perm}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Riwayat Aktivitas Mini */}
              <div className="mt-4">
                <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">
                  Riwayat Aktivitas Workspace
                </p>
                <ul className="mt-2.5 space-y-2">
                  {currentWorkspace.logs.map((entry) => (
                    <li
                      key={entry.action}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-text">{entry.action}</p>
                        <p className="text-[10px] text-muted">{entry.actor}</p>
                      </div>
                      <span className="shrink-0 text-[10px] text-muted">
                        {entry.time}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Kanan: 4 Pilar Fitur Keamanan (Bahasa Bisnis Ringkas) */}
          <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">
            {SECURITY_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <article
                  key={pillar.title}
                  data-sec-pillar
                  className="landing-card-shadow landing-card-shadow-hover rounded-2xl border border-border bg-surface p-6"
                >
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <h3 className="landing-display mt-5 text-base font-semibold text-text">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-sm leading-[1.65] text-body">
                    {pillar.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
