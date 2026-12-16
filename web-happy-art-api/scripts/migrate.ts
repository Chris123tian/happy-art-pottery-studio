// One-off migration: Firebase Firestore -> Happy Art Durable Object backend.
// Usage: ADMIN_PASSWORD=... bun scripts/migrate.ts <backendUrl>
// Idempotent: documents are keyed by their old ids; Firebase-hosted images are re-uploaded each run.
const BACKEND = (process.argv[2] || "").replace(/\/$/, "");
const PASSWORD = process.env.ADMIN_PASSWORD || "";
const EMAIL = "happyartghana@gmail.com";
const PROJECT = "happy-79ddd";
const API_KEY = process.env.FIREBASE_API_KEY || "";
if (!BACKEND || !PASSWORD || !API_KEY) throw new Error("need backend url arg, ADMIN_PASSWORD, FIREBASE_API_KEY");

const COLS = ["settings", "classes", "instructors", "gallery", "events", "testimonials", "shop", "reviews", "bookings", "messages"];

function dec(v: any): any {
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) return v.timestampValue;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(dec);
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, dec(x)]));
  return null;
}

async function fetchCol(col: string): Promise<any[]> {
  const out: any[] = [];
  let token = "";
  do {
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/${col}?pageSize=300&key=${API_KEY}${token ? `&pageToken=${token}` : ""}`);
    const j: any = await r.json();
    for (const d of j.documents || []) {
      const id = d.name.split("/").pop();
      const data = Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, dec(v)]));
      out.push({ ...data, id: String(data.id ?? id) });
    }
    token = j.nextPageToken || "";
  } while (token);
  return out;
}

let adminToken = "";
async function login() {
  const r = await fetch(`${BACKEND}/api/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: EMAIL, password: PASSWORD }) });
  const j: any = await r.json();
  if (!j.token) throw new Error("login failed " + JSON.stringify(j));
  adminToken = j.token;
}

const copied = new Map<string, string>();
async function moveImage(url: any): Promise<any> {
  if (typeof url !== "string" || !url.includes("firebasestorage.googleapis.com")) return url;
  if (copied.has(url)) return copied.get(url)!;
  const src = url.includes("alt=media") ? url : url + (url.includes("?") ? "&" : "?") + "alt=media";
  const r = await fetch(src);
  if (!r.ok) { console.warn("could not download", url, r.status); return url; }
  const buf = await r.arrayBuffer();
  const mime = r.headers.get("content-type") || "image/jpeg";
  const up = await fetch(`${BACKEND}/api/images`, { method: "POST", headers: { Authorization: `Bearer ${adminToken}`, "Content-Type": mime }, body: buf });
  const j: any = await up.json();
  if (!j.url) { console.warn("upload failed", j); return url; }
  copied.set(url, j.url);
  return j.url;
}

async function walk(v: any): Promise<any> {
  if (typeof v === "string") return moveImage(v);
  if (Array.isArray(v)) return Promise.all(v.map(walk));
  if (v && typeof v === "object") {
    const o: any = {};
    for (const [k, x] of Object.entries(v)) o[k] = await walk(x);
    return o;
  }
  return v;
}

const NEW_DESCRIPTION =
  "Happy Art Studio in Shiashie, Accra is a family-run creative space for people of all ages. We teach Wheel Throwing, Free Hand Modelling, Pot Painting, Pot Designing, Lamp & Shade Painting and Textured Art for individuals, groups, birthday parties, schools and organisations. Our experienced instructors guide you step by step, and every guest takes home a piece they made. We also sell beautiful handmade ceramics and art pieces in our studio shop.";

const NEW_ACTIVITIES = [
  { id: "pot-designing", title: "Pot Designing", description: "Shape and decorate your own pot with patterns, carvings and details that make it truly yours.", classDesc: "Design your own pot from start to finish with carved, patterned and decorated finishes." },
  { id: "lamp-shade-painting", title: "Lamp & Shade Painting", description: "Paint a lamp base and shade with your own colours and artwork to light up your home.", classDesc: "Paint a lamp and its shade with your own artwork, ready to brighten any room." },
  { id: "textured-art", title: "Textured Art", description: "Create layered, tactile artwork using texture, relief and colour.", classDesc: "Explore texture, relief and colour to build layered, tactile art pieces." },
];

async function main() {
  await login();
  const data: Record<string, any[]> = {};
  for (const c of COLS) data[c] = await fetchCol(c);
  console.log("fetched", Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.length])));
  for (const c of Object.keys(data)) data[c] = await walk(data[c]);

  for (const s of data.settings) {
    s.studioName = "Happy Art Studio";
    s.description = NEW_DESCRIPTION;
    const services: any[] = Array.isArray(s.services) ? s.services : [];
    for (const a of NEW_ACTIVITIES) {
      if (!services.some((x) => x.id === a.id)) services.push({ id: a.id, title: a.title, description: a.description, image: "" });
    }
    s.services = services;
  }
  for (const a of NEW_ACTIVITIES) {
    if (!data.classes.some((c) => c.id === a.id)) {
      data.classes.push({ id: a.id, title: a.title, description: a.classDesc, level: "beginner", category: a.title, image: "", featured: false });
    }
  }
  const r = await fetch(`${BACKEND}/api/admin/import`, { method: "POST", headers: { Authorization: `Bearer ${adminToken}`, "Content-Type": "application/json" }, body: JSON.stringify(data) });
  console.log("import", await r.json(), "images copied:", copied.size);
}
main();
