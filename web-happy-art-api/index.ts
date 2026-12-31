import { DurableObject } from "cloudflare:workers";

interface Env {
  STORE: DurableObjectNamespace<Store>;
  ADMIN_PASSWORD: string;
  PAYSTACK_SECRET_KEY: string;
}

const ADMIN_EMAIL = "happyartghana@gmail.com";
const DEPOSIT_RATE = 0.3;
// Paystack Ghana fee (1.95%) is added on top of the deposit so Happy Art receives the full 30%.
const PAYSTACK_FEE_RATE = 0.0195;
const CHUNK = 900_000;

function allowedOrigin(req: Request): string {
  const origin = req.headers.get("Origin") || "";
  if (!origin) return "https://happy-art-pottery-studio-w0jnasy.rork.app";
  try {
    const u = new URL(origin);
    const host = u.hostname;
    if (
      host === "localhost" || host === "127.0.0.1" ||
      host.endsWith(".rork.app") || host.endsWith(".rork.live") ||
      host === "rork.app" || host === "rork.live" ||
      // The main customer website (Expo web build hosted on Netlify at this domain)
      host === "happyartghana.com" || host === "www.happyartghana.com"
    ) return origin;
  } catch {}
  return "";
}

function corsHeaders(req: Request): Record<string, string> {
  const h: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
  };
  const o = allowedOrigin(req);
  if (o) h["Access-Control-Allow-Origin"] = o;
  return h;
}

function json(req: Request, body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { ...corsHeaders(req), "Cache-Control": "no-store" } });
}

// Reject oversized bodies (images/import have their own checks below).
async function readJson(req: Request, maxBytes = 512_000): Promise<any> {
  const len = Number(req.headers.get("Content-Length") || 0);
  if (len > maxBytes) throw new Error("too_large");
  const text = await req.text();
  if (text.length > maxBytes) throw new Error("too_large");
  return text ? JSON.parse(text) : {};
}

// Strip prototype-pollution keys, cap string/array sizes on anything stored.
function sanitize(v: any, depth = 0): any {
  if (depth > 12) return null;
  if (typeof v === "string") return v.slice(0, 5000);
  if (typeof v === "number" || typeof v === "boolean" || v === null) return v;
  if (Array.isArray(v)) return v.slice(0, 200).map((x) => sanitize(x, depth + 1));
  if (v && typeof v === "object") {
    const o: any = {};
    for (const [k, x] of Object.entries(v)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
      o[k] = sanitize(x, depth + 1);
    }
    return o;
  }
  return null;
}

function isAllowedCallback(u: string | undefined): boolean {
  if (!u) return false;
  try {
    const x = new URL(u);
    return (
      x.protocol === "https:" &&
      (x.hostname.endsWith(".rork.app") || x.hostname.endsWith(".rork.live") || x.hostname === "localhost" ||
        x.hostname === "happyartghana.com" || x.hostname === "www.happyartghana.com")
    );
  } catch { return false; }
}

function detectImageMime(bytes: Uint8Array): string | null {
  if (bytes.length > 12) {
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
    if (bytes[8] === 0x66 && bytes[9] === 0x74 && bytes[10] === 0x79 && bytes[11] === 0x70) return "image/avif";
    const riff = String.fromCharCode(...bytes.slice(0, 4));
    const webp = String.fromCharCode(...bytes.slice(8, 12));
    if (riff === "RIFF" && webp === "WEBP") return "image/webp";
    const gif = String.fromCharCode(...bytes.slice(0, 6));
    if (gif === "GIF87a" || gif === "GIF89a") return "image/gif";
  }
  return null;
}

const PUBLIC_READ = ["settings", "classes", "instructors", "gallery", "events", "testimonials", "shop", "reviews"];
const ADMIN_ONLY_READ = ["bookings", "messages"];
const PUBLIC_CREATE = ["reviews", "messages", "bookings"];
const ALL = [...PUBLIC_READ, ...ADMIN_ONLY_READ];

