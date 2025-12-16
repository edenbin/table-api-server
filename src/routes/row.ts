/**
 * Row API Routes
 * 
 * POST /api/table/row - Insert a row
 * DELETE /api/table/row - Delete a row
 */

import { Router, Request, Response } from 'express';
import { insertRow, deleteRow, getTableSchema } from '../services/table.js';

const router = Router();

interface InsertRowBody {
  tableId: string;
  rowIndex: number;
}

interface DeleteRowBody {
  tableId: string;
  rowIndex: number;
}

/**
 * POST /api/table/row
 * 
 * Inserts a new row at the specified index.
 * Requires X-Site-Id header.
 */
router.post('/', async (req: Request, res: Response) => {
  const siteId = req.headers['x-site-id'] as string;
  const { tableId, rowIndex } = req.body as InsertRowBody;

  console.log(`[API] POST /api/table/row - siteId: ${siteId}, tableId: ${tableId}, rowIndex: ${rowIndex}`);

  if (!siteId) {
    return res.status(400).json({ error: 'X-Site-Id header is required' });
  }

  if (!tableId) {
    return res.status(400).json({ error: 'tableId is required' });
  }

  if (rowIndex === undefined) {
    return res.status(400).json({ error: 'rowIndex is required' });
  }

  try {
    // Get current schema to know column count
    const schema = await getTableSchema(siteId, tableId);
    if (!schema) {
      return res.status(404).json({ error: 'Table not found' });
    }

    await insertRow(siteId, tableId, rowIndex, schema.colCount);
    res.json({ success: true });
  } catch (error) {
    console.error('[API] Error inserting row:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    res.status(500).json({ 
      error: 'Failed to insert row',
      details: errorMessage,
    });
  }
});

/**
 * DELETE /api/table/row
 * 
 * Deletes a row at the specified index.
 * Requires X-Site-Id header.
 */
router.delete('/', async (req: Request, res: Response) => {
  const siteId = req.headers['x-site-id'] as string;
  const { tableId, rowIndex } = req.body as DeleteRowBody;

  console.log(`[API] DELETE /api/table/row - siteId: ${siteId}, tableId: ${tableId}, rowIndex: ${rowIndex}`);

  if (!siteId) {
    return res.status(400).json({ error: 'X-Site-Id header is required' });
  }

  if (!tableId) {
    return res.status(400).json({ error: 'tableId is required' });
  }

  if (rowIndex === undefined) {
    return res.status(400).json({ error: 'rowIndex is required' });
  }

  try {
    await deleteRow(siteId, tableId, rowIndex);
    res.json({ success: true });
  } catch (error) {
    console.error('[API] Error deleting row:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    res.status(500).json({ 
      error: 'Failed to delete row',
      details: errorMessage,
    });
  }
});

export default router;

