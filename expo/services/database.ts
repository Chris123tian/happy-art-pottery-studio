import { apiFetch } from './api';

type Listener = { callback: (data: any[]) => void; last: string };

const POLL_MS = 4000;

/**
 * Data layer backed by the Happy Art Cloudflare Durable Object API.
 * Keeps the same interface the rest of the app already uses.
 */
class Database {
  private listeners = new Map<string, Set<Listener>>();
  private timers = new Map<string, ReturnType<typeof setInterval>>();

  async ensureAnonymousAuth(): Promise<void> {}
  async forceOnline(): Promise<void> {}
  async clearCache(): Promise<void> {}

  async select<T = any>(table: string): Promise<T[]> {
    try {
      return await apiFetch<T[]>(`/api/c/${table}`);
    } catch (error: any) {
      console.log(`[DB] select ${table} failed:`, error.message);
      return [];
    }
  }

  private async refresh(table: string): Promise<void> {
    const set = this.listeners.get(table);
    if (!set || set.size === 0) return;
    try {
      const data = await apiFetch<any[]>(`/api/c/${table}`);
      const serialized = JSON.stringify(data);
      set.forEach((l) => {
        if (l.last !== serialized) {
          l.last = serialized;
          l.callback(data);
        }
      });
    } catch (error: any) {
      console.log(`[DB] refresh ${table} failed:`, error.message);
    }
  }

  subscribeToCollection<T = any>(
    table: string,
    callback: (data: T[]) => void,
    errorCallback?: (error: Error) => void
  ): () => void {
    const listener: Listener = { callback: callback as (d: any[]) => void, last: '' };
    let set = this.listeners.get(table);
    if (!set) {
      set = new Set();
      this.listeners.set(table, set);
    }
    set.add(listener);

    // initial load: always deliver (even when empty) so loading state resolves
    apiFetch<T[]>(`/api/c/${table}`)
      .then((data) => {
        listener.last = JSON.stringify(data);
        callback(data);
      })
      .catch((error: Error) => {
        console.log(`[DB] subscribe ${table} error:`, error.message);
        callback([]);
        if (errorCallback) errorCallback(error);
      });

    if (!this.timers.has(table)) {
      this.timers.set(
        table,
        setInterval(() => this.refresh(table), POLL_MS)
      );
    }

    return () => {
      const s = this.listeners.get(table);
      if (!s) return;
      s.delete(listener);
      if (s.size === 0) {
        this.listeners.delete(table);
        const t = this.timers.get(table);
        if (t) clearInterval(t);
        this.timers.delete(table);
      }
    };
  }

  unsubscribeAll(): void {
    this.listeners.clear();
    this.timers.forEach((t) => clearInterval(t));
    this.timers.clear();
  }

  private clean(obj: any): any {
    if (obj === undefined) return null;
    if (obj === null) return null;
    if (Array.isArray(obj)) return obj.filter((i) => i !== undefined).map((i) => this.clean(i));
    if (typeof obj === 'object') {
      const out: any = {};
      for (const k of Object.keys(obj)) {
        if (obj[k] !== undefined) out[k] = this.clean(obj[k]);
      }
      return out;
    }
    return obj;
  }

  async create<T = any>(table: string, data: any): Promise<T> {
    const result = await apiFetch<T>(`/api/c/${table}`, { method: 'POST', body: JSON.stringify(this.clean(data)) });
    void this.refresh(table);
    return result;
  }

  async update<T = any>(thing: string, data: any): Promise<T> {
    const [table, id] = thing.split(':');
    const result = await apiFetch<T>(`/api/c/${table}/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(this.clean(data)),
    });
    void this.refresh(table);
    return result;
  }

  async delete(thing: string): Promise<void> {
    const [table, id] = thing.split(':');
    await apiFetch(`/api/c/${table}/${encodeURIComponent(id)}`, { method: 'DELETE' });
    void this.refresh(table);
  }

  async upsert<T = any>(table: string, id: string, data: any): Promise<T> {
    return this.update<T>(`${table}:${id}`, data);
  }
}

export const database = new Database();
