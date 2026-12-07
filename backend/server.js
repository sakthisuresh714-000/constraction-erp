
require('dotenv').config();

const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const connectDB = require('./src/config/db');
const { loadPermissions } = require('./src/config/permissionStore');
const errorHandler = require('./src/middleware/error');
const createRateLimiter = require('./src/middleware/rateLimit');
const { sanitizeRequest, isValidId } = require('./src/utils/sanitize');

// Environment validation
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be configured with at least 32 characters');
}

const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
if (
  process.env.NODE_ENV === 'production' &&
  (!mongoUri || !process.env.CLIENT_URL)
) {
  throw new Error('Production requires MONGO_URI (or MONGODB_URI) and CLIENT_URL');
}

const app = express();
app.disable('x-powered-by');

// Allowed frontend origins
const allowedOrigins = (
  process.env.CLIENT_URL ||
  'http://localhost:5173,http://localhost:3000,https://constraction-erp.vercel.app'
)
  .split(',')
  .map((value) => value.trim().replace(/\/$/, ''))
  .filter(Boolean);

// CORS configuration
const corsOptions = {
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin.replace(/\/$/, ''))) {
      return callback(null, true);
    }

    const err = new Error('Not allowed by CORS');
    err.status = 403;
    return callback(err);
  },
  credentials: true,
  methods: [
    'GET',
    'POST',
    'PUT',
    'PATCH',
    'DELETE',
    'OPTIONS'
  ],
  allowedHeaders: [
    'Content-Type',
    'Authorization'
  ]
};

// Security middleware
app.use(helmet({
  crossOriginResourcePolicy: false
}));

// CORS must execute before API routes
app.use(cors(corsOptions));

// JSON middleware
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(sanitizeRequest);

// General API rate limiting
app.use('/api', createRateLimiter({
  windowMs: 60 * 1000,
  max: 400,
  message: 'Too many API requests, please slow down.'
}));

// Logger
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Health check
app.get('/api/health', (req, res) => {
  const mongoose = require('mongoose');
  res.json({
    ok: mongoose.connection.readyState === 1,
    dbState: mongoose.connection.readyState,
    uptimeSeconds: Math.round(process.uptime()),
    name: 'Construction ERP API',
  });
});

// API routes
app.use('/api/auth', require('./src/routes/authRoutes'));
app.use('/api/notifications', require('./src/routes/notificationRoutes'));
app.use('/api/payroll', require('./src/routes/payrollRoutes'));
app.use('/api/audit-logs', require('./src/routes/auditLogRoutes'));
app.use('/api/users', require('./src/routes/userRoutes'));
app.use('/api/roles', require('./src/routes/roleRoutes'));
app.use('/api/dashboard', require('./src/routes/dashboardRoutes'));
app.use('/api/reports', require('./src/routes/reportRoutes'));
app.use('/api/projects', require('./src/routes/projectRoutes'));
app.use('/api/tasks', require('./src/routes/taskRoutes'));
app.use('/api/site-reports', require('./src/routes/siteReportRoutes'));
app.use('/api/employees', require('./src/routes/employeeRoutes'));
app.use('/api/attendance', require('./src/routes/attendanceRoutes'));
app.use('/api/materials', require('./src/routes/materialRoutes'));
app.use('/api/stock', require('./src/routes/stockRoutes'));
app.use('/api/purchase-requests', require('./src/routes/purchaseRequestRoutes'));
app.use('/api/quotations', require('./src/routes/quotationRoutes'));
app.use('/api/purchase-orders', require('./src/routes/purchaseOrderRoutes'));
app.use('/api/parties', require('./src/routes/partyRoutes'));
app.use('/api/transactions', require('./src/routes/transactionRoutes'));
app.use('/api/quality', require('./src/routes/qualityRoutes'));
app.use('/api/safety', require('./src/routes/safetyRoutes'));
app.use('/api/equipment', require('./src/routes/equipmentRoutes'));
app.use('/api/documents', require('./src/routes/documentRoutes'));
app.use('/api/boq', require('./src/routes/boqRoutes'));
app.use('/api/contractor-bills', require('./src/routes/contractorBillRoutes'));

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
});

// Global error handler
app.use(errorHandler);

// Server port
const PORT = process.env.PORT || 5000;

// Database connection and server startup
connectDB()
  .then(loadPermissions)
  .then(() => {
    const server = http.createServer(app);

    // Socket.IO configuration
    const io = new Server(server, {
      cors: {
        origin: allowedOrigins,
        credentials: true,
        methods: ['GET', 'POST']
      }
    });

    // Socket authentication
    io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth?.token;
        if (!token || typeof token !== 'string') return next(new Error('Unauthorized'));
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        if (!isValidId(payload?.id)) return next(new Error('Unauthorized'));

        const user = await require('./src/models/User')
          .findById(payload.id)
          .select('_id isActive +tokenVersion');

        if (!user || !user.isActive || (payload.tv ?? 0) !== (user.tokenVersion ?? 0)) {
          return next(new Error('Unauthorized'));
        }

        socket.userId = String(user._id);

        next();
      } catch {
        next(new Error('Unauthorized'));
      }
    });

    // Socket connection
    io.on('connection', (socket) => {
      socket.join(`user:${socket.userId}`);
    });

    global.io = io;

    server.listen(PORT, () => {
      console.log(`API running on port ${PORT}`);
      console.log('Allowed frontend origins:', allowedOrigins);
      if (process.env.NODE_ENV !== 'test') {
        const { runAlertScan } = require('./src/utils/alerts');
        setTimeout(() => runAlertScan().catch(() => {}), 15000);
        setInterval(() => runAlertScan().catch(() => {}), 6 * 60 * 60 * 1000);
      }
    });
  })
  .catch((err) => {
    console.error('Startup failed:', err.message);
    process.exit(1);
  });
