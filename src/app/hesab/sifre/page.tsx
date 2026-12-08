"use client";

import { useState } from "react";
import { updatePassword } from "@/lib/actions/guest";
import { useSite } from "@/components/site";

export default function NewPasswordPage() {
  const site = useSite();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [visible, setVisible] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    const result = await updatePassword({
      password: String(form.get("password") ?? ""),
      confirm: String(form.get("confirm") ?? ""),
    });
    setPending(false);
    if (result && !result.ok) setMessage(result.error);
  }

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <h1 className="text-3xl">{site.t("new_password")}</h1>
      <form className="mt-4 grid gap-3" onSubmit={submit}>
        <label className="text-sm">{site.t("new_password")}
          <input className="field mt-1" name="password" type={visible ? "text" : "password"} required minLength={8} autoComplete="new-password" />
        </label>
        <label className="text-sm">{site.t("password_again")}
          <input className="field mt-1" name="confirm" type={visible ? "text" : "password"} required minLength={8} autoComplete="new-password" />
        </label>
        <button className="text-left text-sm text-muted" type="button" onClick={() => setVisible((value) => !value)}>{visible ? site.t("hide_password") : site.t("show_password")}</button>
        {message ? <p className="text-sm text-brand" role="alert">{message}</p> : null}
        <button className="btn btn-brand" disabled={pending} type="submit">{pending ? site.t("loading") : site.t("save")}</button>
      </form>
    </div>
  );
}
