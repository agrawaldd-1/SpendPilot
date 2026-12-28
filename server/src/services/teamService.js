import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Expense } from '../models/Expense.js';
import { Workspace } from '../models/Workspace.js';
import { ROLES } from '../utils/constants.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { recordAuditEvent } from './auditService.js';

export async function listTeamMembers(actor, { search } = {}) {
  if (actor.role !== ROLES.ADMIN) {
    throw new ForbiddenError('Only administrators can view team members', 'FORBIDDEN');
  }

  const filter = { workspaceId: actor.workspaceId };
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { email: regex }];
  }

  const users = await User.find(filter).sort({ createdAt: -1 }).lean();

  const counts = await Expense.aggregate([
    {
      $match: {
        workspaceId: new mongoose.Types.ObjectId(actor.workspaceId),
        deletedAt: null,
      },
    },
    {
      $group: {
        _id: '$createdBy',
        expenseCount: { $sum: 1 },
        totalMinor: { $sum: '$amountMinor' },
      },
    },
  ]);

  const countMap = new Map(counts.map((c) => [c._id.toString(), c]));

  return users.map((u) => {
    const stats = countMap.get(u._id.toString()) || { expenseCount: 0, totalMinor: 0 };
    return {
      id: u._id.toString(),
      name: u.name,
      email: u.email,
      role: u.role,
      isActive: u.isActive,
      createdAt: u.createdAt,
      expenseCount: stats.expenseCount,
      totalMinor: stats.totalMinor,
    };
  });
}

export async function createEmployee(actor, { name, email, password }) {
  if (actor.role !== ROLES.ADMIN) {
    throw new ForbiddenError('Only administrators can create employee accounts', 'FORBIDDEN');
  }

  const normalizedEmail = email.toLowerCase().trim();
  const existing = await User.findOne({ email: normalizedEmail }).lean();
  if (existing) {
    throw new ConflictError('An account with this email already exists', 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const employee = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: ROLES.EMPLOYEE,
    workspaceId: actor.workspaceId,
    isActive: true,
  });

  await recordAuditEvent({
    workspaceId: actor.workspaceId,
    actorId: actor.id,
    action: 'EMPLOYEE_CREATED',
    entityType: 'User',
    entityId: employee._id,
    source: 'REST',
    metadata: { email: employee.email, role: employee.role },
  });

  return {
    id: employee._id.toString(),
    name: employee.name,
    email: employee.email,
    role: employee.role,
    isActive: employee.isActive,
    createdAt: employee.createdAt,
    expenseCount: 0,
    totalMinor: 0,
  };
}

export async function updateEmployeeStatus(actor, targetUserId, isActive) {
  if (actor.role !== ROLES.ADMIN) {
    throw new ForbiddenError('Only administrators can update employee status', 'FORBIDDEN');
  }

  const workspace = await Workspace.findById(actor.workspaceId).lean();
  if (workspace?.ownerId?.toString() === targetUserId) {
    throw new ForbiddenError('The workspace owner cannot be deactivated or modified here', 'OWNER_PROTECTED');
  }

  if (actor.id === targetUserId && !isActive) {
    throw new ForbiddenError('You cannot deactivate your own account', 'SELF_DEACTIVATION_BLOCKED');
  }

  const user = await User.findOneAndUpdate(
    { _id: targetUserId, workspaceId: actor.workspaceId },
    { $set: { isActive } },
    { returnDocument: 'after' }
  ).lean();

  if (!user) {
    throw new NotFoundError('Team member not found in your workspace', 'USER_NOT_FOUND');
  }

  await recordAuditEvent({
    workspaceId: actor.workspaceId,
    actorId: actor.id,
    action: isActive ? 'EMPLOYEE_ACTIVATED' : 'EMPLOYEE_DEACTIVATED',
    entityType: 'User',
    entityId: user._id,
    source: 'REST',
    metadata: { email: user.email, isActive },
  });

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}
