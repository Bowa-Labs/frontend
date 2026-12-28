export function formatMoney(minor: number, currency = 'GHS'): string {
  const major = minor / 100;
  const digits = minor % 100 === 0 ? 0 : 2;
  const formatted = major.toLocaleString('en-GH', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${currency === 'GHS' ? 'GH₵' : currency} ${formatted}`;
}

/** "233245550142" as "+233 24 555 0142"; anything that is not a Ghana number is left as it was typed. */
export function displayPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const m = /^233(\d{2})(\d{3})(\d{4})$/.exec(digits);
  return m ? `+233 ${m[1]} ${m[2]} ${m[3]}` : phone;
}

export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

// A link the seller taps — never a prefetched embed or auto-loaded map tile. The buyer's address
// shouldn't leave the device unless the seller acts.
export function mapsHref(area: string | null, address: string | null, location?: { latitude: number; longitude: number } | null): string {
  // A shared pin is exact; typed words are a search.
  const query = location ? `${location.latitude},${location.longitude}` : encodeURIComponent([address, area, 'Accra, Ghana'].filter(Boolean).join(', '));
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}
