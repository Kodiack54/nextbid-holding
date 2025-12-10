/**
 * NextBid Master KPI Dashboard
 *
 * Central control panel for managing 20 tradeline servers on the Engine droplet.
 * Communicates with the Patcher (7101) for server control and config management.
 *
 * Port: 7500
 */

require('dotenv').config();
const express = require('express');
const expressLayouts = require('express-ejs-layouts');
const path = require('path');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 7500;

// Patcher service URL
const PATCHER_URL = process.env.PATCHER_URL || 'http://localhost:7101';

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(expressLayouts);
app.set('layout', 'layout');

// Request logging
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.path}`);
  next();
});

// Helper: Call Patcher API
async function callPatcher(endpoint, method = 'GET', data = null) {
  try {
    const config = {
      method,
      url: `${PATCHER_URL}${endpoint}`,
      headers: { 'Content-Type': 'application/json' }
    };
    if (data && (method === 'POST' || method === 'PUT')) {
      config.data = data;
    }
    const response = await axios(config);
    return response.data;
  } catch (error) {
    console.error(`Patcher API error: ${error.message}`);
    return { success: false, error: error.message };
  }
}

// ============================================================
// SERVER DATA (Development & Portal Servers)
// ============================================================

const devServers = [
  { name: 'NextBid Dev-Live', type: 'Development', port: 3099, host: '161.35.229.220', description: 'Primary development and testing environment', live: true },
  { name: 'NextBid Patcher', type: 'Orchestrator', port: 7101, host: '134.199.209.140', description: 'Deployment orchestrator and config server', live: true },
  { name: 'NextBid Gateway', type: 'Gateway', port: 8000, host: '64.23.151.201', description: 'Engine server gateway and routing', live: true }
];

const portalServers = [
  { name: 'NextBidder', type: 'User Portal', port: 4000, host: '146.190.169.112', description: 'Bidder portal for subcontractors', live: true },
  { name: 'NextTech', type: 'Tech Portal', port: 4001, host: '146.190.169.112', description: 'Technical dashboard and analytics', live: false },
  { name: 'NextBid', type: 'Main Portal', port: 4002, host: '146.190.169.112', description: 'Main NextBid application portal', live: false },
  { name: 'NextSource', type: 'Source Portal', port: 4003, host: '146.190.169.112', description: 'Discovery sources management', live: false }
];

// ============================================================
// DASHBOARD ROUTES
// ============================================================

/**
 * Main dashboard page
 */
app.get('/', async (req, res) => {
  try {
    // Fetch data from Patcher
    const [healthAll, tradelines, registryStats] = await Promise.all([
      callPatcher('/server/health-all'),
      callPatcher('/tradelines'),
      callPatcher('/registry/stats')
    ]);

    res.render('index', {
      title: 'Dashboard',
      healthAll,
      tradelines: tradelines.tradelines || [],
      devServers,
      portalServers,
      registryStats: registryStats.stats || {},
      patcherUrl: PATCHER_URL
    });
  } catch (error) {
    res.render('index', {
      title: 'Dashboard',
      error: error.message,
      healthAll: { success: false },
      tradelines: [],
      devServers,
      portalServers,
      registryStats: {},
      patcherUrl: PATCHER_URL
    });
  }
});

/**
 * Tradelines management page
 */
app.get('/tradelines', async (req, res) => {
  try {
    const [tradelines, healthAll] = await Promise.all([
      callPatcher('/tradelines'),
      callPatcher('/server/health-all')
    ]);

    res.render('tradelines', {
      title: 'Tradeline Management',
      tradelines: tradelines.tradelines || [],
      healthAll,
      patcherUrl: PATCHER_URL
    });
  } catch (error) {
    res.render('tradelines', {
      title: 'Tradeline Management',
      error: error.message,
      tradelines: [],
      healthAll: { success: false },
      patcherUrl: PATCHER_URL
    });
  }
});

// ============================================================
// API ROUTES (Proxy to Patcher)
// ============================================================

/**
 * Server control actions
 */
app.post('/api/server/:action/:tradeline?', async (req, res) => {
  const { action, tradeline } = req.params;

  let endpoint;
  switch (action) {
    case 'start':
      endpoint = `/server/start/${tradeline}`;
      break;
    case 'stop':
      endpoint = `/server/stop/${tradeline}`;
      break;
    case 'restart':
      endpoint = `/server/restart/${tradeline}`;
      break;
    case 'launch-all':
      endpoint = '/server/launch-all';
      break;
    case 'stop-all':
      endpoint = '/server/stop-all';
      break;
    case 'restart-all':
      endpoint = '/server/restart-all';
      break;
    default:
      return res.status(400).json({ success: false, error: 'Invalid action' });
  }

  const result = await callPatcher(endpoint, 'POST');
  res.json(result);
});

/**
 * Get server status
 */
app.get('/api/server/status/:tradeline?', async (req, res) => {
  const { tradeline } = req.params;
  const endpoint = tradeline ? `/server/status/${tradeline}` : '/server/health-all';
  const result = await callPatcher(endpoint);
  res.json(result);
});

/**
 * Get server logs
 */
app.get('/api/server/logs/:tradeline', async (req, res) => {
  const { tradeline } = req.params;
  const lines = req.query.lines || 50;
  const result = await callPatcher(`/server/logs/${tradeline}?lines=${lines}`);
  res.json(result);
});

/**
 * Get health check for all servers
 */
app.get('/api/health-all', async (req, res) => {
  const result = await callPatcher('/server/health-all');
  res.json(result);
});

/**
 * Get tradelines list
 */
app.get('/api/tradelines', async (req, res) => {
  const result = await callPatcher('/tradelines');
  res.json(result);
});

/**
 * Get tradeline config
 */
app.get('/api/config/:tradeline', async (req, res) => {
  const { tradeline } = req.params;
  const result = await callPatcher(`/config/${tradeline}`);
  res.json(result);
});

/**
 * Get registry stats
 */
app.get('/api/registry/stats', async (req, res) => {
  const result = await callPatcher('/registry/stats');
  res.json(result);
});

/**
 * Get deployment history
 */
app.get('/api/history', async (req, res) => {
  const limit = req.query.limit || 20;
  const result = await callPatcher(`/history?limit=${limit}`);
  res.json(result);
});

/**
 * Deploy to tradeline
 */
app.post('/api/deploy/:tradeline', async (req, res) => {
  const { tradeline } = req.params;
  const result = await callPatcher(`/patch/${tradeline}`, 'POST', req.body);
  res.json(result);
});

/**
 * Deploy all tradelines
 */
app.post('/api/deploy-all', async (req, res) => {
  const result = await callPatcher('/patch/all', 'POST', req.body);
  res.json(result);
});

/**
 * Health check
 */
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'nextbid-dashboard',
    port: PORT,
    patcherUrl: PATCHER_URL,
    timestamp: new Date().toISOString()
  });
});

// Error handling
app.use((err, req, res, next) => {
  console.error(`[Error] ${err.message}`);
  res.status(500).json({ error: 'Internal server error', message: err.message });
});

// Start server
app.listen(PORT, () => {
  console.log(`
+---------------------------------------------------------------+
|                                                               |
|   NextBid Master KPI Dashboard                                |
|                                                               |
|   Port: ${PORT}                                                  |
|   Patcher: ${PATCHER_URL.padEnd(42)}    |
|                                                               |
|   Dashboard: http://localhost:${PORT}                            |
|                                                               |
+---------------------------------------------------------------+
  `);
});

module.exports = app;
