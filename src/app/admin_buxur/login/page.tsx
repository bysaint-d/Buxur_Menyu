import { redirect } from "next/navigation";
import { signIn } from "@/lib/actions/guest";
import { myStaff, sessionUser } from "@/lib/data";
import { publicSupabase } from "@/lib/env";

export const metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const staff = await myStaff();
  if (staff) redirect("/admin_buxur");
  const user = await sessionUser();
  const params = await searchParams;
  const configured = Boolean(publicSupabase());

  async function login(formData: FormData) {
    "use server";
    const result = await signIn({
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
      next: "admin",
    });
    if (result && !result.ok) redirect(`/admin_buxur/login?error=${encodeURIComponent(result.error)}`);
  }

  return (
    <div className="guest px-4 py-10">
      <h1 className="text-3xl">Buxur admin</h1>
      <p className="mt-2 text-sm text-muted">İctimai saytda bu səhifəyə keçid yoxdur.</p>
      {!configured ? (
        <div className="card mt-4 p-4 text-sm">
          <p>Supabase qoşulmayıb. Giriş işləmir.</p>
          <p className="mt-2">`.env.local` faylına yazın: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY və ya NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY.</p>
        </div>
      ) : null}
      {user && !staff ? <p className="mt-4 text-sm text-brand">Bu hesab işçi deyil.</p> : null}
      {params.error ? <p className="mt-4 text-sm text-brand" role="alert">{params.error}</p> : null}
      <form className="mt-4 grid gap-3" action={login}>
        <label className="text-sm">E-poçt<input className="field mt-1" name="email" type="email" required autoComplete="username" /></label>
        <label className="text-sm">Şifrə<input className="field mt-1" name="password" type="password" required autoComplete="current-password" /></label>
        <button className="btn btn-brand" type="submit">Daxil ol</button>
      </form>
    </div>
  );
}
