import { DurableObject } from "cloudflare:workers";

interface Env {
  STORE: DurableObjectNamespace<Store>;
  ADMIN_PASSWORD: string;
  PAYSTACK_SECRET_KEY: string;
}

const ADMIN_EMAIL = "happyartgh@gmail.com";
const DEPOSIT_RATE = 0.3;
const CHUNK = 900_000;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
};

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { ...CORS, "Cache-Control": "no-store" } });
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
  }

  list(col: string): any[] {
    return this.ctx.storage.sql
      .exec(`SELECT data FROM docs WHERE col = ?`, col)
      .toArray()
      .map((r) => JSON.parse(r.data as string));
  }

  get(col: string, id: string): any | null {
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
    const existing = this.get(col, id) || {};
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
  const token = h.startsWith("Bearer ") ? h.slice(7) : new URL(req.url).searchParams.get("token") || "";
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
  potPainting: { items: [{ label: "Painting a pot", amount: "GHS 150 and above" }] },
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
  return num(items[0].amount) * persons;
}

// ---------- Worker ----------
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const url = new URL(req.url);
    const parts = url.pathname.split("/").filter(Boolean);
    const store = env.STORE.get(env.STORE.idFromName("happy-art"));

    try {
      if (url.pathname === "/ping") return json({ ok: true, now: new Date().toISOString() });

      if (url.pathname === "/paystack/done") {
        return new Response(
          "<html><body style='font-family:sans-serif;text-align:center;padding:48px'><h2>Payment received</h2><p>You can close this page and return to the Happy Art app.</p></body></html>",
          { headers: { "Content-Type": "text/html" } }
        );
      }

      // login
      if (url.pathname === "/api/login" && req.method === "POST") {
        const { email, password } = (await req.json()) as any;
        if (
          env.ADMIN_PASSWORD &&
          typeof email === "string" &&
          typeof password === "string" &&
          email.trim().toLowerCase() === ADMIN_EMAIL &&
          safeEqual(password, env.ADMIN_PASSWORD)
        ) {
          return json({ token: await makeToken(env), email: ADMIN_EMAIL });
        }
        return json({ error: "invalid_credentials" }, 401);
      }
      if (url.pathname === "/api/session") return json({ admin: await isAdmin(req, env) });

      // images
      if (parts[0] === "api" && parts[1] === "images") {
        if (req.method === "GET" && parts[2]) {
          const img = await store.loadImage(parts[2]);
          if (!img) return new Response("Not found", { status: 404, headers: CORS });
          return new Response(img.data, {
            headers: { ...CORS, "Content-Type": img.mime, "Cache-Control": "public, max-age=31536000, immutable" },
          });
        }
        if (!(await isAdmin(req, env))) return json({ error: "unauthorized" }, 401);
        if (req.method === "POST") {
          const mime = req.headers.get("Content-Type") || "image/jpeg";
          const data = await req.arrayBuffer();
          if (!data.byteLength) return json({ error: "empty" }, 400);
          if (data.byteLength > 8_000_000) return json({ error: "too_large" }, 413);
          const id = crypto.randomUUID().replace(/-/g, "");
          await store.saveImage(id, mime, data);
          return json({ id, url: `${url.origin}/api/images/${id}` });
        }
        if (req.method === "DELETE" && parts[2]) {
          await store.removeImage(parts[2]);
          return json({ ok: true });
        }
      }

      // paystack
      if (url.pathname === "/api/paystack/initialize" && req.method === "POST") {
        const { bookingId, email, callbackUrl } = (await req.json()) as any;
        const booking = await store.get("bookings", String(bookingId));
        if (!booking) return json({ error: "booking_not_found" }, 404);
        if (!env.PAYSTACK_SECRET_KEY) return json({ error: "paystack_not_configured" }, 500);
        if (!email || !/^\S+@\S+\.\S+$/.test(email)) return json({ error: "valid_email_required" }, 400);
        const settings = (await store.list("settings"))[0];
        const total = estimateTotal(settings?.priceList, booking.classType, Number(booking.numberOfPersons) || 1, booking.dateISO);
        const deposit = Math.round(total * DEPOSIT_RATE * 100) / 100;
        if (deposit <= 0) return json({ error: "amount_unavailable" }, 400);
        const reference = `HA-${bookingId}-${Date.now().toString(36)}`.toUpperCase();
        const res = await fetch("https://api.paystack.co/transaction/initialize", {
          method: "POST",
          headers: { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            amount: Math.round(deposit * 100),
            currency: "GHS",
            reference,
            callback_url: callbackUrl || `${url.origin}/paystack/done`,
            metadata: { bookingId, name: booking.name, classType: booking.classType },
          }),
        });
        const out = (await res.json()) as any;
        if (!out.status) return json({ error: out.message || "paystack_error" }, 502);
        await store.merge("bookings", String(bookingId), {
          email,
          totalEstimate: total,
          depositAmount: deposit,
          paymentReference: reference,
          depositPaid: false,
        });
        return json({ authorizationUrl: out.data.authorization_url, reference, deposit, total });
      }

      if (parts[1] === "paystack" && parts[2] === "verify" && parts[3]) {
        const reference = parts[3];
        const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
          headers: { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}` },
        });
        const out = (await res.json()) as any;
        const bookingId = out?.data?.metadata?.bookingId;
        if (!out.status || !bookingId) return json({ paid: false, error: out.message || "not_found" }, 200);
        if (out.data.status !== "success") return json({ paid: false, status: out.data.status });
        const booking = await store.get("bookings", String(bookingId));
        if (!booking || booking.paymentReference !== reference) return json({ paid: false, error: "mismatch" }, 400);
        if (Math.round(booking.depositAmount * 100) !== out.data.amount) return json({ paid: false, error: "amount_mismatch" }, 400);
        const updated = booking.depositPaid
          ? booking
          : await store.merge("bookings", String(bookingId), {
              depositPaid: true,
              status: "confirmed",
              paidAt: out.data.paid_at || new Date().toISOString(),
              receiptNumber: `HA-${String(bookingId).slice(-6)}`,
            });
        return json({ paid: true, booking: updated });
      }

      // generic collections
      if (parts[0] === "api" && parts[1] === "c" && ALL.includes(parts[2])) {
        const col = parts[2];
        const id = parts[3];
        const admin = await isAdmin(req, env);

        if (req.method === "GET" && !id) {
          if (ADMIN_ONLY_READ.includes(col) && !admin) return json({ error: "unauthorized" }, 401);
          let rows = await store.list(col);
          if (col === "reviews" && !admin) rows = rows.filter((r: any) => r.status === "approved");
          return json(rows);
        }
        if (req.method === "POST" && !id) {
          if (!admin && !PUBLIC_CREATE.includes(col)) return json({ error: "unauthorized" }, 401);
          const body = (await req.json()) as any;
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
          return json(await store.put(col, newId, doc), 201);
        }
        if (id) {
          if (!admin) return json({ error: "unauthorized" }, 401);
          if (req.method === "PUT" || req.method === "PATCH") return json(await store.merge(col, id, await req.json()));
          if (req.method === "DELETE") {
            await store.remove(col, id);
            return json({ ok: true });
          }
        }
      }

      // bulk import for migration (admin only)
      if (url.pathname === "/api/admin/import" && req.method === "POST") {
        if (!(await isAdmin(req, env))) return json({ error: "unauthorized" }, 401);
        const body = (await req.json()) as Record<string, any[]>;
        let n = 0;
        for (const col of Object.keys(body)) {
          if (!ALL.includes(col)) continue;
          for (const d of body[col]) {
            await store.put(col, String(d.id), d);
            n++;
          }
        }
        return json({ imported: n });
      }

      return json({ error: "not_found" }, 404);
    } catch (e: any) {
      return json({ error: "server_error", message: String(e?.message || e) }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