// ---------- Durable Object: all data lives here (SQLite) ----------
export class Store extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.storage.sql.exec(
      `CREATE TABLE IF NOT EXISTS docs (col TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY (col, id))`
    );
    this.ctx.storage.sql.exec(
      `CREATE TABLE IF NOT EXISTS images (id TEXT NOT NULL, idx INTEGER NOT NULL, mime TEXT NOT NULL, bytes BLOB NOT NULL, PRIMARY KEY (id, idx))`
    );
    this.ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS attempts (k TEXT PRIMARY KEY, n INTEGER NOT NULL, first INTEGER NOT NULL, locked_until INTEGER NOT NULL)`);
    this.ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS hits (k TEXT PRIMARY KEY, first INTEGER NOT NULL, n INTEGER NOT NULL)`);
  }

  list(col: string): any[] {
    return this.ctx.storage.sql
      .exec(`SELECT data FROM docs WHERE col = ?`, col)
      .toArray()
      .map((r) => JSON.parse(r.data as string));
  }

  getDoc(col: string, id: string): any | null {
    const r = this.ctx.storage.sql.exec(`SELECT data FROM docs WHERE col = ? AND id = ?`, col, id).toArray();
    return r.length ? JSON.parse(r[0].data as string) : null;
  }

  put(col: string, id: string, data: any): any {
    const doc = { ...data, id };
    this.ctx.storage.sql.exec(
      `INSERT INTO docs (col, id, data) VALUES (?, ?, ?) ON CONFLICT(col, id) DO UPDATE SET data = excluded.data`,
      col,
      id,
      JSON.stringify(doc)
    );
    return doc;
  }

  merge(col: string, id: string, patch: any): any {
    const existing = this.getDoc(col, id) || {};
    return this.put(col, id, { ...existing, ...patch, updatedAt: new Date().toISOString() });
  }

  remove(col: string, id: string): void {
    this.ctx.storage.sql.exec(`DELETE FROM docs WHERE col = ? AND id = ?`, col, id);
  }

  saveImage(id: string, mime: string, data: ArrayBuffer): void {
    const bytes = new Uint8Array(data);
    this.ctx.storage.sql.exec(`DELETE FROM images WHERE id = ?`, id);
    for (let i = 0, idx = 0; i < bytes.length; i += CHUNK, idx++) {
      this.ctx.storage.sql.exec(
        `INSERT INTO images (id, idx, mime, bytes) VALUES (?, ?, ?, ?)`,
        id,
        idx,
        mime,
        bytes.slice(i, i + CHUNK).buffer
      );
    }
  }

  loadImage(id: string): { mime: string; data: Uint8Array } | null {
    const rows = this.ctx.storage.sql
      .exec(`SELECT mime, bytes FROM images WHERE id = ? ORDER BY idx`, id)
      .toArray();
    if (!rows.length) return null;
    const parts = rows.map((r) => new Uint8Array(r.bytes as ArrayBuffer));
    const total = parts.reduce((n, p) => n + p.length, 0);
    const out = new Uint8Array(total);
    let o = 0;
    for (const p of parts) {
      out.set(p, o);
      o += p.length;
    }
    return { mime: rows[0].mime as string, data: out };
  }

  // Returns true when the caller is still allowed (records the hit).
  rateHit(k: string, limit: number, windowMs: number): boolean {
    const now = Date.now();
    const rows = this.ctx.storage.sql.exec(`SELECT first, n FROM hits WHERE k = ?`, k).toArray();
    let first = now, n = 0;
    if (rows.length && now - Number(rows[0].first) < windowMs) { first = Number(rows[0].first); n = Number(rows[0].n); }
    n += 1;
    this.ctx.storage.sql.exec(`INSERT INTO hits (k, first, n) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET first = excluded.first, n = excluded.n`, k, first, n);
    return n <= limit;
  }

  loginBlocked(k: string): boolean {
    const rows = this.ctx.storage.sql.exec(`SELECT locked_until FROM attempts WHERE k = ?`, k).toArray();
    return rows.length > 0 && Number(rows[0].locked_until) > Date.now();
  }

  loginFailed(k: string): void {
    const now = Date.now();
    const rows = this.ctx.storage.sql.exec(`SELECT n, first FROM attempts WHERE k = ?`, k).toArray();
    let n = 1, first = now;
    if (rows.length && now - Number(rows[0].first) < 15 * 60_000) { n = Number(rows[0].n) + 1; first = Number(rows[0].first); }
    const locked = n >= 5 ? now + 15 * 60_000 : 0;
    this.ctx.storage.sql.exec(`INSERT INTO attempts (k, n, first, locked_until) VALUES (?, ?, ?, ?) ON CONFLICT(k) DO UPDATE SET n = excluded.n, first = excluded.first, locked_until = excluded.locked_until`, k, n, first, locked);
  }

  loginOk(k: string): void {
    this.ctx.storage.sql.exec(`DELETE FROM attempts WHERE k = ?`, k);
  }

  removeImage(id: string): void {
    this.ctx.storage.sql.exec(`DELETE FROM images WHERE id = ?`, id);
  }
}

