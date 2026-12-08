import type { Metadata } from "next";
import QRCode from "qrcode";
import { isLocalSite, siteUrl } from "@/lib/env";

export const metadata: Metadata = { title: "QR", robots: { index: false, follow: false } };

export default async function QrPage() {
  const site = siteUrl();
  const printable = Boolean(site && !isLocalSite(site));
  const target = printable && site ? `${site}/menyu` : "";
  const image = target ? await QRCode.toDataURL(target, { margin: 1, width: 480, color: { dark: "#2b1d12", light: "#f6ead8" } }) : "";
  return (
    <div className="guest px-4 py-8 text-center">
      <h1 className="text-3xl">BUXUR LOUNGE</h1>
      {printable ? (
        <>
          <img src={image} alt="Menyu QR" className="mx-auto mt-6 w-64" />
          <p className="mt-4 text-sm">{target}</p>
          <p className="mt-2 text-sm text-muted">Bu kodu masa üçün çap edin. O, menyu səhifəsinə açılır.</p>
        </>
      ) : (
        <p className="mt-6 text-sm">Çap QR-ı üçün NEXT_PUBLIC_SITE_URL production ünvanı olmalıdır. Localhost kodu çap olunmur.</p>
      )}
    </div>
  );
}
