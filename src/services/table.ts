/**
 * Table Service - MongoDB Operations
 * 
 * Handles all table-related database operations
 */

import { Collection, ObjectId, WithId } from 'mongodb';
import { getOrCreateSiteDatabase } from './site-registry.js';
import { COLLECTIONS } from '../db.js';
import {
  CellDocument,
  SchemaDocument,
  CellValue,
  ParsedCell,
  ParsedSchema,
  CellGrid,
  TableColumnDef,
  createEmptyCell,
  stringifyCellValue,
  parseCellValue,
  createDefaultColumns,
} from '../types.js';

// ============================================
// Collection Helpers
// ============================================

async function getCellsCollection(siteId: string): Promise<Collection<CellDocument>> {
  const db = await getOrCreateSiteDatabase(siteId);
  return db.collection<CellDocument>(COLLECTIONS.CELLS);
}

async function getSchemasCollection(siteId: string): Promise<Collection<SchemaDocument>> {
  const db = await getOrCreateSiteDatabase(siteId);
  return db.collection<SchemaDocument>(COLLECTIONS.SCHEMAS);
}

function toCellItem(doc: WithId<CellDocument>): CellDocument & { _id: string } {
  return {
    _id: doc._id.toString(),
    tableId: doc.tableId,
    row: doc.row,
    column: doc.column,
    value: doc.value,
    rowSpan: doc.rowSpan,
    colSpan: doc.colSpan,
    mergedInto: doc.mergedInto,
    style: doc.style,
  };
}

function toSchemaItem(doc: WithId<SchemaDocument>): SchemaDocument & { _id: string } {
  return {
    _id: doc._id.toString(),
    tableId: doc.tableId,
    rowCount: doc.rowCount,
    colCount: doc.colCount,
    columns: doc.columns,
    settings: doc.settings,
  };
}

// ============================================
// Schema Operations
// ============================================

export async function getTableSchema(
  siteId: string,
  tableId: string
): Promise<(SchemaDocument & { _id: string }) | null> {
  const collection = await getSchemasCollection(siteId);
  const result = await collection.findOne({ tableId });

  if (!result) {
    return null;
  }

  return toSchemaItem(result);
}

export async function createTableSchema(
  siteId: string,
  tableId: string,
  rowCount: number,
  colCount: number
): Promise<SchemaDocument & { _id: string }> {
  const collection = await getSchemasCollection(siteId);
  
  const schemaData: SchemaDocument = {
    tableId,
    rowCount,
    colCount,
    columns: JSON.stringify(createDefaultColumns(colCount)),
    settings: JSON.stringify({}),
  };

  const result = await collection.insertOne(schemaData);
  
  return {
    _id: result.insertedId.toString(),
    ...schemaData,
  };
}

export async function updateTableSchema(
  siteId: string,
  tableId: string,
  updates: Partial<Pick<SchemaDocument, 'rowCount' | 'colCount' | 'columns' | 'settings'>>
): Promise<SchemaDocument & { _id: string }> {
  const collection = await getSchemasCollection(siteId);
  
  const result = await collection.findOneAndUpdate(
    { tableId },
    { $set: updates },
    { returnDocument: 'after' }
  );

  if (!result) {
    throw new Error(`Schema not found for tableId: ${tableId}`);
  }

  return toSchemaItem(result);
}

// ============================================
// Cell Operations
// ============================================

export async function getTableCells(
  siteId: string,
  tableId: string
): Promise<(CellDocument & { _id: string })[]> {
  const collection = await getCellsCollection(siteId);
  const results = await collection.find({ tableId }).toArray();
  return results.map(toCellItem);
}

export async function upsertCell(
  siteId: string,
  tableId: string,
  row: number,
  column: number,
  value: CellValue
): Promise<CellDocument & { _id: string }> {
  const collection = await getCellsCollection(siteId);
  
  const result = await collection.findOneAndUpdate(
    { tableId, row, column },
    { 
      $set: { value: stringifyCellValue(value) },
      $setOnInsert: { tableId, row, column }
    },
    { upsert: true, returnDocument: 'after' }
  );

  if (!result) {
    throw new Error('Failed to upsert cell');
  }

  return toCellItem(result);
}

// ============================================
// Bulk Operations
// ============================================

export async function bulkInsertCells(
  siteId: string,
  cells: Array<{
    tableId: string;
    row: number;
    column: number;
    value?: CellValue;
  }>
): Promise<void> {
  if (cells.length === 0) return;
  
  const collection = await getCellsCollection(siteId);
  
  const cellsData: CellDocument[] = cells.map(cell => ({
    tableId: cell.tableId,
    row: cell.row,
    column: cell.column,
    value: stringifyCellValue(cell.value || createEmptyCell()),
  }));

  await collection.insertMany(cellsData);
}

// ============================================
// Row Operations
// ============================================

export async function insertRow(
  siteId: string,
  tableId: string,
  atIndex: number,
  colCount: number
): Promise<void> {
  const collection = await getCellsCollection(siteId);
  
  // Get current schema to know the max row
  const schema = await getTableSchema(siteId, tableId);
  if (!schema) {
    throw new Error(`Table not found: ${tableId}`);
  }

  // Shift existing rows down - start from highest row to avoid unique constraint conflicts
  // We need to update one row at a time, starting from the last row
  for (let row = schema.rowCount - 1; row >= atIndex; row--) {
    await collection.updateMany(
      { tableId, row },
      { $set: { row: row + 1 } }
    );
  }

  // Create new cells for the new row
  const newCells = Array.from({ length: colCount }, (_, col) => ({
    tableId,
    row: atIndex,
    column: col,
    value: createEmptyCell(),
  }));

  await bulkInsertCells(siteId, newCells);

  // Update schema row count
  await updateTableSchema(siteId, tableId, { rowCount: schema.rowCount + 1 });
}

