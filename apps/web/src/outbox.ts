import { openDB } from "idb";

export interface OutboxItem {
  id: string;
  markdown: string;
  idempotencyKey: string;
  createdAt: string;
  projectId?: string;
}

const dbp = () =>
  openDB("mementos-offline", 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains("outbox"))
        db.createObjectStore("outbox", { keyPath: "id" });
    },
  });

export async function addToOutbox(item: OutboxItem): Promise<void> {
  const db = await dbp();
  await db.put("outbox", item);
}

export async function listOutbox(): Promise<OutboxItem[]> {
  const db = await dbp();
  return (await db.getAll("outbox")) as OutboxItem[];
}

export async function removeFromOutbox(id: string): Promise<void> {
  const db = await dbp();
  await db.delete("outbox", id);
}
