/**
 * Standalone MongoDB API Server for Table Widget
 * 
 * This server bypasses Wix auth complexity by running independently
 * and connecting directly to MongoDB Atlas.
 */

import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { healthCheck, closeConnection } from './db.js';
import tableRoutes from './routes/table.js';
import cellRoutes from './routes/cell.js';
import rowRoutes from './routes/row.js';
import columnRoutes from './routes/column.js';

const app = express();
const PORT = process.env.PORT || 3001;

// ============================================
// Middleware
// ============================================

// CORS - Allow all origins for development
// In production, you'd want to restrict this
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-Site-Id', 'Authorization'],
}));

// Parse JSON bodies
app.use(express.json());

// Request logging
app.use((req: Request, _res: Response, next: NextFunction) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ============================================
// Routes
// ============================================

// Health check endpoint
app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    const isHealthy = await healthCheck();
    if (isHealthy) {
      res.json({ status: 'healthy', timestamp: new Date().toISOString() });
    } else {
      res.status(503).json({ status: 'unhealthy', timestamp: new Date().toISOString() });
    }
  } catch (error) {
    res.status(503).json({ 
      status: 'unhealthy', 
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString() 
    });
  }
});

// Table routes
app.use('/api/table', tableRoutes);

// Cell routes
app.use('/api/table/cell', cellRoutes);

// Row routes
app.use('/api/table/row', rowRoutes);

// Column routes
app.use('/api/table/column', columnRoutes);

// Root endpoint
app.get('/', (_req: Request, res: Response) => {
  res.json({
    name: 'Table API Server',
    version: '1.0.0',
    endpoints: {
      health: 'GET /api/health',
      getTable: 'GET /api/table/:tableId',
      updateCell: 'PUT /api/table/cell',
      insertRow: 'POST /api/table/row',
      deleteRow: 'DELETE /api/table/row',
      insertColumn: 'POST /api/table/column',
      deleteColumn: 'DELETE /api/table/column',
    },
    headers: {
      'X-Site-Id': 'Required for all table operations - identifies the site/user',
    },
  });
});

// 404 handler
app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[Server] Error:', err);
  res.status(500).json({ 
    error: 'Internal server error',
    details: err.message,
  });
});

// ============================================
// Server Startup
// ============================================

const server = app.listen(PORT, () => {
  console.log('');
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║           Table API Server                                 ║');
  console.log('╠════════════════════════════════════════════════════════════╣');
  console.log(`║  🚀 Server running at http://localhost:${PORT}              ║`);
  console.log('║                                                            ║');
  console.log('║  Endpoints:                                                ║');
  console.log('║    GET  /api/health          - Health check                ║');
  console.log('║    GET  /api/table/:tableId  - Get/create table            ║');
  console.log('║    PUT  /api/table/cell      - Update cell                 ║');
  console.log('║    POST /api/table/row       - Insert row                  ║');
  console.log('║    DEL  /api/table/row       - Delete row                  ║');
  console.log('║    POST /api/table/column    - Insert column               ║');
  console.log('║    DEL  /api/table/column    - Delete column               ║');
  console.log('╚════════════════════════════════════════════════════════════╝');
  console.log('');
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n[Server] Shutting down...');
  await closeConnection();
  server.close(() => {
    console.log('[Server] Goodbye!');
    process.exit(0);
  });
});

process.on('SIGTERM', async () => {
  console.log('\n[Server] Shutting down...');
  await closeConnection();
  server.close(() => {
    console.log('[Server] Goodbye!');
    process.exit(0);
  });
});

