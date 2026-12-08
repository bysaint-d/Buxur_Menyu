"use client";

import { useState } from "react";
import { cancelReservation, createReservation, listSlots } from "@/lib/actions/guest";
import { useSite } from "@/components/site";

export function ReserveForm({ enabled, cancellationHours, duration }: { enabled: boolean; cancellationHours: number; duration: number }) {
  const site = useSite();
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState<{ time: string; remaining: number }[]>([]);
  const [time, setTime] = useState("");
  const [guests, setGuests] = useState(2);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [key] = useState(() => crypto.randomUUID());

  async function load(nextDate: string) {
    setDate(nextDate);
    setTime("");
    setSlots([]);
    setMessage(null);
    if (!nextDate) return;
    setPending(true);
    const result = await listSlots(nextDate);
    setPending(false);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setSlots(result.slots);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    const result = await createReservation({ date, time, guests, customerName: name, phone, note, idempotencyKey: key });
    setPending(false);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    const data = result.data as { code: string; status: string };
    setDone(data.code);
  }

  if (!enabled) {
    return <p className="card p-4">{site.lang === "az" ? "Rezervasiya hazırda bağlıdır." : site.lang === "ru" ? "Бронирование сейчас закрыто." : "Reservations are currently closed."}</p>;
  }

  if (done) {
    return (
      <div className="card p-4">
        <p className="font-semibold">{site.t("reserve_ok")}</p>
        <p className="mt-2">{site.t("code")}: {done}</p>
        <p className="mt-2 text-sm text-muted">{site.t("no_notice")}</p>
        <p className="text-sm text-muted">{duration} dəq. · {cancellationHours} saat</p>
      </div>
    );
  }

  return (
    <form className="grid gap-3" onSubmit={submit}>
      <label className="text-sm">{site.t("date")}<input className="field mt-1" type="date" required value={date} onChange={(event) => load(event.target.value)} /></label>
      <div>
        <p className="text-sm">{site.t("time")}</p>
        {pending && slots.length === 0 ? <p className="mt-2 text-sm">{site.t("loading")}</p> : null}
        {date && !pending && slots.length === 0 ? <p className="mt-2 text-sm">{site.t("no_slots")}</p> : null}
        <div className="mt-2 grid gap-2">
          {slots.map((slot) => (
            <button key={slot.time} className={`flex min-h-14 w-full items-center justify-between rounded-xl border px-3.5 text-left ${time === slot.time ? "border-brand bg-soft" : "tile"}`} type="button" onClick={() => setTime(slot.time)}>
              <span className="font-medium">{slot.time}</span>
              <span className="text-sm tabular-nums text-muted">{slot.remaining}</span>
            </button>
          ))}
        </div>
      </div>
      <label className="text-sm">{site.t("guests")}<input className="field mt-1" type="number" min={1} max={100} required value={guests} onChange={(event) => setGuests(Number(event.target.value))} /></label>
      <label className="text-sm">{site.t("name")}<input className="field mt-1" required value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label className="text-sm">{site.t("phone")}<input className="field mt-1" required inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
      <label className="text-sm">{site.t("notes")}<textarea className="field mt-1 py-2" maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} /></label>
      <div className="card p-3 text-sm">
        <p>{site.t("review")}: {date || "—"} · {time || "—"} · {guests}</p>
      </div>
      {message ? <p className="text-sm text-brand" role="alert">{message}</p> : null}
      <button className="btn btn-brand" type="submit" disabled={pending || !time}>{pending ? site.t("loading") : site.t("submit_reserve")}</button>
      <p className="text-xs text-muted">{site.t("no_notice")}</p>
    </form>
  );
}

export function CancelReservation() {
  const site = useSite();
  const [code, setCode] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const result = await cancelReservation({ code, phone });
    if (!result.ok) {
      setOk(false);
      setMessage(result.error);
      return;
    }
    setOk(true);
    setMessage(site.lang === "az" ? "Rezervasiya ləğv olundu." : "Cancelled.");
  }

  return (
    <form className="card grid gap-3 p-4" onSubmit={submit}>
      <h2 className="text-lg">{site.t("cancel_reserve")}</h2>
      <label className="text-sm">{site.t("cancel_code")}<input className="field mt-1" required value={code} onChange={(event) => setCode(event.target.value)} /></label>
      <label className="text-sm">{site.t("phone")}<input className="field mt-1" required value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
      {message ? <p className={`text-sm ${ok ? "" : "text-brand"}`} role="status">{message}</p> : null}
      <button className="btn" type="submit">{site.t("cancel_reserve")}</button>
    </form>
  );
}
