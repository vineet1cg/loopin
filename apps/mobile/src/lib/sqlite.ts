import type { ConversationSummaryDTO, MessageDTO, SendMessageInput } from '@loopin/shared';
import * as SQLite from 'expo-sqlite';

export interface OutboxEntry {
  clientTempId: string;
  conversationId: string;
  payload: SendMessageInput;
  status: 'PENDING' | 'FAILED';
  createdAt: string;
}

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase | null> {
  try {
    if (!dbPromise) {
      dbPromise = SQLite.openDatabaseAsync('loopin_cache.db');
    }
    const db = await dbPromise;
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS cached_conversations (
        id TEXT PRIMARY KEY NOT NULL,
        json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS cached_messages (
        id TEXT PRIMARY KEY NOT NULL,
        conversation_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        json TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_cached_messages_conv ON cached_messages (conversation_id, created_at DESC);
      CREATE TABLE IF NOT EXISTS sync_outbox (
        client_temp_id TEXT PRIMARY KEY NOT NULL,
        conversation_id TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
    return db;
  } catch {
    return null;
  }
}

export async function initOfflineStore(): Promise<void> {
  await getDb();
}

export async function cacheConversations(
  conversations: ConversationSummaryDTO[]
): Promise<void> {
  const db = await getDb();
  if (!db) return;

  await db.withTransactionAsync(async () => {
    for (const conv of conversations) {
      await db.runAsync(
        `INSERT OR REPLACE INTO cached_conversations (id, json, updated_at) VALUES (?, ?, ?)`,
        conv.id,
        JSON.stringify(conv),
        conv.updatedAt
      );
    }
  });
}

export async function getCachedConversations(): Promise<ConversationSummaryDTO[]> {
  const db = await getDb();
  if (!db) return [];

  const rows = await db.getAllAsync<{ json: string }>(
    `SELECT json FROM cached_conversations ORDER BY updated_at DESC`
  );
  return rows
    .map((r) => {
      try {
        return JSON.parse(r.json) as ConversationSummaryDTO;
      } catch {
        return null;
      }
    })
    .filter((c): c is ConversationSummaryDTO => Boolean(c));
}

export async function cacheMessages(
  conversationId: string,
  messages: MessageDTO[]
): Promise<void> {
  const db = await getDb();
  if (!db) return;

  await db.withTransactionAsync(async () => {
    for (const msg of messages) {
      await db.runAsync(
        `INSERT OR REPLACE INTO cached_messages (id, conversation_id, created_at, json) VALUES (?, ?, ?, ?)`,
        msg.id,
        conversationId,
        msg.createdAt,
        JSON.stringify(msg)
      );
    }
  });
}

export async function getCachedMessages(
  conversationId: string,
  limit = 60
): Promise<MessageDTO[]> {
  const db = await getDb();
  if (!db) return [];

  const rows = await db.getAllAsync<{ json: string }>(
    `SELECT json FROM cached_messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT ?`,
    conversationId,
    limit
  );
  return rows
    .map((r) => {
      try {
        return JSON.parse(r.json) as MessageDTO;
      } catch {
        return null;
      }
    })
    .filter((m): m is MessageDTO => Boolean(m));
}

export async function enqueueOutboxMessage(entry: OutboxEntry): Promise<void> {
  const db = await getDb();
  if (!db) return;

  await db.runAsync(
    `INSERT OR REPLACE INTO sync_outbox (client_temp_id, conversation_id, payload_json, status, created_at) VALUES (?, ?, ?, ?, ?)`,
    entry.clientTempId,
    entry.conversationId,
    JSON.stringify(entry.payload),
    entry.status,
    entry.createdAt
  );
}

export async function listOutboxMessages(
  conversationId?: string
): Promise<OutboxEntry[]> {
  const db = await getDb();
  if (!db) return [];

  const rows = conversationId
    ? await db.getAllAsync<{
        client_temp_id: string;
        conversation_id: string;
        payload_json: string;
        status: string;
        created_at: string;
      }>(
        `SELECT * FROM sync_outbox WHERE conversation_id = ? ORDER BY created_at ASC`,
        conversationId
      )
    : await db.getAllAsync<{
        client_temp_id: string;
        conversation_id: string;
        payload_json: string;
        status: string;
        created_at: string;
      }>(`SELECT * FROM sync_outbox ORDER BY created_at ASC`);

  return rows.map((r) => ({
    clientTempId: r.client_temp_id,
    conversationId: r.conversation_id,
    payload: JSON.parse(r.payload_json) as SendMessageInput,
    status: r.status === 'FAILED' ? 'FAILED' : 'PENDING',
    createdAt: r.created_at,
  }));
}

export async function removeOutboxMessage(clientTempId: string): Promise<void> {
  const db = await getDb();
  if (!db) return;

  await db.runAsync(
    `DELETE FROM sync_outbox WHERE client_temp_id = ?`,
    clientTempId
  );
}

export async function clearOfflineCache(): Promise<void> {
  const db = await getDb();
  if (!db) return;

  await db.execAsync(`
    DELETE FROM cached_conversations;
    DELETE FROM cached_messages;
    DELETE FROM sync_outbox;
  `);
}

export async function getOfflineCacheStats(): Promise<{
  conversations: number;
  messages: number;
  outbox: number;
}> {
  const db = await getDb();
  if (!db) return { conversations: 0, messages: 0, outbox: 0 };

  const c = await db.getFirstAsync<{ cnt: number }>(
    `SELECT COUNT(*) as cnt FROM cached_conversations`
  );
  const m = await db.getFirstAsync<{ cnt: number }>(
    `SELECT COUNT(*) as cnt FROM cached_messages`
  );
  const o = await db.getFirstAsync<{ cnt: number }>(
    `SELECT COUNT(*) as cnt FROM sync_outbox`
  );

  return {
    conversations: c?.cnt ?? 0,
    messages: m?.cnt ?? 0,
    outbox: o?.cnt ?? 0,
  };
}
