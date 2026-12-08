import type { Metadata } from "next";
import { BackHeader } from "@/components/back-header";
import { CancelReservation, ReserveForm } from "@/components/reserve-form";
import { defaultReservationSettings } from "@/lib/defaults";
import { loadPublic } from "@/lib/data";
import { translate } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Rezervasiya" };

export default async function ReservePage() {
  const pub = await loadPublic();
  const t = (key: Parameters<typeof translate>[1]) => translate(pub.lang, key, pub.pack);
  let settings = defaultReservationSettings;
  const supabase = await createClient();
  if (supabase && pub.ok && pub.source === "database") {
    const { data } = await supabase.from("v3_buxur_reservation_settings").select("*").eq("id", 1).maybeSingle();
    if (data) settings = { ...defaultReservationSettings, ...data, open_days: data.open_days ?? defaultReservationSettings.open_days };
  }
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 md:px-8">
      <BackHeader name={pub.settings.name} title={t("reserve_title")} />
      <div className="space-y-4 px-4 pt-4">
      <p className="text-sm text-muted">{settings.duration_minutes} · {settings.cancellation_hours}</p>
      <ReserveForm
        enabled={pub.settings.reservations_enabled && pub.ok}
        cancellationHours={settings.cancellation_hours}
        duration={settings.duration_minutes}
      />
      <CancelReservation />
      </div>
    </div>
  );
}
