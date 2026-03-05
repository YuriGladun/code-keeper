const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const cors = require('cors');
const winston = require('winston');
require('dotenv').config();

// ========================================
// Configuration
// ========================================
const PORT = process.env.PORT || 3000;
const INVENTORY_SERVICE_URL = process.env.INVENTORY_SERVICE_URL || 'http://inventory-app:8080';
const BILLING_SERVICE_URL = process.env.BILLING_SERVICE_URL || 'http://billing-app:8081';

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
// Health Check
// ========================================
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    service: 'api-gateway',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

app.get('/ready', (req, res) => {
  res.status(200).json({
    status: 'ready',
    service: 'api-gateway'
  });
});

// ========================================
// API Routes
// ========================================

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'API Gateway for Microservices',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      ready: '/ready',
      inventory: '/api/inventory/*',
      billing: '/api/billing/*'
    }
  });
});

// Inventory Service Proxy
app.use('/api/inventory', createProxyMiddleware({
  target: INVENTORY_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: {
    '^/api/inventory': ''
  },
  onProxyReq: (proxyReq, req) => {
    logger.info(`Proxying to Inventory Service: ${req.method} ${req.path}`);
  },
  onError: (err, req, res) => {
    logger.error('Inventory Service proxy error:', err);
    res.status(503).json({
      error: 'Inventory Service unavailable',
      message: err.message
    });
  }
}));

// Billing Service Proxy
app.use('/api/billing', createProxyMiddleware({
  target: BILLING_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: {
    '^/api/billing': ''
  },
  onProxyReq: (proxyReq, req) => {
    logger.info(`Proxying to Billing Service: ${req.method} ${req.path}`);
  },
  onError: (err, req, res) => {
    logger.error('Billing Service proxy error:', err);
    res.status(503).json({
      error: 'Billing Service unavailable',
      message: err.message
    });
  }
}));

// ========================================
// Error Handling
// ========================================
app.use((err, req, res, next) => {
  logger.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: err.message
  });
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.path} not found`
  });
});

// ========================================
// Server Startup
// ========================================
const server = app.listen(PORT, () => {
  logger.info(`🚀 API Gateway started on port ${PORT}`);
  logger.info(`📡 Inventory Service: ${INVENTORY_SERVICE_URL}`);
  logger.info(`💰 Billing Service: ${BILLING_SERVICE_URL}`);
  logger.info(`🏥 Health check: http://localhost:${PORT}/health`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully...');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully...');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

module.exports = app;
