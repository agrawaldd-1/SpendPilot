import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { signAuthJwt } from '../middleware/auth.js';
import { ROLES, SUPPORTED_CURRENCY } from '../utils/constants.js';
import { ConflictError, ForbiddenError, UnauthorizedError } from '../utils/errors.js';
import { recordAuditEvent } from './auditService.js';

export async function registerOwner({ businessName, ownerName, email, password }) {
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await User.findOne({ email: normalizedEmail }).lean();
  if (existing) {
    throw new ConflictError('An account with this email already exists', 'EMAIL_EXISTS');
  }

  const workspace = await Workspace.create({
    name: businessName.trim(),
    currency: SUPPORTED_CURRENCY,
    isActive: true,
  });

  const passwordHash = await bcrypt.hash(password, 12);

  let user;
  try {
    user = await User.create({
      name: ownerName.trim(),
      email: normalizedEmail,
      passwordHash,
      role: ROLES.ADMIN,
      workspaceId: workspace._id,
      isActive: true,
    });
  } catch (err) {
    await Workspace.deleteOne({ _id: workspace._id });
    throw err;
  }

  workspace.ownerId = user._id;
  await workspace.save();

  await recordAuditEvent({
    workspaceId: workspace._id,
    actorId: user._id,
    action: 'WORKSPACE_CREATED',
    entityType: 'Workspace',
    entityId: workspace._id,
    source: 'REST',
    metadata: { businessName: workspace.name },
  });

  const token = signAuthJwt(user);

  return {
    token,
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      workspaceId: workspace._id.toString(),
      isActive: user.isActive,
    },
    workspace: {
      id: workspace._id.toString(),
      name: workspace.name,
      currency: workspace.currency,
      ownerId: user._id.toString(),
    },
  };
}

export async function loginUser({ email, password }) {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!user) {
    throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const passwordMatch = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatch) {
    throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new ForbiddenError('Your account has been deactivated. Contact your workspace admin.', 'ACCOUNT_INACTIVE');
  }

  const workspace = await Workspace.findById(user.workspaceId).lean();
  if (!workspace || !workspace.isActive) {
    throw new ForbiddenError('Workspace is inactive or unavailable', 'WORKSPACE_INACTIVE');
  }

  const token = signAuthJwt(user);

  return {
    token,
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      workspaceId: user.workspaceId.toString(),
      isActive: user.isActive,
    },
    workspace: {
      id: workspace._id.toString(),
      name: workspace.name,
      currency: workspace.currency,
      ownerId: workspace.ownerId?.toString() || null,
    },
  };
}
