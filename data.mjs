import { DatabaseSync } from 'node:sqlite';
import { mkdir, readFile, writeFile, unlink } from 'node:fs/promises';
import path from 'node:path';

const hosted = Boolean(process.env.WEBSITE_SITE_NAME || process.env.APP_MODE === 'azure');
const directory = path.resolve(process.env.DATA_DIR || (process.env.DEMO_MODE === '0' ? 'data' : 'data-demo'));
if (hosted && (!process.env.SQL_CONNECTION_STRING || !process.env.BLOB_CONNECTION_STRING)) {
  throw new Error('Azure mode requires SQL_CONNECTION_STRING and BLOB_CONNECTION_STRING.');
}
const azure = Boolean(process.env.SQL_CONNECTION_STRING);
const schema = await readFile(new URL(azure ? './schema.azure.sql' : './schema.local.sql', import.meta.url), 'utf8');

let query;
if (azure) {
  const { default: sql } = await import('mssql');
  const pool = await sql.connect(process.env.SQL_CONNECTION_STRING);
  await pool.request().batch(schema);
  query = async (statement, params) => {
    const request = pool.request();
    for (const [key, value] of Object.entries(params)) request.input(key, value);
    const result = await request.query(statement);
    return { rows: result.recordset || [], changes: result.rowsAffected[0] || 0 };
  };
} else {
  await mkdir(directory, { recursive: true });
  const sqlite = new DatabaseSync(path.join(directory, 'campuswire.db'));
  sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;');
  sqlite.exec(schema);
  query = async (statement, params) => {
    const prepared = sqlite.prepare(statement);
    if (statement.startsWith('SELECT')) return { rows: prepared.all(params), changes: 0 };
    return { rows: [], changes: prepared.run(params).changes };
  };
}

export const rows = async (statement, params = {}) => (await query(statement, params)).rows;
export const one = async (statement, params = {}) => (await rows(statement, params))[0];
export const change = async (statement, params = {}) => (await query(statement, params)).changes;

let blobs;
if (process.env.BLOB_CONNECTION_STRING) {
  const { BlobServiceClient } = await import('@azure/storage-blob');
  const client = BlobServiceClient.fromConnectionString(process.env.BLOB_CONNECTION_STRING);
  const container = client.getContainerClient(process.env.BLOB_CONTAINER || 'attachments');
  await container.createIfNotExists();
  blobs = {
    put: (id, bytes) => container.getBlockBlobClient(id).uploadData(bytes),
    get: id => container.getBlobClient(id).downloadToBuffer(),
    remove: id => container.deleteBlob(id)
  };
} else {
  const folder = path.join(directory, 'attachments');
  await mkdir(folder, { recursive: true });
  blobs = {
    put: (id, bytes) => writeFile(path.join(folder, id), bytes, { flag: 'wx' }),
    get: id => readFile(path.join(folder, id)),
    remove: id => unlink(path.join(folder, id))
  };
}
export { blobs, hosted };
