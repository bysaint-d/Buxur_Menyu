import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/lib/actions/guest";
import { myStaff, sessionUser } from "@/lib/data";

const links = [
  ["", "Panel", "staff"],
  ["stamp", "Ştamp skaneri", "staff"],
  ["stamp-management", "Stamp Management", "manager"],
  ["sifarisler", "Sifarişlər", "staff"],
  ["rezervasiyalar", "Rezervasiyalar", "staff"],
  ["menu", "Menyu", "manager"],
  ["sekiller", "Şəkillər", "manager"],
  ["musteriler", "Müştərilər", "manager"],
  ["kartlar", "Ştamp kartları", "manager"],
  ["mukafatlar", "Mükafatlar", "manager"],
  ["kampaniyalar", "Kampaniyalar", "manager"],
  ["sayt", "Sayt", "manager"],
  ["ayarlar", "Ayarlar", "manager"],
  ["tercume", "Tərcümə", "manager"],
  ["audit", "Jurnal", "manager"],
  ["personal", "Personal", "owner"],
] as const;

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await sessionUser();
  if (!user) redirect("/admin_buxur/login");
  const staff = await myStaff();
  if (!staff) {
    return (
      <div className="guest px-4 py-10">
        <p>Bu hesab işçi deyil. Admin paneli açılmadı.</p>
        <form className="mt-4" action={signOut}><button className="btn" type="submit">Çıxış</button></form>
      </div>
    );
  }
  const rank = { staff: 1, manager: 2, owner: 3 } as const;
  const role = staff.role as keyof typeof rank;
  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-3 py-4 md:grid-cols-[220px_1fr]">
      <aside className="card h-fit p-3">
        <p className="px-2 text-xs text-muted">{staff.name} · {staff.role}</p>
        <nav className="mt-2 grid" aria-label="Admin">
          {links.filter((item) => rank[role] >= rank[item[2]]).map(([href, label]) => (
            <Link key={href} className="rounded-lg px-2 py-2 text-sm hover:bg-soft" href={href ? `/admin_buxur/${href}` : "/admin_buxur"}>{label}</Link>
          ))}
        </nav>
        <form className="mt-3" action={signOut}><button className="btn w-full" type="submit">Çıxış</button></form>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
