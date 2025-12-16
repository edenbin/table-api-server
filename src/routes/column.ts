/**
 * Column API Routes
 * 
 * POST /api/table/column - Insert a column
 * DELETE /api/table/column - Delete a column
 */

import { Router, Request, Response } from 'express';
import { insertColumn, deleteColumn, getTableSchema } from '../services/table.js';

const router = Router();

interface InsertColumnBody {
  tableId: string;
  colIndex: number;
  header?: string;
}

interface DeleteColumnBody {
  tableId: string;
  colIndex: number;
}

/**
 * POST /api/table/column
 * 
 * Inserts a new column at the specified index.
 * Requires X-Site-Id header.
 */
router.post('/', async (req: Request, res: Response) => {
  const siteId = req.headers['x-site-id'] as string;
  const { tableId, colIndex, header } = req.body as InsertColumnBody;

  console.log(`[API] POST /api/table/column - siteId: ${siteId}, tableId: ${tableId}, colIndex: ${colIndex}`);

  if (!siteId) {
    return res.status(400).json({ error: 'X-Site-Id header is required' });
  }

  if (!tableId) {
    return res.status(400).json({ error: 'tableId is required' });
  }

  if (colIndex === undefined) {
    return res.status(400).json({ error: 'colIndex is required' });
  }

  try {
    // Get current schema to know row count
    const schema = await getTableSchema(siteId, tableId);
    if (!schema) {
      return res.status(404).json({ error: 'Table not found' });
    }

    await insertColumn(siteId, tableId, colIndex, schema.rowCount, header);
    res.json({ success: true });
  } catch (error) {
    console.error('[API] Error inserting column:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    res.status(500).json({ 
      error: 'Failed to insert column',
      details: errorMessage,
    });
  }
});

/**
 * DELETE /api/table/column
 * 
 * Deletes a column at the specified index.
 * Requires X-Site-Id header.
 */
router.delete('/', async (req: Request, res: Response) => {
  const siteId = req.headers['x-site-id'] as string;
  const { tableId, colIndex } = req.body as DeleteColumnBody;

  console.log(`[API] DELETE /api/table/column - siteId: ${siteId}, tableId: ${tableId}, colIndex: ${colIndex}`);

  if (!siteId) {
    return res.status(400).json({ error: 'X-Site-Id header is required' });
  }

  if (!tableId) {
    return res.status(400).json({ error: 'tableId is required' });
  }

  if (colIndex === undefined) {
    return res.status(400).json({ error: 'colIndex is required' });
  }

  try {
    await deleteColumn(siteId, tableId, colIndex);
    res.json({ success: true });
  } catch (error) {
    console.error('[API] Error deleting column:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    res.status(500).json({ 
      error: 'Failed to delete column',
      details: errorMessage,
    });
  }
});

export default router;

