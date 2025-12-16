/**
 * Type definitions for the table API
 */

// ============================================
// Cell Value Types
// ============================================

export interface TextCellValue {
  type: 'text';
  content: string;
}

export interface NumberCellValue {
  type: 'number';
  content: number;
  format?: {
    decimals?: number;
    currency?: string;
    percentage?: boolean;
  };
}

export interface DateCellValue {
  type: 'date';
  content: string;
  format?: string;
}

export interface BooleanCellValue {
  type: 'boolean';
  content: boolean;
}

export interface RichTextCellValue {
  type: 'richtext';
  content: string;
}

export interface LinkCellValue {
  type: 'link';
  content: {
    url: string;
    text?: string;
    target?: '_blank' | '_self';
  };
}

export interface ImageCellValue {
  type: 'image';
  content: {
    src: string;
    alt?: string;
    width?: number;
    height?: number;
  };
}

export interface EmptyCellValue {
  type: 'empty';
  content: null;
}

export type CellValue =
  | TextCellValue
  | NumberCellValue
  | DateCellValue
  | BooleanCellValue
  | RichTextCellValue
  | LinkCellValue
  | ImageCellValue
  | EmptyCellValue;

export type CellValueType = CellValue['type'];

// ============================================
// MongoDB Document Types
// ============================================

export interface CellDocument {
  _id?: any;
  tableId: string;
  row: number;
  column: number;
  value: string;
  rowSpan?: number;
  colSpan?: number;
  mergedInto?: string;
  style?: string;
}

export interface SchemaDocument {
  _id?: any;
  tableId: string;
  rowCount: number;
  colCount: number;
  columns: string;
  settings: string;
}

export interface SiteRegistration {
  _id?: any;
  siteId: string;
  instanceId?: string;
  databaseName: string;
  createdAt: Date;
  updatedAt: Date;
  metadata?: Record<string, unknown>;
}

// ============================================
// API Types
// ============================================

export interface TableColumnDef {
  id: string;
  index: number;
  header: string;
  width?: number;
  type?: CellValueType;
}

export interface TableSettings {
  defaultSort?: {
    columnIndex: number;
    direction: 'asc' | 'desc';
  };
}

export interface ParsedCell {
  _id: string;
  tableId: string;
  row: number;
  column: number;
  value: CellValue;
  rowSpan?: number;
  colSpan?: number;
  mergedInto?: string;
}

export interface ParsedSchema {
  _id: string;
  tableId: string;
  rowCount: number;
  colCount: number;
  columns: TableColumnDef[];
  settings: TableSettings;
}

export type CellGrid = (ParsedCell | null)[][];

export interface TableData {
  schema: ParsedSchema;
  grid: CellGrid;
}

// ============================================
// Helper Functions
// ============================================

export function createEmptyCell(): EmptyCellValue {
  return { type: 'empty', content: null };
}

export function stringifyCellValue(value: CellValue): string {
  return JSON.stringify(value);
}

export function parseCellValue(json: string): CellValue {
  try {
    return JSON.parse(json) as CellValue;
  } catch {
    return createEmptyCell();
  }
}

export function createDefaultColumns(count: number): TableColumnDef[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `col_${index}`,
    index,
    header: getColumnLabel(index),
    type: 'text' as const,
  }));
}

function getColumnLabel(index: number): string {
  let label = '';
  let num = index;
  
  while (num >= 0) {
    label = String.fromCharCode((num % 26) + 65) + label;
    num = Math.floor(num / 26) - 1;
  }
  
  return label;
}

