const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const winston = require('winston');
const Joi = require('joi');
require('dotenv').config();

// ========================================
// Configuration
// ========================================
const PORT = process.env.PORT || 8080;
const DB_CONFIG = {
  host: process.env.DB_HOST || 'inventorydb',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'inventory',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
};

// ========================================
// Logger Setup
// ========================================
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    })
  ]
});

// ========================================
// Database Connection Pool
// ========================================
const pool = new Pool(DB_CONFIG);

pool.on('connect', () => {
  logger.info('Database connected successfully');
});

pool.on('error', (err) => {
  logger.error('Unexpected database error:', err);
});

// Initialize database
async function initDatabase() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS items (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        quantity INTEGER DEFAULT 0,
        price DECIMAL(10, 2),
        category VARCHAR(100),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    logger.info('Database table initialized');
  } catch (error) {
    logger.error('Database initialization error:', error);
  }
}

// ========================================
// Express App Setup
// ========================================
const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Request logging
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`, {
    ip: req.ip,
    userAgent: req.get('user-agent')
  });
  next();
});

// ========================================
// Validation Schemas
// ========================================
const itemSchema = Joi.object({
  name: Joi.string().required().min(1).max(255),
  description: Joi.string().allow('').max(1000),
  quantity: Joi.number().integer().min(0).default(0),
  price: Joi.number().min(0),
  category: Joi.string().max(100)
});

// ========================================
// Health Checks
// ========================================
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({
      status: 'healthy',
      service: 'inventory-app',
      database: 'connected',
      timestamp: new Date().toISOString(),
      uptime: process.uptime()
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      service: 'inventory-app',
      database: 'disconnected',
      error: error.message
    });
  }
});

app.get('/ready', (req, res) => {
  res.status(200).json({
    status: 'ready',
    service: 'inventory-app'
  });
});

// ========================================
// API Routes
// ========================================

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'Inventory Management Service',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      ready: '/ready',
      items: {
        list: 'GET /items',
        get: 'GET /items/:id',
        create: 'POST /items',
        update: 'PUT /items/:id',
        delete: 'DELETE /items/:id'
      }
    }
  });
});

// Get all items
app.get('/items', async (req, res) => {
  try {
    const { category, limit = 100, offset = 0 } = req.query;
    let query = 'SELECT * FROM items';
    const params = [];

    if (category) {
      query += ' WHERE category = $1';
      params.push(category);
    }

    query += ' ORDER BY created_at DESC LIMIT $' + (params.length + 1) + ' OFFSET $' + (params.length + 2);
    params.push(limit, offset);

    const result = await pool.query(query, params);
    
    res.json({
      success: true,
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    logger.error('Error fetching items:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch items',
      message: error.message
    });
  }
});

// Get single item
app.get('/items/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('SELECT * FROM items WHERE id = $1', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Item not found'
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    logger.error('Error fetching item:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch item',
      message: error.message
    });
  }
});

// Create new item
app.post('/items', async (req, res) => {
  try {
    const { error, value } = itemSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.details
      });
    }

    const { name, description, quantity, price, category } = value;
    const result = await pool.query(
      'INSERT INTO items (name, description, quantity, price, category) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [name, description, quantity, price, category]
    );

    logger.info('Item created:', result.rows[0]);
    res.status(201).json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    logger.error('Error creating item:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create item',
      message: error.message
    });
  }
});

// Update item
app.put('/items/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { error, value } = itemSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.details
      });
    }

    const { name, description, quantity, price, category } = value;
    const result = await pool.query(
      'UPDATE items SET name = $1, description = $2, quantity = $3, price = $4, category = $5, updated_at = CURRENT_TIMESTAMP WHERE id = $6 RETURNING *',
      [name, description, quantity, price, category, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Item not found'
      });
    }

    logger.info('Item updated:', result.rows[0]);
    res.json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    logger.error('Error updating item:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update item',
      message: error.message
    });
  }
});

// Delete item
app.delete('/items/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM items WHERE id = $1 RETURNING *', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Item not found'
      });
    }

    logger.info('Item deleted:', result.rows[0]);
    res.json({
      success: true,
      message: 'Item deleted successfully',
      data: result.rows[0]
    });
  } catch (error) {
    logger.error('Error deleting item:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete item',
      message: error.message
    });
  }
});

// ========================================
// Error Handling
// ========================================
app.use((err, req, res, next) => {
  logger.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal Server Error',
    message: err.message
  });
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Not Found',
    message: `Route ${req.method} ${req.path} not found`
  });
});

// ========================================
// Server Startup
// ========================================
const server = app.listen(PORT, async () => {
  logger.info(`🚀 Inventory App started on port ${PORT}`);
  logger.info(`🗄️  Database: ${DB_CONFIG.host}:${DB_CONFIG.port}/${DB_CONFIG.database}`);
  logger.info(`🏥 Health check: http://localhost:${PORT}/health`);
  
  await initDatabase();
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully...');
  server.close(async () => {
    await pool.end();
    logger.info('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully...');
  server.close(async () => {
    await pool.end();
    logger.info('Server closed');
    process.exit(0);
  });
});

module.exports = app;
