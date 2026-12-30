import type { InviteRole } from '../models/invitation.js';
import type { EmailMessage } from './mailer.js';

const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const ROLE_LABELS: Record<InviteRole, string> = {
  admin: 'Admin',
  member: 'Member',
};

function renderLayout(input: {
  appPublicUrl: string;
  title: string;
  preheader: string;
  bodyHtml: string;
  ctaLabel: string;
  ctaUrl: string;
  footerNote: string;
}): string {
  const logoUrl = `${input.appPublicUrl}/brand/bizzlab-logo.png`;
  const safeUrl = escapeHtml(input.ctaUrl);

  return `<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(input.title)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f7f8fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#141a2a;">
    <span style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(input.preheader)}</span>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f7f8fb;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#ffffff;border:1px solid #e4e7ee;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="padding:24px 28px 16px;border-bottom:1px solid #e4e7ee;">
                <table role="presentation" cellspacing="0" cellpadding="0">
                  <tr>
                    <td style="vertical-align:middle;padding-right:10px;">
                      <img src="${escapeHtml(logoUrl)}" alt="BizzLab CRM" width="28" height="28" style="display:block;border:0;width:28px;height:28px;" />
                    </td>
                    <td style="vertical-align:middle;font-size:16px;font-weight:700;color:#141a2a;letter-spacing:-0.01em;">
                      BizzLab CRM
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#141a2a;">${escapeHtml(input.title)}</h1>
                ${input.bodyHtml}
                <table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0;">
                  <tr>
                    <td style="border-radius:8px;background-color:#4338ca;">
                      <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 22px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">
                        ${escapeHtml(input.ctaLabel)}
                      </a>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#5b6478;">
                  Jika tombol di atas tidak berfungsi, salin dan buka tautan berikut di browser Anda:
                </p>
                <p style="margin:0;font-size:12px;line-height:1.5;word-break:break-all;color:#4338ca;">
                  ${safeUrl}
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 28px;background-color:#f7f8fb;border-top:1px solid #e4e7ee;font-size:12px;line-height:1.5;color:#5b6478;">
                ${escapeHtml(input.footerNote)}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildVerifyEmailMessage(input: {
  to: string;
  name: string;
  verifyUrl: string;
  ttlMinutes: number;
  appPublicUrl: string;
}): EmailMessage {
  const safeName = escapeHtml(input.name);
  const subject = 'Verifikasi alamat email Anda — BizzLab CRM';

  const html = renderLayout({
    appPublicUrl: input.appPublicUrl,
    title: 'Verifikasi email Anda',
    preheader: 'Selesaikan pendaftaran akun BizzLab CRM Anda.',
    bodyHtml: `
      <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#141a2a;">Halo ${safeName},</p>
      <p style="margin:0;font-size:14px;line-height:1.6;color:#5b6478;">
        Terima kasih telah mendaftar di BizzLab CRM. Klik tombol di bawah ini untuk memverifikasi alamat email Anda agar bisa masuk ke akun. Tautan ini berlaku selama <strong>${input.ttlMinutes} menit</strong>.
      </p>
    `,
    ctaLabel: 'Verifikasi Email',
    ctaUrl: input.verifyUrl,
    footerNote:
      'Jika Anda tidak merasa mendaftar di BizzLab CRM, Anda dapat mengabaikan email ini dengan aman.',
  });

  const text = [
    `Halo ${input.name},`,
    '',
    'Terima kasih telah mendaftar di BizzLab CRM.',
    `Buka tautan berikut untuk memverifikasi alamat email Anda (berlaku ${input.ttlMinutes} menit):`,
    input.verifyUrl,
    '',
    'Jika Anda tidak merasa mendaftar, abaikan email ini.',
  ].join('\n');

  return { to: input.to, subject, html, text };
}

export function buildPasswordResetMessage(input: {
  to: string;
  name: string;
  resetUrl: string;
  ttlMinutes: number;
  appPublicUrl: string;
}): EmailMessage {
  const safeName = escapeHtml(input.name);
  const subject = 'Reset password akun Anda — BizzLab CRM';

  const html = renderLayout({
    appPublicUrl: input.appPublicUrl,
    title: 'Permintaan reset password',
    preheader: 'Gunakan tautan ini untuk membuat password baru di BizzLab CRM.',
    bodyHtml: `
      <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#141a2a;">Halo ${safeName},</p>
      <p style="margin:0;font-size:14px;line-height:1.6;color:#5b6478;">
        Kami menerima permintaan untuk mengatur ulang password akun BizzLab CRM Anda. Klik tombol di bawah ini untuk membuat password baru. Tautan ini berlaku selama <strong>${input.ttlMinutes} menit</strong> dan hanya dapat digunakan satu kali.
      </p>
    `,
    ctaLabel: 'Atur Ulang Password',
    ctaUrl: input.resetUrl,
    footerNote:
      'Jika Anda tidak meminta reset password, abaikan email ini. Password akun Anda tidak akan berubah.',
  });

  const text = [
    `Halo ${input.name},`,
    '',
    'Kami menerima permintaan untuk mengatur ulang password akun BizzLab CRM Anda.',
    `Buka tautan berikut untuk membuat password baru (berlaku ${input.ttlMinutes} menit):`,
    input.resetUrl,
    '',
    'Jika Anda tidak meminta reset password, abaikan email ini.',
  ].join('\n');

  return { to: input.to, subject, html, text };
}

export function buildPasswordChangedMessage(input: {
  to: string;
  name: string;
  appPublicUrl: string;
}): EmailMessage {
  const safeName = escapeHtml(input.name);
  const subject = 'Password akun Anda telah diubah — BizzLab CRM';
  const resetUrl = `${input.appPublicUrl}/forgot-password`;

  const html = renderLayout({
    appPublicUrl: input.appPublicUrl,
    title: 'Password akun Anda diperbarui',
    preheader: 'Notifikasi keamanan: password akun BizzLab CRM Anda baru saja diubah.',
    bodyHtml: `
      <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#141a2a;">Halo ${safeName},</p>
      <p style="margin:0;font-size:14px;line-height:1.6;color:#5b6478;">
        Password akun BizzLab CRM Anda baru saja berhasil diubah dan semua sesi di perangkat lain telah dikeluarkan. Jika Anda yang melakukan perubahan ini, Anda tidak perlu melakukan tindakan apa pun.
      </p>
    `,
    ctaLabel: 'Amankan Akun (Reset Password)',
    ctaUrl: resetUrl,
    footerNote:
      'Jika Anda tidak merasa mengubah password, segera klik tombol di atas untuk mengatur ulang password akun Anda.',
  });

  const text = [
    `Halo ${input.name},`,
    '',
    'Password akun BizzLab CRM Anda baru saja berhasil diubah dan semua sesi di perangkat lain telah dikeluarkan.',
    'Jika Anda tidak merasa melakukan perubahan ini, segera atur ulang password Anda melalui tautan berikut:',
    resetUrl,
  ].join('\n');

  return { to: input.to, subject, html, text };
}

export function buildWorkspaceInviteMessage(input: {
  to: string;
  workspaceName: string;
  inviterName: string;
  role: InviteRole;
  inviteUrl: string;
  expiresDays: number;
  appPublicUrl: string;
}): EmailMessage {
  const safeWorkspace = escapeHtml(input.workspaceName);
  const safeInviter = escapeHtml(input.inviterName);
  const roleLabel = ROLE_LABELS[input.role];
  const subject = `Undangan bergabung ke workspace ${input.workspaceName} — BizzLab CRM`;

  const html = renderLayout({
    appPublicUrl: input.appPublicUrl,
    title: `Anda diundang ke ${input.workspaceName}`,
    preheader: `${input.inviterName} mengundang Anda bergabung sebagai ${roleLabel} di BizzLab CRM.`,
    bodyHtml: `
      <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#141a2a;">Halo,</p>
      <p style="margin:0;font-size:14px;line-height:1.6;color:#5b6478;">
        <strong>${safeInviter}</strong> mengundang Anda untuk bergabung ke workspace <strong>${safeWorkspace}</strong> di BizzLab CRM sebagai <strong>${escapeHtml(roleLabel)}</strong>. Tautan undangan ini berlaku selama <strong>${input.expiresDays} hari</strong>.
      </p>
    `,
    ctaLabel: 'Terima Undangan',
    ctaUrl: input.inviteUrl,
    footerNote:
      'Jika Anda belum memiliki akun BizzLab CRM, silakan daftar terlebih dahulu menggunakan alamat email yang sama sebelum menerima undangan.',
  });

  const text = [
    'Halo,',
    '',
    `${input.inviterName} mengundang Anda bergabung ke workspace "${input.workspaceName}" di BizzLab CRM sebagai ${roleLabel}.`,
    `Buka tautan berikut untuk menerima undangan (berlaku ${input.expiresDays} hari):`,
    input.inviteUrl,
    '',
    'Jika Anda belum memiliki akun, silakan daftar menggunakan email yang sama terlebih dahulu.',
  ].join('\n');

  return { to: input.to, subject, html, text };
}
