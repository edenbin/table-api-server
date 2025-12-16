/**
 * Site Registry Service
 * 
 * Manages site databases and registrations
 */

import { Db, Collection } from 'mongodb';
import { getMasterDb, getSiteDb, getCollection, COLLECTIONS } from '../db.js';
import { SiteRegistration } from '../types.js';

/**
 * Get the site registrations collection from master database
 */
async function getSiteRegistrationsCollection(): Promise<Collection<SiteRegistration>> {
  const masterDb = await getMasterDb();
  return getCollection<SiteRegistration>(masterDb, COLLECTIONS.SITE_REGISTRATIONS);
}

/**
 * Look up a site registration by site ID
 */
export async function getSiteRegistration(siteId: string): Promise<SiteRegistration | null> {
  const collection = await getSiteRegistrationsCollection();
  return collection.findOne({ siteId });
}

/**
 * Register a new site in the master database
 */
export async function registerSite(
  siteId: string,
  instanceId?: string
): Promise<SiteRegistration> {
  const collection = await getSiteRegistrationsCollection();
  
  // Check if already registered
  const existing = await collection.findOne({ siteId });
  if (existing) {
    return existing;
  }

  const databaseName = `site_${siteId.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase()}`;
  const now = new Date();

  const registration: SiteRegistration = {
    siteId,
    instanceId,
    databaseName,
    createdAt: now,
    updatedAt: now,
  };

  await collection.insertOne(registration);
  return registration;
}

/**
 * Initialize a site's database with required collections and indexes
 */
export async function initializeSiteDatabase(siteId: string): Promise<Db> {
  const db = await getSiteDb(siteId);

  // Create indexes on cells collection
  const cellsCollection = db.collection(COLLECTIONS.CELLS);
  await cellsCollection.createIndex(
    { tableId: 1, row: 1, column: 1 },
    { unique: true, name: 'cell_position_unique' }
  );
  await cellsCollection.createIndex(
    { tableId: 1 },
    { name: 'cell_table_lookup' }
  );

  // Create indexes on schemas collection
  const schemasCollection = db.collection(COLLECTIONS.SCHEMAS);
  await schemasCollection.createIndex(
    { tableId: 1 },
    { unique: true, name: 'schema_table_unique' }
  );

  return db;
}

/**
 * Get or create a site's database
 */
export async function getOrCreateSiteDatabase(siteId: string): Promise<Db> {
  // Check if site is already registered
  let registration = await getSiteRegistration(siteId);

  if (!registration) {
    // Register the new site
    registration = await registerSite(siteId);
    
    // Initialize the site's database with collections and indexes
    await initializeSiteDatabase(siteId);
  }

  return getSiteDb(siteId);
}

