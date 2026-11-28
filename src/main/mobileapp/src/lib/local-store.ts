import * as SQLite from 'expo-sqlite';

import type { ActiveWorkPeriod, LocalWorkItem } from './types';

const database = SQLite.openDatabaseAsync('field-worker.db');

async function initialize() {
  const db = await database;
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS work_items (
      username TEXT NOT NULL,
      reading_id INTEGER NOT NULL,
      item_json TEXT NOT NULL,
      PRIMARY KEY (username, reading_id)
    );
    CREATE TABLE IF NOT EXISTS active_work_periods (
      username TEXT PRIMARY KEY,
      work_year INTEGER NOT NULL,
      work_month INTEGER NOT NULL
    );
  `);
  return db;
}

export async function getWorkItems(username: string): Promise<LocalWorkItem[]> {
  const db = await initialize();
  const rows = await db.getAllAsync<{ item_json: string }>(
    'SELECT item_json FROM work_items WHERE username = ? ORDER BY reading_id DESC',
    username
  );
  return rows.map(({ item_json }) => JSON.parse(item_json) as LocalWorkItem);
}

export async function mergeServerWorkItems(username: string, workItems: LocalWorkItem['workItem'][]) {
  const db = await initialize();
  await db.withTransactionAsync(async () => {
    for (const workItem of workItems) {
      const row = await db.getFirstAsync<{ item_json: string }>(
        'SELECT item_json FROM work_items WHERE username = ? AND reading_id = ?',
        username,
        workItem.id
      );
      const existing = row ? (JSON.parse(row.item_json) as LocalWorkItem) : null;
      const next: LocalWorkItem = existing
        ? { ...existing, workItem }
        : {
            workItem,
            readingText: workItem.reading === null ? '' : String(workItem.reading),
            remarkText: workItem.remark ?? '',
            photoUris: [],
            syncStatus: 'synced',
          };
      await db.runAsync(
        `INSERT INTO work_items (username, reading_id, item_json) VALUES (?, ?, ?)
         ON CONFLICT(username, reading_id) DO UPDATE SET item_json = excluded.item_json`,
        username,
        workItem.id,
        JSON.stringify(next)
      );
    }
  });
}

export async function saveActiveWorkPeriod(username: string, period: ActiveWorkPeriod | null) {
  const db = await initialize();
  if (!period) {
    await db.runAsync('DELETE FROM active_work_periods WHERE username = ?', username);
    return;
  }
  if (!Number.isInteger(period.year) || period.year < 1
    || !Number.isInteger(period.month) || period.month < 1 || period.month > 12) {
    throw new Error('Cannot save an invalid active work period from the backend.');
  }
  await db.runAsync(
    `INSERT INTO active_work_periods (username, work_year, work_month) VALUES (?, ?, ?)
     ON CONFLICT(username) DO UPDATE SET work_year = excluded.work_year, work_month = excluded.work_month`,
    username,
    period.year,
    period.month
  );
}

export async function getActiveWorkPeriod(username: string): Promise<ActiveWorkPeriod | null> {
  const db = await initialize();
  return db.getFirstAsync<ActiveWorkPeriod>(
    'SELECT work_year AS year, work_month AS month FROM active_work_periods WHERE username = ?',
    username
  );
}

export async function saveDraft(username: string, item: LocalWorkItem) {
  const db = await initialize();
  await db.runAsync(
    `INSERT INTO work_items (username, reading_id, item_json) VALUES (?, ?, ?)
     ON CONFLICT(username, reading_id) DO UPDATE SET item_json = excluded.item_json`,
    username,
    item.workItem.id,
    JSON.stringify(item)
  );
}

export async function getPendingWorkItems(username: string): Promise<LocalWorkItem[]> {
  return (await getWorkItems(username)).filter((item) => item.syncStatus === 'pending');
}

export async function markAsSynced(username: string, item: LocalWorkItem) {
  await saveDraft(username, { ...item, syncStatus: 'synced' });
}
