"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { awardStamps, lookupCard, redeemReward } from "@/lib/actions/manage";
import { parseLoyaltyCode, stampsForPurchase } from "@/lib/rules.mjs";

type Lookup = {
  customer_name: string;
  public_code: string;
  stamp_balance: number;
  campaign: null | {
    id: number;
    title: string;
    is_example: boolean;
    stamps_required: number;
    min_purchase: number;
    stamps_per_qualifying: number;
    max_stamps_per_transaction: number;
    award_mode: string;
    reward_title: string;
    eligible_category_ids: number[];
  };
  open_rewards: { id: number; title: string; status: string }[];
};

type Category = { id: number; name: string };

export function StampScanner({ categories }: { categories: Category[] }) {
  const regionId = "buxur-scanner";
  const scannerRef = useRef<{ stop: () => Promise<void>; getRunningTrackCameraCapabilities: () => { torchFeature: () => { isSupported: () => boolean; apply: (value: boolean) => Promise<void> } } } | null>(null);
  const scanRef = useRef<(value: string) => void>(() => undefined);
  const [manual, setManual] = useState("");
  const [customer, setCustomer] = useState<Lookup | null>(null);
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [categoryId, setCategoryId] = useState<number | "">("");
  const [message, setMessage] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [torch, setTorch] = useState(false);
  const [torchReady, setTorchReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [rewardToken, setRewardToken] = useState<string | null>(null);
  const idempotency = useRef(crypto.randomUUID());

  const onScan = useCallback(async (raw: string) => {
    const parsed = parseLoyaltyCode(raw);
    if (!parsed || pending) return;
    setMessage(null);
    setOk(null);
    if (parsed.kind === "reward") {
      setRewardToken(parsed.value);
      setCustomer(null);
      return;
    }
    setRewardToken(null);
    setPending(true);
    const result = await lookupCard(parsed.value);
    setPending(false);
    if (!result.ok) {
      setCustomer(null);
      setMessage(result.error);
      return;
    }
    setCustomer(result.data as Lookup);
    idempotency.current = crypto.randomUUID();
  }, [pending]);

  useEffect(() => {
    scanRef.current = onScan;
  });

  useEffect(() => {
    let stopped = false;
    async function start() {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        const scanner = new Html5Qrcode(regionId);
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: "environment" },
          { fps: 8, qrbox: { width: 220, height: 220 } },
          (text) => { void scanRef.current(text); },
          () => undefined,
        );
        if (stopped) {
          await scanner.stop();
          return;
        }
        const feature = scanner.getRunningTrackCameraCapabilities().torchFeature();
        setTorchReady(feature.isSupported());
      } catch {
        setCameraError("Kamera açılmadı. Kodu əl ilə yazın.");
      }
    }
    void start();
    return () => {
      stopped = true;
      void scannerRef.current?.stop().catch(() => undefined);
    };
  }, []);

  const preview = customer?.campaign
    ? stampsForPurchase(Number(amount), { ...customer.campaign, is_active: true })
    : null;

  async function award() {
    if (!customer) return;
    setPending(true);
    setOk(null);
    const result = await awardStamps({
      code: customer.public_code,
      amount: Number(amount),
      purchaseRef: reference,
      idempotencyKey: idempotency.current,
      categoryId: categoryId === "" ? null : categoryId,
    });
    setPending(false);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    const data = result.data as { stamp_balance: number; stamps: number; replayed: boolean };
    setOk(data.replayed ? `Bu əməliyyat artıq yazılıb. Balans: ${data.stamp_balance}` : `Ştamp vuruldu: +${data.stamps}. Balans: ${data.stamp_balance}`);
    setMessage(null);
    const refreshed = await lookupCard(customer.public_code);
    if (refreshed.ok) setCustomer(refreshed.data as Lookup);
  }

  async function redeem() {
    if (!rewardToken) return;
    setPending(true);
    const result = await redeemReward({ token: rewardToken, idempotencyKey: idempotency.current });
    setPending(false);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    const data = result.data as { title?: string; replayed: boolean };
    setOk(data.replayed ? "Bu istifadə artıq təsdiqlənib." : `Mükafat istifadə olundu${data.title ? `: ${data.title}` : ""}.`);
    setRewardToken(null);
    idempotency.current = crypto.randomUUID();
  }

  async function toggleTorch() {
    const feature = scannerRef.current?.getRunningTrackCameraCapabilities().torchFeature();
    if (!feature?.isSupported()) return;
    const next = !torch;
    await feature.apply(next);
    setTorch(next);
  }

  function reset() {
    setCustomer(null);
    setRewardToken(null);
    setAmount("");
    setReference("");
    setOk(null);
    setMessage(null);
    setManual("");
    idempotency.current = crypto.randomUUID();
  }

  return (
    <div className="grid gap-4">
      <div id={regionId} className="overflow-hidden rounded-2xl bg-black" />
      {cameraError ? <p className="text-sm">{cameraError}</p> : <p className="text-sm text-muted">Müştərinin kart və ya mükafat QR kodunu kameraya tutun.</p>}
      {torchReady ? <button className="btn" type="button" onClick={() => void toggleTorch()}>{torch ? "Fənəri söndür" : "Fənər"}</button> : null}
      <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void onScan(manual.startsWith("buxur:") ? manual : `buxur:card:${manual.trim()}`); }}>
        <label className="sr-only" htmlFor="manual-code">Kart kodu</label>
        <input id="manual-code" className="field" placeholder="Kart kodu" value={manual} onChange={(event) => setManual(event.target.value)} />
        <button className="btn btn-brand" type="submit">Tap</button>
      </form>
      {message ? <p className="text-sm text-brand" role="alert">{message}</p> : null}
      {ok ? <p className="card p-3 font-medium" role="status">{ok}</p> : null}
      {rewardToken ? (
        <div className="card grid gap-3 p-4">
          <p>Mükafat kodu oxundu.</p>
          <button className="btn btn-brand" type="button" disabled={pending} onClick={() => void redeem()}>Mükafatı təsdiqlə</button>
        </div>
      ) : null}
      {customer ? (
        <div className="card grid gap-3 p-4">
          <h2 className="text-xl">{customer.customer_name}</h2>
          <p>Balans: {customer.stamp_balance}</p>
          {customer.campaign ? (
            <>
              <p className="text-sm">{customer.campaign.title}{customer.campaign.is_example ? " · NÜMUNƏ" : ""}</p>
              <p className="text-sm">{customer.campaign.stamps_required} ştamp → {customer.campaign.reward_title}</p>
              <label className="text-sm">Məbləğ, AZN
                <input className="field mt-1" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
              </label>
              <label className="text-sm">Çek / referans
                <input className="field mt-1" value={reference} onChange={(event) => setReference(event.target.value)} />
              </label>
              {customer.campaign.eligible_category_ids.length > 0 ? (
                <label className="text-sm">Kateqoriya
                  <select className="field mt-1" value={categoryId} onChange={(event) => setCategoryId(event.target.value ? Number(event.target.value) : "")}>
                    <option value="">Seçin</option>
                    {categories.filter((item) => customer.campaign?.eligible_category_ids.includes(item.id)).map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                </label>
              ) : null}
              <p className="text-sm">{preview?.ok ? `Ştamp: ${preview.stamps}` : preview ? "Şərt ödənmir" : ""}</p>
              <button className="btn btn-brand min-h-14 text-base" type="button" disabled={pending} onClick={() => void award()}>Ştamp vur</button>
            </>
          ) : <p>Aktiv kampaniya yoxdur. Ştamp yazılmayacaq.</p>}
          {customer.open_rewards.length > 0 ? (
            <ul className="text-sm">{customer.open_rewards.map((item) => <li key={item.id}>{item.title} · {item.status}</li>)}</ul>
          ) : null}
          <button className="btn" type="button" onClick={reset}>Növbəti müştəri</button>
        </div>
      ) : null}
    </div>
  );
}
