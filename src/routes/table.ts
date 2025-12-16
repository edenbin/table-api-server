/**
 * Table API Routes
 * 
 * GET /api/table/:tableId - Get or create table
 */

import { Router, Request, Response } from 'express';
import { getTableData, createTable } from '../services/table.js';

const router = Router();

/**
 * GET /api/table/:tableId
 * 
 * Fetches table data. Creates a new table if it doesn't exist.
 * Requires X-Site-Id header.
 */
router.get('/:tableId', async (req: Request, res: Response) => {
  const { tableId } = req.params;
  const siteId = req.headers['x-site-id'] as string;

  console.log(`[API] GET /api/table/${tableId} - siteId: ${siteId}`);

  if (!tableId) {
    return res.status(400).json({ error: 'Table ID is required' });
  }

  if (!siteId) {
    return res.status(400).json({ error: 'X-Site-Id header is required' });
  }

  try {
    // Try to get existing table
    let tableData = await getTableData(siteId, tableId);

    // If table doesn't exist, create it with defaults
    if (!tableData) {
      console.log(`[API] Table not found, creating new table: ${tableId}`);
      tableData = await createTable(siteId, tableId, 5, 5);
    }

    res.json(tableData);
  } catch (error) {
    console.error('[API] Error fetching table:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    res.status(500).json({ 
      error: 'Failed to fetch table data',
      details: errorMessage,
    });
  }
});

export default router;

