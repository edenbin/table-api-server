/**
 * MongoDB Connection Management
 * 
 * Handles connection pooling and database access for MongoDB Atlas.
 */

import { MongoClient, Db, Collection, Document } from 'mongodb';

// Environment variables for MongoDB configuration
const MONGODB_URI = process.env.MONGODB_URI;
const MONGODB_MASTER_DB = process.env.MONGODB_MASTER_DB || 'table_app_master';

// Cached client instance for connection reuse
let cachedClient: MongoClient | null = null;

/**
 * Get or create a MongoDB client connection
 */
export async function getMongoClient(): Promise<MongoClient> {
  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI environment variable is not set');
  }

  if (cachedClient) {
    return cachedClient;
  }

  const client = new MongoClient(MONGODB_URI, {
    // Connection pool settings
    maxPoolSize: 10,
    minPoolSize: 0,
    maxIdleTimeMS: 10000,
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 10000,
  });

  await client.connect();
  cachedClient = client;

  console.log('[DB] Connected to MongoDB Atlas');
  return client;
}

/**
 * Get the master database (for site registrations)
 */
export async function getMasterDb(): Promise<Db> {
  const client = await getMongoClient();
  return client.db(MONGODB_MASTER_DB);
}

/**
 * Sanitize site ID for use as database name
 */
export function sanitizeSiteId(siteId: string): string {
  return siteId.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
}

/**
 * Get a site-specific database by site ID
 */
export async function getSiteDb(siteId: string): Promise<Db> {
  const client = await getMongoClient();
  const dbName = `site_${sanitizeSiteId(siteId)}`;
  return client.db(dbName);
}

/**
 * Get a collection from a specific database
 */
export async function getCollection<T extends Document>(
  db: Db,
  collectionName: string
): Promise<Collection<T>> {
  return db.collection<T>(collectionName);
}

/**
 * Health check - verify MongoDB connection is working
 */
export async function healthCheck(): Promise<boolean> {
  try {
    const client = await getMongoClient();
    await client.db('admin').command({ ping: 1 });
    return true;
  } catch (error) {
    console.error('[DB] Health check failed:', error);
    return false;
  }
}

/**
 * Close the MongoDB connection
 */
export async function closeConnection(): Promise<void> {
  if (cachedClient) {
    await cachedClient.close();
    cachedClient = null;
    console.log('[DB] Connection closed');
  }
}

// Collection names constants
export const COLLECTIONS = {
  SITE_REGISTRATIONS: 'site_registrations',
  CELLS: 'cells',
  SCHEMAS: 'schemas',
} as const;

