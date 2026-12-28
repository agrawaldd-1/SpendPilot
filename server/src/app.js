import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { sendError, sendSuccess } from './utils/apiResponse.js';
import { AppError } from './utils/errors.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import expenseRoutes from './routes/expenseRoutes.js';
import budgetRoutes from './routes/budgetRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import teamRoutes from './routes/teamRoutes.js';
import auditRoutes from './routes/auditRoutes.js';
import integrationRoutes from './routes/integrationRoutes.js';
import oauthRoutes from './mcp/oauthRoutes.js';
import { authenticateMcpRequest } from './mcp/auth.js';
import { handleMcpRequest } from './mcp/transport.js';

const CLAUDE_MCP_ORIGINS = ['https://claude.ai', 'https://www.claude.ai', 'https://claude.com'];

function buildAllowedOrigins() {
  const origins = new Set(
    env.CLIENT_URL.split(',')
      .map((o) => o.trim().replace(/\/+$/, ''))
      .filter(Boolean)
  );
  if (env.PUBLIC_BASE_URL) {
    origins.add(env.PUBLIC_BASE_URL.trim().replace(/\/+$/, ''));
  }
  if (env.NODE_ENV === 'development' || env.NODE_ENV === 'test') {
    origins.add('http://localhost:5173');
    origins.add('http://127.0.0.1:5173');
    origins.add('http://localhost:5000');
  }
  return origins;
}

function validateMcpOrigin(allowedWebOrigins) {
  const mcpAllowed = new Set([...allowedWebOrigins, ...CLAUDE_MCP_ORIGINS]);
  return (req, res, next) => {
    const origin = req.headers.origin;
    if (!origin) return next();
    const normalized = origin.trim().replace(/\/+$/, '');
    if (mcpAllowed.has(normalized)) return next();
    return res.status(403).json({
      jsonrpc: '2.0',
      error: { code: -32003, message: 'Origin not allowed for MCP endpoint' },
      id: null,
    });
  };
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = buildAllowedOrigins();
  const mcpAndOAuthAllowed = new Set([...allowedOrigins, ...CLAUDE_MCP_ORIGINS]);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          formAction: ["'self'", 'https:', 'http:'],
        },
      },
    })
  );

  app.use((req, res, next) => {
    const isMcpOrOAuth =
      req.path.startsWith('/mcp') ||
      req.path.startsWith('/oauth') ||
      req.path.startsWith('/.well-known');

    const corsMiddleware = cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalized = origin.trim().replace(/\/+$/, '');
        const list = isMcpOrOAuth ? mcpAndOAuthAllowed : allowedOrigins;
        if (list.has(normalized)) {
          return callback(null, true);
        }
        return callback(new AppError('Origin not allowed by CORS', 403, 'CORS_FORBIDDEN'));
      },
      credentials: true,
      exposedHeaders: ['Mcp-Session-Id', 'WWW-Authenticate'],
    });

    return corsMiddleware(req, res, next);
  });

  app.use(express.json({ limit: '1mb' }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many authentication attempts', code: 'RATE_LIMITED' },
  });

  const oauthLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'too_many_requests', error_description: 'OAuth rate limit exceeded' },
  });

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many requests', code: 'RATE_LIMITED' },
  });

  app.get('/', (_req, res) => {
    return sendSuccess(res, {
      message: 'SpendPilot API and MCP Server',
      data: {
        name: 'SpendPilot',
        tagline: 'From conversation to controlled spending.',
        mcpEnabled: env.MCP_ENABLED,
        mcpEndpoint: '/mcp',
        aiInference: 'none',
      },
    });
  });

  app.get('/health', (_req, res) => {
    const isConnected = mongoose.connection.readyState === 1;
    const payload = {
      status: isConnected ? 'ok' : 'degraded',
      database: isConnected ? 'connected' : 'disconnected',
      mcpEnabled: env.MCP_ENABLED,
      timestamp: new Date().toISOString(),
    };
    if (!isConnected) {
      return sendError(res, {
        statusCode: 503,
        message: 'Database connection unavailable',
        code: 'DB_UNAVAILABLE',
        details: payload,
      });
    }
    return sendSuccess(res, {
      message: 'SpendPilot service is healthy',
      data: payload,
    });
  });

  // OAuth 2.1 Discovery, DCR, Authorize, and Token endpoints for Claude MCP
  app.use('/oauth', oauthLimiter);
  app.use('/', oauthRoutes);

  // Remote MCP Streamable HTTP endpoint
  if (env.MCP_ENABLED) {
    app.all(
      '/mcp',
      apiLimiter,
      validateMcpOrigin(allowedOrigins),
      authenticateMcpRequest,
      handleMcpRequest
    );
  }

  // REST API routes
  app.use('/api/auth', authLimiter, (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  }, authRoutes);
  app.use('/api/expenses', apiLimiter, expenseRoutes);
  app.use('/api/budgets', apiLimiter, budgetRoutes);
  app.use('/api', apiLimiter, dashboardRoutes);
  app.use('/api/team', apiLimiter, teamRoutes);
  app.use('/api/audit-logs', apiLimiter, auditRoutes);
  app.use('/api/integrations', apiLimiter, integrationRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
