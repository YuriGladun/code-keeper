const express = require('express');
const { Pool } = require('pg');
const amqp = require('amqplib');
const cors = require('cors');
const winston = require('winston');
const Joi = require('joi');
require('dotenv').config();

// ========================================
// Configuration
// ========================================
const PORT = process.env.PORT || 8081;
const DB_CONFIG = {
  host: process.env.DB_HOST || 'billingdb',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'billing',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
};

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://admin:admin@rabbitmq:5672';
const QUEUE_NAME = 'billing_queue';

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
      CREATE TABLE IF NOT EXISTS invoices (
        id SERIAL PRIMARY KEY,
        customer_name VARCHAR(255) NOT NULL,
        amount DECIMAL(10, 2) NOT NULL,
        status VARCHAR(50) DEFAULT 'pending',
        description TEXT,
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
// RabbitMQ Connection
// ========================================
let rabbitConnection = null;
let rabbitChannel = null;

async function connectRabbitMQ() {
  try {
    rabbitConnection = await amqp.connect(RABBITMQ_URL);
    rabbitChannel = await rabbitConnection.createChannel();
    await rabbitChannel.assertQueue(QUEUE_NAME, { durable: true });
    
    logger.info('RabbitMQ connected successfully');
    logger.info(`Listening on queue: ${QUEUE_NAME}`);
    
    // Start consuming messages
    rabbitChannel.consume(QUEUE_NAME, async (msg) => {
      if (msg) {
        try {
          const data = JSON.parse(msg.content.toString());
          logger.info('Received message from queue:', data);
          
          // Process billing message
          await processBillingMessage(data);
          
          // Acknowledge message
          rabbitChannel.ack(msg);
        } catch (error) {
          logger.error('Error processing message:', error);
          // Reject and requeue message
          rabbitChannel.nack(msg, false, true);
        }
      }
    });
    
    return true;
  } catch (error) {
    logger.error('RabbitMQ connection error:', error);
    return false;
  }
}

async function processBillingMessage(data) {
  try {
    // Example: Create invoice from message
    const { customer_name, amount, description } = data;
    
    const result = await pool.query(
      'INSERT INTO invoices (customer_name, amount, description, status) VALUES ($1, $2, $3, $4) RETURNING *',
      [customer_name, amount, description, 'processing']
    );
    
    logger.info('Invoice created from queue message:', result.rows[0]);
  } catch (error) {
    logger.error('Error processing billing message:', error);
    throw error;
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
const invoiceSchema = Joi.object({
  customer_name: Joi.string().required().min(1).max(255),
  amount: Joi.number().required().min(0),
  description: Joi.string().allow('').max(1000),
  status: Joi.string().valid('pending', 'paid', 'cancelled').default('pending')
});

// ========================================
// Health Checks
// ========================================
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    const rabbitStatus = rabbitChannel ? 'connected' : 'disconnected';
    
    res.status(200).json({
      status: 'healthy',
      service: 'billing-app',
      database: 'connected',
      rabbitmq: rabbitStatus,
      timestamp: new Date().toISOString(),
      uptime: process.uptime()
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      service: 'billing-app',
      database: 'disconnected',
      error: error.message
    });
  }
});

app.get('/ready', (req, res) => {
  res.status(200).json({
    status: 'ready',
    service: 'billing-app'
  });
});

// ========================================
// API Routes
// ========================================

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'Billing Management Service',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      ready: '/ready',
      invoices: {
        list: 'GET /invoices',
        get: 'GET /invoices/:id',
        create: 'POST /invoices',
        update: 'PUT /invoices/:id',
        delete: 'DELETE /invoices/:id'
      }
    }
  });
});

// Get all invoices
app.get('/invoices', async (req, res) => {
  try {
    const { status, limit = 100, offset = 0 } = req.query;
    let query = 'SELECT * FROM invoices';
    const params = [];

    if (status) {
      query += ' WHERE status = $1';
      params.push(status);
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
    logger.error('Error fetching invoices:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch invoices',
      message: error.message
    });
  }
});

// Get single invoice
app.get('/invoices/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('SELECT * FROM invoices WHERE id = $1', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Invoice not found'
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    logger.error('Error fetching invoice:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch invoice',
      message: error.message
    });
  }
});

// Create new invoice
app.post('/invoices', async (req, res) => {
  try {
    const { error, value } = invoiceSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.details
      });
    }

    const { customer_name, amount, description, status } = value;
    const result = await pool.query(
      'INSERT INTO invoices (customer_name, amount, description, status) VALUES ($1, $2, $3, $4) RETURNING *',
      [customer_name, amount, description, status]
    );

    logger.info('Invoice created:', result.rows[0]);
    res.status(201).json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    logger.error('Error creating invoice:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create invoice',
      message: error.message
    });
  }
});

// Update invoice
app.put('/invoices/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { error, value } = invoiceSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.details
      });
    }

    const { customer_name, amount, description, status } = value;
    const result = await pool.query(
      'UPDATE invoices SET customer_name = $1, amount = $2, description = $3, status = $4, updated_at = CURRENT_TIMESTAMP WHERE id = $5 RETURNING *',
      [customer_name, amount, description, status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Invoice not found'
      });
    }

    logger.info('Invoice updated:', result.rows[0]);
    res.json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    logger.error('Error updating invoice:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update invoice',
      message: error.message
    });
  }
});

// Delete invoice
app.delete('/invoices/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM invoices WHERE id = $1 RETURNING *', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Invoice not found'
      });
    }

    logger.info('Invoice deleted:', result.rows[0]);
    res.json({
      success: true,
      message: 'Invoice deleted successfully',
      data: result.rows[0]
    });
  } catch (error) {
    logger.error('Error deleting invoice:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete invoice',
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
  logger.info(`🚀 Billing App started on port ${PORT}`);
  logger.info(`🗄️  Database: ${DB_CONFIG.host}:${DB_CONFIG.port}/${DB_CONFIG.database}`);
  logger.info(`🐰 RabbitMQ: ${RABBITMQ_URL}`);
  logger.info(`🏥 Health check: http://localhost:${PORT}/health`);
  
  await initDatabase();
  await connectRabbitMQ();
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully...');
  server.close(async () => {
    if (rabbitChannel) await rabbitChannel.close();
    if (rabbitConnection) await rabbitConnection.close();
    await pool.end();
    logger.info('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully...');
  server.close(async () => {
    if (rabbitChannel) await rabbitChannel.close();
    if (rabbitConnection) await rabbitConnection.close();
    await pool.end();
    logger.info('Server closed');
    process.exit(0);
  });
});

module.exports = app;
