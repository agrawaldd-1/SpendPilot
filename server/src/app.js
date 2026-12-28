import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { sendSuccess } from './utils/apiResponse.js';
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

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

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

  const allowedOrigins = env.CLIENT_URL.split(',').map((o) => o.trim());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin) || env.NODE_ENV === 'development') {
          return callback(null, true);
        }
        return callback(null, true);
      },
      credentials: true,
      exposedHeaders: ['Mcp-Session-Id', 'WWW-Authenticate'],
    })
  );

  app.use(express.json({ limit: '1mb' }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many authentication attempts', code: 'RATE_LIMITED' },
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
    const dbState = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
    return sendSuccess(res, {
      message: 'SpendPilot service is healthy',
      data: {
        status: 'ok',
        database: dbState,
        mcpEnabled: env.MCP_ENABLED,
        timestamp: new Date().toISOString(),
      },
    });
  });

  // OAuth 2.1 Discovery, DCR, Authorize, and Token endpoints for Claude MCP
  app.use('/', oauthRoutes);

  // Remote MCP Streamable HTTP endpoint
  if (env.MCP_ENABLED) {
    app.all('/mcp', apiLimiter, authenticateMcpRequest, handleMcpRequest);
  }

  // REST API routes
  app.use('/api/auth', authLimiter, authRoutes);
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
