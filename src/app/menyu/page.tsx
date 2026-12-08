import type { Metadata } from "next";
import { MenuBrowser } from "@/components/menu-browser";
import { loadPublic } from "@/lib/data";

export const metadata: Metadata = { title: "Menyu" };

export default async function MenuPage() {
  const pub = await loadPublic();
  return <MenuBrowser categories={pub.menu} />;
}
