import { ClosedDay, SiteSettings } from '@/types';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function toLocalISODate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function formatClosedDate(iso: string): string {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(iso || ''));
  if (!m) return String(iso || '');
  const date = new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
  if (isNaN(date.getTime())) return String(iso);
  return `${DAYS[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

export function closedDayMessage(day: ClosedDay): string {
  const msg = (day.message || '').trim();
  if (msg) return msg;
  return `Happy Art is closed on ${formatClosedDate(day.dateISO)}. Please choose another day — bookings and 30% deposit payments cannot be made for this day.`;
}

export function getClosedDays(settings?: SiteSettings | null): ClosedDay[] {
  const list = (settings?.closedDays || []).filter((d) => d && /^\d{4}-\d{2}-\d{2}$/.test(String(d.dateISO || '')));
  return [...list].sort((a, b) => String(a.dateISO).localeCompare(String(b.dateISO)));
}

export function findClosedDay(settings: SiteSettings | null | undefined, dateISO?: string | null): ClosedDay | null {
  if (!dateISO) return null;
  return getClosedDays(settings).find((d) => d.dateISO === dateISO) || null;
}

export function getUpcomingClosedDays(settings: SiteSettings | null | undefined, limit = 3): ClosedDay[] {
  const today = toLocalISODate(new Date());
  return getClosedDays(settings).filter((d) => d.dateISO >= today).slice(0, limit);
}