// ---------- Admin auth (signed token) ----------
const enc = new TextEncoder();

async function hmac(secret: string, msg: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(msg));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function makeToken(env: Env): Promise<string> {
  const payload = btoa(JSON.stringify({ e: ADMIN_EMAIL, exp: Date.now() + 14 * 86400_000 }));
  return `${payload}.${await hmac(env.ADMIN_PASSWORD, payload)}`;
}

async function isAdmin(req: Request, env: Env): Promise<boolean> {
  const h = req.headers.get("Authorization") || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : "";
  const [payload, sig] = token.split(".");
  if (!payload || !sig || !env.ADMIN_PASSWORD) return false;
  if (!safeEqual(sig, await hmac(env.ADMIN_PASSWORD, payload))) return false;
  try {
    return JSON.parse(atob(payload)).exp > Date.now();
  } catch {
    return false;
  }
}

// ---------- Pricing / deposit ----------
const DEFAULT_PRICES = {
  potMaking: {
    subcategories: [
      { items: [{ persons: "1-7 persons", amount: "GHS 320/person" }, { persons: "8+ persons", amount: "GHS 290/person" }] },
      { items: [{ persons: "1-7 persons", amount: "GHS 370/person" }, { persons: "8+ persons", amount: "GHS 340/person" }] },
    ],
  },
  potPainting: { items: [
    { label: "Pot Painting", amount: "GHS 200 and above" },
    { label: "Lamp & Shade Painting", amount: "GHS 600" },
    { label: "Textured Art", amount: "GHS 290" },
    { label: "Pot Designing", amount: "GHS 200 and above" },
    { label: "Paint your own pots", amount: "GHS 150" },
  ] },
};

function num(s: string): number {
  const m = /(\d[\d,]*(?:\.\d+)?)/.exec(s || "");
  return m ? parseFloat(m[1].replace(/,/g, "")) : 0;
}

function matchesPersons(range: string, n: number): boolean {
  const r = /(\d+)\s*-\s*(\d+)/.exec(range || "");
  if (r) return n >= +r[1] && n <= +r[2];
  const p = /(\d+)\s*\+/.exec(range || "");
  if (p) return n >= +p[1];
  return false;
}

// Admin-managed closed days live on the settings doc: [{ dateISO: 'YYYY-MM-DD', message }].
// Customers must not book or pay a deposit for these days.
function findClosedDay(settings: any, dateISO: any) {
  const iso = String(dateISO || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !Array.isArray(settings?.closedDays)) return null;
  return settings.closedDays.find((d: any) => String(d?.dateISO) === iso) || null;
}
function closedDayMessage(day: any) {
  const msg = String(day?.message || "").trim();
  return msg || "Happy Art is closed on this day. Please choose another day — bookings and 30% deposit payments cannot be made for this day.";
}

function estimateTotal(priceList: any, classType: string, persons: number, dateISO: string): number {
  const pl = priceList || DEFAULT_PRICES;
  if (classType === "Pot Making") {
    const dow = new Date(dateISO + "T12:00:00Z").getUTCDay();
    const subs = pl.potMaking?.subcategories || DEFAULT_PRICES.potMaking.subcategories;
    const sub = dow === 6 ? subs[1] || subs[0] : subs[0];
    const item = sub.items.find((i: any) => matchesPersons(i.persons, persons)) || sub.items[sub.items.length - 1];
    return num(item.amount) * persons;
  }
  const items = pl.potPainting?.items || DEFAULT_PRICES.potPainting.items;
  const wanted = classType.toLowerCase();
  const match =
    items.find((i: any) => (i.label || "").toLowerCase().includes(wanted)) ||
    items.find((i: any) => wanted.includes("lamp") && (i.label || "").toLowerCase().includes("lamp")) ||
    items.find((i: any) => wanted.includes("textured") && (i.label || "").toLowerCase().includes("textured")) ||
    items.find((i: any) => wanted.includes("design") && (i.label || "").toLowerCase().includes("design"));
  return num(match?.amount || items[0].amount) * persons;
}

