export const defaultHours = [0, 1, 2, 3, 4, 5, 6].map((dow) => ({
  dow,
  open: "00:00",
  close: "23:59",
  closed: false,
}));

export function isAlwaysOpen(hours: { open: string; close: string; closed: boolean }[]) {
  return hours.length > 0 && hours.every((row) => !row.closed && row.open === "00:00" && (row.close === "23:59" || row.close === "24:00"));
}

export const defaultColors = {
  bg: "#f6ead8",
  ink: "#2b1d12",
  brand: "#7a4a24",
  surface: "#f9f0e4",
  muted: "#5c4f43",
};

export const defaultOrderTypes = [
  { id: "table", enabled: true, label_az: "Masada", label_en: "At the table", label_ru: "За столом" },
];

export const defaultSettings = {
  name: "BUXUR LOUNGE",
  description: "",
  address: "İzzəddin Həsənoğlu küçəsi 14, Bakı, Azərbaycan",
  phone: "+994 50 488 96 96",
  instagram: "https://www.instagram.com/buxur.lounge/",
  whatsapp: "994504889696",
  map_url:
    "https://www.google.com/maps/search/?api=1&query=%C4%B0zz%C9%99ddin+H%C9%99s%C9%99no%C4%9Flu+k%C3%BC%C3%A7%C9%99si+14+Bak%C4%B1",
  logo_path: null as string | null,
  cover_path: null as string | null,
  currency: "AZN",
  default_language: "az" as const,
  colors: defaultColors,
  typography: "inter" as "inter" | "serif",
  footer_text: "BUXUR LOUNGE",
  hours: defaultHours,
  hours_confirmed: true,
  homepage: {
    intro: "",
    show_intro: true,
    show_featured: true,
    show_reservation: true,
    show_loyalty: true,
    show_gallery: true,
    show_contact: true,
    featured_slugs: [] as string[],
  },
  order_types: defaultOrderTypes,
  orders_enabled: true,
  reservations_enabled: true,
};

export const defaultReservationSettings = {
  duration_minutes: 90,
  max_guests: 12,
  max_covers_per_slot: 40,
  lead_time_minutes: 60,
  cancellation_hours: 2,
  slot_minutes: 30,
  open_days: [0, 1, 2, 3, 4, 5, 6],
};