export async function deleteRow(
  siteId: string,
  tableId: string,
  rowIndex: number
): Promise<void> {
  const collection = await getCellsCollection(siteId);
  
  // Delete the row cells
  await collection.deleteMany({ tableId, row: rowIndex });

  // Shift remaining rows up
  await collection.updateMany(
    { tableId, row: { $gt: rowIndex } },
    { $inc: { row: -1 } }
  );

  // Update schema row count
  const schema = await getTableSchema(siteId, tableId);
  if (schema) {
    await updateTableSchema(siteId, tableId, { rowCount: schema.rowCount - 1 });
  }
}

// ============================================
// Column Operations
// ============================================

export async function insertColumn(
  siteId: string,
  tableId: string,
  atIndex: number,
  rowCount: number,
  header?: string
): Promise<void> {
  const collection = await getCellsCollection(siteId);
  
  // Get current schema to know the max column
  const schema = await getTableSchema(siteId, tableId);
  if (!schema) {
    throw new Error(`Table not found: ${tableId}`);
  }

  // Shift existing columns right - start from highest column to avoid unique constraint conflicts
  for (let col = schema.colCount - 1; col >= atIndex; col--) {
    await collection.updateMany(
      { tableId, column: col },
      { $set: { column: col + 1 } }
    );
  }

  // Create new cells for the new column
  const newCells = Array.from({ length: rowCount }, (_, row) => ({
    tableId,
    row,
    column: atIndex,
    value: createEmptyCell(),
  }));

  await bulkInsertCells(siteId, newCells);

  // Update schema
  const columns: TableColumnDef[] = JSON.parse(schema.columns);
  const newColumn: TableColumnDef = {
    id: `col_${Date.now()}`,
    index: atIndex,
    header: header || String.fromCharCode(65 + atIndex),
    type: 'text',
  };

  const updatedColumns = columns
    .map((col) => ({
      ...col,
      index: col.index >= atIndex ? col.index + 1 : col.index,
    }))
    .concat(newColumn)
    .sort((a, b) => a.index - b.index);

  await updateTableSchema(siteId, tableId, {
    colCount: schema.colCount + 1,
    columns: JSON.stringify(updatedColumns),
  });
}

export async function deleteColumn(
  siteId: string,
  tableId: string,
  colIndex: number
): Promise<void> {
  const collection = await getCellsCollection(siteId);
  
  // Delete the column cells
  await collection.deleteMany({ tableId, column: colIndex });

  // Shift remaining columns left
  await collection.updateMany(
    { tableId, column: { $gt: colIndex } },
    { $inc: { column: -1 } }
  );

  // Update schema
  const schema = await getTableSchema(siteId, tableId);
  if (schema) {
    const columns: TableColumnDef[] = JSON.parse(schema.columns);
    const updatedColumns = columns
      .filter((col) => col.index !== colIndex)
      .map((col) => ({
        ...col,
        index: col.index > colIndex ? col.index - 1 : col.index,
      }));

    await updateTableSchema(siteId, tableId, {
      colCount: schema.colCount - 1,
      columns: JSON.stringify(updatedColumns),
    });
  }
}

// ============================================
// High-Level Operations
// ============================================

function buildGridFromCells(
  cells: (CellDocument & { _id: string })[],
  rowCount: number,
  colCount: number
): CellGrid {
  const grid: CellGrid = Array(rowCount)
    .fill(null)
    .map(() => Array(colCount).fill(null));

  for (const cell of cells) {
    if (cell.row >= 0 && cell.row < rowCount && cell.column >= 0 && cell.column < colCount) {
      grid[cell.row][cell.column] = {
        _id: cell._id,
        tableId: cell.tableId,
        row: cell.row,
        column: cell.column,
        value: parseCellValue(cell.value),
        rowSpan: cell.rowSpan,
        colSpan: cell.colSpan,
        mergedInto: cell.mergedInto,
      };
    }
  }

  return grid;
}

export async function getTableData(
  siteId: string,
  tableId: string
): Promise<{
  schema: ParsedSchema;
  grid: CellGrid;
} | null> {
  const schema = await getTableSchema(siteId, tableId);
  if (!schema) {
    return null;
  }

  const cells = await getTableCells(siteId, tableId);
  const grid = buildGridFromCells(cells, schema.rowCount, schema.colCount);

  const parsedSchema: ParsedSchema = {
    _id: schema._id,
    tableId: schema.tableId,
    rowCount: schema.rowCount,
    colCount: schema.colCount,
    columns: JSON.parse(schema.columns),
    settings: JSON.parse(schema.settings),
  };

  return { schema: parsedSchema, grid };
}

export async function createTable(
  siteId: string,
  tableId: string,
  initialRows = 5,
  initialCols = 5
): Promise<{
  schema: ParsedSchema;
  grid: CellGrid;
}> {
  // Create schema
  await createTableSchema(siteId, tableId, initialRows, initialCols);

  // Create all initial cells
  const cells: Array<{
    tableId: string;
    row: number;
    column: number;
    value: CellValue;
  }> = [];

  for (let row = 0; row < initialRows; row++) {
    for (let col = 0; col < initialCols; col++) {
      cells.push({
        tableId,
        row,
        column: col,
        value: createEmptyCell(),
      });
    }
  }

  await bulkInsertCells(siteId, cells);

  // Return the created table data
  const result = await getTableData(siteId, tableId);
  if (!result) {
    throw new Error('Failed to create table');
  }
  return result;
}

