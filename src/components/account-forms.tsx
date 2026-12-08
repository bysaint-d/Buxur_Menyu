"use client";

import { useState } from "react";
import { ensureCustomerProfile, requestPasswordReset, requestRedemption, signIn, signInWithGoogle, signUpCustomer, updateProfile } from "@/lib/actions/guest";
import { useSite } from "@/components/site";

export function AuthForms() {
  const site = useSite();
  const [mode, setMode] = useState<"register" | "login">("register");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [visible, setVisible] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setMessage(null);
    const result = mode === "register"
      ? await signUpCustomer({
          name: String(form.get("name") ?? ""),
          phone: String(form.get("phone") ?? ""),
          email: String(form.get("email") ?? ""),
          password: String(form.get("password") ?? ""),
          confirm: String(form.get("confirm") ?? ""),
          accepted: form.get("accepted") === "on",
        })
      : await signIn({
          email: String(form.get("email") ?? ""),
          password: String(form.get("password") ?? ""),
          next: "/hesab",
        });
    setPending(false);
    if (!result) return;
    if (!result.ok) setMessage(result.error);
    else if ("message" in result && result.message) setMessage(result.message);
  }

  return (
    <form className="grid gap-3" onSubmit={submit}>
      <p className="text-sm text-muted">{site.t("otp_note")}</p>
      <div className="flex gap-2">
        <button className={`btn ${mode === "register" ? "btn-brand" : "card"}`} type="button" onClick={() => setMode("register")}>{site.t("register")}</button>
        <button className={`btn ${mode === "login" ? "btn-brand" : "card"}`} type="button" onClick={() => setMode("login")}>{site.t("login")}</button>
      </div>
      {mode === "register" ? <label className="text-sm">{site.t("name")}<input className="field mt-1" name="name" required minLength={2} autoComplete="name" /></label> : null}
      {mode === "register" ? <label className="text-sm">{site.t("phone")}<input className="field mt-1" name="phone" required inputMode="tel" autoComplete="tel" /></label> : null}
      <label className="text-sm">{site.t("email")}<input className="field mt-1" name="email" type="email" required autoComplete="email" /></label>
      <label className="text-sm">{site.t("password")}<input className="field mt-1" name="password" type={visible ? "text" : "password"} required minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
      {mode === "register" ? <label className="text-sm">{site.t("password_again")}<input className="field mt-1" name="confirm" type={visible ? "text" : "password"} required minLength={8} autoComplete="new-password" /></label> : null}
      <button className="min-h-11 text-left text-sm text-muted" type="button" onClick={() => setVisible((value) => !value)}>{visible ? site.t("hide_password") : site.t("show_password")}</button>
      {mode === "register" ? <label className="flex items-start gap-2 text-sm"><input className="mt-1" name="accepted" type="checkbox" required />{site.t("terms")}</label> : null}
      {message ? <p className="text-sm text-brand" role="status">{message}</p> : null}
      <button className="btn btn-brand" disabled={pending} type="submit">{pending ? site.t("loading") : mode === "register" ? site.t("register") : site.t("login")}</button>
      {mode === "login" ? (
        <button className="min-h-11 text-left text-sm text-muted" type="button" onClick={async (event) => {
          const email = String(new FormData(event.currentTarget.form as HTMLFormElement).get("email") ?? "");
          const result = await requestPasswordReset(email);
          setMessage(result.ok ? result.message : result.error);
        }}>{site.t("reset")}</button>
      ) : null}
      <button className="btn w-full border border-line bg-white/60" type="button" onClick={async () => {
        setPending(true); setMessage(null);
        const result = await signInWithGoogle();
        if (result && !result.ok) { setMessage(result.error); setPending(false); }
      }}>Google ilə davam et</button>
    </form>
  );
}

export function CustomerSetupForm({ initialName = "" }: { initialName?: string }) {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return <form className="grid gap-3" onSubmit={async (event) => {
    event.preventDefault(); setPending(true); setMessage(null);
    const form = new FormData(event.currentTarget);
    const result = await ensureCustomerProfile({ name: String(form.get("name") ?? ""), phone: String(form.get("phone") ?? "") });
    if (result && !result.ok) { setMessage(result.error); setPending(false); }
  }}>
    <h2 className="font-serif text-2xl">Kartınızı yaradaq</h2>
    <p className="text-sm text-muted">Ad və telefon nömrənizi qeyd edin; loyallıq kartı hesabınıza bağlanacaq.</p>
    <label className="text-sm">Adınız<input className="field mt-1" name="name" minLength={2} maxLength={80} defaultValue={initialName} required /></label>
    <label className="text-sm">Telefon<input className="field mt-1" name="phone" type="tel" inputMode="tel" autoComplete="tel" required /></label>
    {message ? <p className="text-sm text-brand" role="alert">{message}</p> : null}
    <button className="btn btn-brand" type="submit" disabled={pending}>{pending ? "Yoxlanılır…" : "Kartımı yarat"}</button>
  </form>;
}

export function ProfileForm({ name, phone }: { name: string; phone: string }) {
  const site = useSite();
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await updateProfile({ name: String(form.get("name")), phone: String(form.get("phone")) });
    setMessage(result.ok ? (site.lang === "az" ? "Saxlanıldı." : "Saved.") : result.error);
  }

  return (
    <form className="grid gap-3" onSubmit={submit}>
      <label className="text-sm">{site.t("name")}<input className="field mt-1" name="name" defaultValue={name} required /></label>
      <label className="text-sm">{site.t("phone")}<input className="field mt-1" name="phone" defaultValue={phone} required /></label>
      {message ? <p className="text-sm" role="status">{message}</p> : null}
      <button className="btn" type="submit">{site.t("save")}</button>
    </form>
  );
}

export function RedeemButton({ rewardId }: { rewardId: number }) {
  const site = useSite();
  const [token, setToken] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function redeem() {
    const result = await requestRedemption(rewardId);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setToken(result.data.token);
    setMessage(null);
  }

  return (
    <div className="mt-2">
      <button className="btn btn-brand" type="button" onClick={redeem}>{site.t("redeem")}</button>
      {token ? <p className="mt-2 break-all text-xs">buxur:reward:{token}</p> : null}
      {message ? <p className="mt-2 text-sm text-brand" role="alert">{message}</p> : null}
    </div>
  );
}
