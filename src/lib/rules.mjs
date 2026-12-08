const LETTERS = {
  ə: "e", Ə: "e", ı: "i", İ: "i", I: "i", ö: "o", Ö: "o", ü: "u", Ü: "u",
  ş: "s", Ş: "s", ç: "c", Ç: "c", ğ: "g", Ğ: "g", á: "a", é: "e", í: "i",
  ó: "o", ú: "u", â: "a", à: "a", ä: "a", ñ: "n",
};

export function slugify(value) {
  const mapped = [...String(value)].map((char) => LETTERS[char] ?? char).join("").toLowerCase();
  const slug = mapped
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "item";
}

export function formatAmount(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "";
  return number.toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
}

export function formatAzn(value) {
  const text = formatAmount(value);
  return text ? `${text} AZN` : "";
}

export function priceLabel(product) {
  const variants = product.variants ?? [];
  if (variants.length > 0) {
    const prices = variants.map((variant) => Number(variant.price));
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    if (min === max) return formatAzn(min);
    return `${formatAmount(min)} / ${formatAmount(max)} AZN`;
  }
  return formatAzn(product.price);
}

export function stampsForPurchase(amount, campaign) {
  if (!campaign || campaign.is_active === false) {
    return { ok: false, error: "no active campaign" };
  }
  const value = Number(amount);
  if (!Number.isFinite(value) || value < 0) return { ok: false, error: "invalid amount" };
  if (value < Number(campaign.min_purchase)) return { ok: false, error: "purchase below minimum" };
  let stamps = Number(campaign.stamps_per_qualifying);
  const max = Number(campaign.max_stamps_per_transaction);
  if (stamps > max) stamps = max;
  if (!Number.isInteger(stamps) || stamps < 1) return { ok: false, error: "invalid stamp amount" };
  return { ok: true, stamps };
}

export function rewardsFromBalance(balance, required) {
  const stamps = Number(balance);
  const threshold = Number(required);
  if (!Number.isInteger(stamps) || stamps < 0 || !Number.isInteger(threshold) || threshold < 1) {
    return { rewards: 0, remainder: Math.max(0, stamps) || 0 };
  }
  return { rewards: Math.floor(stamps / threshold), remainder: stamps % threshold };
}

function toMinutes(value) {
  const [hour, minute] = String(value).split(":").map(Number);
  return hour * 60 + minute;
}

function fromMinutes(value) {
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}

/** Slot rules used by the database function. Keep the SQL overlap check in sync. */
export function buildSlots({
  date,
  hours,
  openDays,
  slotMinutes,
  durationMinutes,
  leadMinutes,
  maxCovers,
  blockedDate = false,
  blockedTimes = [],
  existing = [],
  now,
}) {
  if (blockedDate) return [];
  const [year, month, day] = date.split("-").map(Number);
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  if (!openDays.includes(dow)) return [];
  const row = hours.find((item) => item.dow === dow);
  if (!row || row.closed) return [];
  const open = toMinutes(row.open);
  const close = toMinutes(row.close);
  if (!(close > open)) return [];
  const active = existing.filter((item) => ["pending", "confirmed", "arrived"].includes(item.status));
  const slots = [];
  for (let start = open; start < close; start += slotMinutes) {
    const label = fromMinutes(start);
    if (blockedTimes.includes(label)) continue;
    const slotAt = new Date(`${date}T${label}:00+04:00`);
    if (Number.isNaN(slotAt.getTime())) continue;
    if (slotAt.getTime() < now.getTime() + leadMinutes * 60_000) continue;
    const end = start + durationMinutes;
    const used = active.reduce((sum, item) => {
      const itemStart = toMinutes(item.time);
      return itemStart < end && start < itemStart + durationMinutes ? sum + item.guests : sum;
    }, 0);
    const remaining = maxCovers - used;
    if (remaining > 0) slots.push({ time: label, remaining });
  }
  return slots;
}

export function parseLoyaltyCode(raw) {
  const text = String(raw ?? "").trim();
  if (text.startsWith("buxur:card:")) {
    const value = text.slice("buxur:card:".length).trim().toLowerCase();
    return /^[a-f0-9]{32}$/.test(value) ? { kind: "card", value } : null;
  }
  if (text.startsWith("buxur:reward:")) {
    const value = text.slice("buxur:reward:".length).trim().toLowerCase();
    return /^[a-f0-9]{20,64}$/.test(value) ? { kind: "reward", value } : null;
  }
  if (/^[a-f0-9]{32}$/i.test(text)) return { kind: "card", value: text.toLowerCase() };
  return null;
}
