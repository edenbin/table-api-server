/**
 * Cell API Routes
 * 
 * PUT /api/table/cell - Update a cell
 */

import { Router, Request, Response } from 'express';
import { upsertCell } from '../services/table.js';
import { CellValue } from '../types.js';

const router = Router();

interface UpdateCellBody {
  tableId: string;
  row: number;
  column: number;
  value: CellValue;
}

/**
 * PUT /api/table/cell
 * 
 * Updates a cell value. Creates the cell if it doesn't exist.
 * Requires X-Site-Id header.
 */
router.put('/', async (req: Request, res: Response) => {
  const siteId = req.headers['x-site-id'] as string;
  const { tableId, row, column, value } = req.body as UpdateCellBody;

  console.log(`[API] PUT /api/table/cell - siteId: ${siteId}, tableId: ${tableId}, row: ${row}, col: ${column}`);

  if (!siteId) {
    return res.status(400).json({ error: 'X-Site-Id header is required' });
  }

  if (!tableId || row === undefined || column === undefined) {
    return res.status(400).json({ error: 'tableId, row, and column are required' });
  }

  if (!value) {
    return res.status(400).json({ error: 'value is required' });
  }

  try {
    const result = await upsertCell(siteId, tableId, row, column, value);
    res.json({ success: true, cell: result });
  } catch (error) {
    console.error('[API] Error updating cell:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    res.status(500).json({ 
      error: 'Failed to update cell',
      details: errorMessage,
    });
  }
});

export default router;

