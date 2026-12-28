import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

export function signAuthJwt(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      workspaceId: user.workspaceId.toString(),
      role: user.role,
      tokenType: 'session',
    },
    env.JWT_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: env.JWT_EXPIRES_IN,
      issuer: env.PUBLIC_BASE_URL,
      audience: 'spendpilot-web',
    }
  );
}

export async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing or invalid authorization header', 'MISSING_TOKEN');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new UnauthorizedError('Empty authorization token', 'MISSING_TOKEN');
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.JWT_SECRET, {
        algorithms: ['HS256'],
        issuer: env.PUBLIC_BASE_URL,
        audience: 'spendpilot-web',
      });
    } catch {
      throw new UnauthorizedError('Invalid or expired session token', 'INVALID_TOKEN');
    }

    if (!decoded?.sub || decoded?.tokenType !== 'session') {
      throw new UnauthorizedError('Invalid token payload', 'INVALID_TOKEN');
    }

    const user = await User.findById(decoded.sub).lean();
    if (!user) {
      throw new UnauthorizedError('Account not found', 'USER_NOT_FOUND');
    }
    if (!user.isActive) {
      throw new ForbiddenError('Your account has been deactivated', 'ACCOUNT_INACTIVE');
    }

    const workspace = await Workspace.findById(user.workspaceId).lean();
    if (!workspace || !workspace.isActive) {
      throw new ForbiddenError('Workspace is inactive or unavailable', 'WORKSPACE_INACTIVE');
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      workspaceId: user.workspaceId.toString(),
      isActive: user.isActive,
    };
    req.workspace = {
      id: workspace._id.toString(),
      name: workspace.name,
      ownerId: workspace.ownerId?.toString() || null,
      currency: workspace.currency,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required', 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ForbiddenError('Insufficient permissions for this action', 'FORBIDDEN'));
    }
    return next();
  };
}