// ---------- Worker ----------
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(req) });
    const url = new URL(req.url);
    const parts = url.pathname.split("/").filter(Boolean);
    const store: any = env.STORE.get(env.STORE.idFromName("happy-art"));

    try {
      if (url.pathname === "/ping") return json(req, { ok: true, now: new Date().toISOString() });

      if (url.pathname === "/paystack/done") {
        return new Response(
          "<html><body style='font-family:sans-serif;text-align:center;padding:48px'><h2>Payment received</h2><p>You can close this page and return to the Happy Art app.</p></body></html>",
          { headers: { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'", "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY" } }
        );
      }

      // login (rate-limited: 5 failures lock the IP+email for 15 minutes)
      if (url.pathname === "/api/login" && req.method === "POST") {
        const { email, password } = await readJson(req, 10_000);
        const ip = req.headers.get("CF-Connecting-IP") || "unknown";
        const lockKey = `${ip}|${String(email || "").toLowerCase()}`;
        if (await store.loginBlocked(lockKey)) return json(req, { error: "too_many_attempts" }, 429);
        if (
          env.ADMIN_PASSWORD &&
          typeof email === "string" &&
          typeof password === "string" &&
          email.trim().toLowerCase() === ADMIN_EMAIL &&
          safeEqual(password, env.ADMIN_PASSWORD)
        ) {
          await store.loginOk(lockKey);
          return json(req, { token: await makeToken(env), email: ADMIN_EMAIL });
        }
        await store.loginFailed(lockKey);
        return json(req, { error: "invalid_credentials" }, 401);
      }
      if (url.pathname === "/api/session") return json(req, { admin: await isAdmin(req, env) });

      // images
      if (parts[0] === "api" && parts[1] === "images") {
        if (req.method === "GET" && parts[2]) {
          const id = parts[2];
          const img = await store.loadImage(id);
          if (!img) return new Response("Not found", { status: 404, headers: corsHeaders(req) });
          const digest = await crypto.subtle.digest("SHA-256", img.data);
          const etag = `"${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32)}"`;
          const imgHeaders = {
            ...corsHeaders(req),
            "Content-Type": img.mime,
            "Cache-Control": "public, max-age=31536000, immutable",
            ETag: etag,
            "Content-Security-Policy": "default-src 'none'; sandbox",
          };
          if ((req.headers.get("If-None-Match") || "").includes(etag)) {
            return new Response(null, { status: 304, headers: imgHeaders });
          }
          return new Response(img.data, { headers: imgHeaders });
        }
        if (!(await isAdmin(req, env))) return json(req, { error: "unauthorized" }, 401);
        if (req.method === "POST") {
          const data = await req.arrayBuffer();
          if (!data.byteLength) return json(req, { error: "empty" }, 400);
          if (data.byteLength > 8_000_000) return json(req, { error: "too_large" }, 413);
          const mime = detectImageMime(new Uint8Array(data));
          if (!mime) return json(req, { error: "unsupported_image_type" }, 415);
          const id = crypto.randomUUID().replace(/-/g, "");
          await store.saveImage(id, mime, data);
          return json(req, { id, url: `${url.origin}/api/images/${id}` });
        }
        if (req.method === "DELETE" && parts[2]) {
          await store.removeImage(parts[2]);
          return json(req, { ok: true });
        }
      }

      // paystack
      if (url.pathname === "/api/paystack/initialize" && req.method === "POST") {
        const { bookingId, email, callbackUrl } = await readJson(req, 50_000);
        const booking = await store.getDoc("bookings", String(bookingId));
        if (!booking) return json(req, { error: "booking_not_found" }, 404);
        if (booking.depositPaid) return json(req, { error: "deposit_already_paid" }, 409);
        if (!isAllowedCallback(callbackUrl)) return json(req, { error: "invalid_callback_url" }, 400);
        if (!env.PAYSTACK_SECRET_KEY) return json(req, { error: "paystack_not_configured" }, 500);
        if (!email || !/^\S+@\S+\.\S+$/.test(email)) return json(req, { error: "valid_email_required" }, 400);
        const settings = (await store.list("settings"))[0];
        const closedInit = findClosedDay(settings, booking.dateISO);
        if (closedInit) return json(req, { error: "closed_day", message: closedDayMessage(closedInit) }, 400);
        const persons = Number(booking.numberOfPersons) || 1;
        let total: number;
        if (booking.bookingType === "event" || booking.eventId) {
          // Event bookings: price comes from the event itself (set by admin), never from the client.
          const ev = (await store.list("events")).find((e: any) => String(e.id) === String(booking.eventId));
          const price = Number(ev?.price) || 0;
          if (!ev || !(price > 0)) return json(req, { error: "event_price_not_set" }, 400);
          const remaining = (Number(ev.maxParticipants) || 0) - (Number(ev.currentParticipants) || 0);
          if (Number(ev.maxParticipants) > 0 && persons > remaining) return json(req, { error: "event_full" }, 400);
          total = Math.round(price * persons * 100) / 100;
        } else {
          total = estimateTotal(settings?.priceList, booking.classType, persons, booking.dateISO);
        }
        const deposit = Math.round(total * DEPOSIT_RATE * 100) / 100;
        // Gross up for Paystack's 1.95% fee: charge = deposit / (1 - 0.0195), rounded up to the pesewa.
        const chargeAmount = Math.ceil((deposit / (1 - PAYSTACK_FEE_RATE)) * 100) / 100;
        const serviceCharge = Math.round((chargeAmount - deposit) * 100) / 100;
        if (deposit <= 0) return json(req, { error: "amount_unavailable" }, 400);
        const reference = `HA-${bookingId}-${Date.now().toString(36)}`.toUpperCase();
        const res = await fetch("https://api.paystack.co/transaction/initialize", {
          method: "POST",
          headers: { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            amount: Math.round(chargeAmount * 100),
            currency: "GHS",
            channels: ["card", "mobile_money", "bank_transfer"],
            reference,
            callback_url: callbackUrl || `${url.origin}/paystack/done`,
            metadata: { bookingId, name: booking.name, classType: booking.classType || (booking.eventId ? `Event: ${booking.eventTitle || booking.eventId}` : "") },
          }),
        });
        const out = (await res.json()) as any;
        if (!out.status) return json(req, { error: out.message || "paystack_error" }, 502);
        await store.merge("bookings", String(bookingId), {
          email,
          totalEstimate: total,
          depositAmount: deposit,
          serviceCharge,
          chargeAmount,
          paymentReference: reference,
          depositPaid: false,
        });
        return json(req, { authorizationUrl: out.data.authorization_url, reference, deposit, serviceCharge, chargeAmount, total });
      }

      if (parts[1] === "paystack" && parts[2] === "verify" && parts[3]) {
        const reference = parts[3];
        const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
          headers: { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}` },
        });
        const out = (await res.json()) as any;
        const bookingId = out?.data?.metadata?.bookingId;
        if (!out.status || !bookingId) return json(req, { paid: false, error: out.message || "not_found" }, 200);
        if (out.data.status !== "success") return json(req, { paid: false, status: out.data.status });
        const booking = await store.getDoc("bookings", String(bookingId));
        if (!booking || booking.paymentReference !== reference) return json(req, { paid: false, error: "mismatch" }, 400);
        const expectedCharge = booking.chargeAmount ?? booking.depositAmount;
        if (Math.round(expectedCharge * 100) !== out.data.amount) return json(req, { paid: false, error: "amount_mismatch" }, 400);
        const updated = booking.depositPaid
          ? booking
          : await store.merge("bookings", String(bookingId), {
              depositPaid: true,
              status: "confirmed",
              paidAt: out.data.paid_at || new Date().toISOString(),
              receiptNumber: `HA-${String(bookingId).slice(-6)}`,
            });
        if (!booking.depositPaid && booking.eventId) {
          const ev = (await store.list("events")).find((e: any) => String(e.id) === String(booking.eventId));
          if (ev) {
            await store.merge("events", String(ev.id), {
              currentParticipants: (Number(ev.currentParticipants) || 0) + (Number(booking.numberOfPersons) || 1),
            });
          }
        }
        return json(req, { paid: true, booking: updated });
      }

      // generic collections
      if (parts[0] === "api" && parts[1] === "c" && ALL.includes(parts[2])) {
        const col = parts[2];
        const id = parts[3];
        const admin = await isAdmin(req, env);

        if (req.method === "GET" && !id) {
          if (ADMIN_ONLY_READ.includes(col) && !admin) return json(req, { error: "unauthorized" }, 401);
          let rows = await store.list(col);
          if (col === "reviews" && !admin) rows = rows.filter((r: any) => r.status === "approved");
          return json(req, rows);
        }
        if (req.method === "POST" && !id) {
          if (!admin && !PUBLIC_CREATE.includes(col)) return json(req, { error: "unauthorized" }, 401);
          if (!admin) {
            const ip = req.headers.get("CF-Connecting-IP") || "unknown";
            if (!(await store.rateHit(`${ip}|${col}`, 30, 3600_000))) return json(req, { error: "too_many_requests" }, 429);
          }
          let body: any;
          try { body = sanitize(await readJson(req)); } catch { return json(req, { error: "invalid_body" }, 400); }
          if (!body || typeof body !== "object" || Array.isArray(body)) return json(req, { error: "invalid_body" }, 400);
          if (!admin) {
            if (col === "bookings") {
              const persons = Number(body.numberOfPersons);
              const okDate = /^\d{4}-\d{2}-\d{2}$/.test(String(body.dateISO || "")) && !isNaN(Date.parse(body.dateISO + "T12:00:00Z"));
              if (!String(body.name || "").trim() || !String(body.phone || "").trim() || !/^\S+@\S+\.\S+$/.test(String(body.email || "")) || !okDate || !(persons >= 1 && persons <= 200)) {
                return json(req, { error: "invalid_booking" }, 400);
              }
              body.numberOfPersons = Math.round(persons);
              const closedBooking = findClosedDay((await store.list("settings"))[0], body.dateISO);
              if (closedBooking) return json(req, { error: "closed_day", message: closedDayMessage(closedBooking) }, 400);
            }
            if (col === "reviews") {
              const rating = Number(body.rating);
              if (!String(body.name || "").trim() || !String(body.text || "").trim() || !(rating >= 1 && rating <= 5)) return json(req, { error: "invalid_review" }, 400);
              body.rating = Math.round(rating);
            }
            if (col === "messages") {
              if (!String(body.name || "").trim() || !/^\S+@\S+\.\S+$/.test(String(body.email || "")) || !String(body.message || "").trim()) return json(req, { error: "invalid_message" }, 400);
            }
          }
          const now = new Date().toISOString();
          const newId = String(body.id || Date.now().toString() + Math.floor(Math.random() * 1000));
          const doc = { ...body, createdAt: body.createdAt || now, updatedAt: now };
          if (!admin) {
            if (col === "reviews") doc.status = "pending";
            if (col === "bookings") {
              doc.status = "pending";
              doc.depositPaid = false;
              delete doc.receiptNumber;
              delete doc.paidAt;
            }
            if (col === "messages") doc.read = false;
          }
          return json(req, await store.put(col, newId, doc), 201);
        }
        if (id) {
          if (!admin) return json(req, { error: "unauthorized" }, 401);
          if (req.method === "PUT" || req.method === "PATCH") return json(req, await store.merge(col, id, sanitize(await readJson(req))));
          if (req.method === "DELETE") {
            await store.remove(col, id);
            return json(req, { ok: true });
          }
        }
      }

      // bulk import for migration (admin only)
      if (url.pathname === "/api/admin/import" && req.method === "POST") {
        if (!(await isAdmin(req, env))) return json(req, { error: "unauthorized" }, 401);
        const body = sanitize(await readJson(req, 10_000_000)) as Record<string, any[]>;
        let n = 0;
        for (const col of Object.keys(body)) {
          if (!ALL.includes(col)) continue;
          for (const d of body[col]) {
            await store.put(col, String(d.id), d);
            n++;
          }
        }
        return json(req, { imported: n });
      }

      return json(req, { error: "not_found" }, 404);
    } catch (e: any) {
      console.error("[api] error", e?.message || e);
      return json(req, { error: (e?.message === "too_large") ? "too_large" : "server_error" }, e?.message === "too_large" ? 413 : 500);
    }
  },
} satisfies ExportedHandler<Env>;
