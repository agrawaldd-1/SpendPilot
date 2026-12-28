import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { Workspace } from '../models/Workspace.js';
import { User } from '../models/User.js';
import { Expense } from '../models/Expense.js';
import { Budget } from '../models/Budget.js';
import { AuditLog } from '../models/AuditLog.js';
import { EXPENSE_SOURCE, EXPENSE_STATUS, ROLES, SUPPORTED_CURRENCY } from '../utils/constants.js';

async function seedDemo() {
  if (
    !env.DEMO_ADMIN_EMAIL ||
    !env.DEMO_ADMIN_PASSWORD ||
    !env.DEMO_EMPLOYEE_EMAIL ||
    !env.DEMO_EMPLOYEE_PASSWORD
  ) {
    throw new Error(
      'DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD, DEMO_EMPLOYEE_EMAIL, and DEMO_EMPLOYEE_PASSWORD must be configured in environment variables before running seedDemo.'
    );
  }
  await connectDB();
  console.log('Connected to MongoDB for demo seeding...');

  let workspace = await Workspace.findOne({ name: 'SpendPilot Demo Company' });
  if (!workspace) {
    workspace = await Workspace.create({
      name: 'SpendPilot Demo Company',
      currency: SUPPORTED_CURRENCY,
      isActive: true,
    });
  }

  let admin = await User.findOne({ email: env.DEMO_ADMIN_EMAIL });
  if (!admin) {
    const adminHash = await bcrypt.hash(env.DEMO_ADMIN_PASSWORD, 12);
    admin = await User.create({
      name: 'Aarav Mehta',
      email: env.DEMO_ADMIN_EMAIL,
      passwordHash: adminHash,
      role: ROLES.ADMIN,
      workspaceId: workspace._id,
      isActive: true,
    });
  }

  if (!workspace.ownerId) {
    workspace.ownerId = admin._id;
    await workspace.save();
  }

  let employee = await User.findOne({ email: env.DEMO_EMPLOYEE_EMAIL });
  if (!employee) {
    const empHash = await bcrypt.hash(env.DEMO_EMPLOYEE_PASSWORD, 12);
    employee = await User.create({
      name: 'Priya Nair',
      email: env.DEMO_EMPLOYEE_EMAIL,
      passwordHash: empHash,
      role: ROLES.EMPLOYEE,
      workspaceId: workspace._id,
      isActive: true,
    });
  }

  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;

  // Idempotent monthly budgets
  const sampleBudgets = [
    { category: 'SOFTWARE', limitMinor: 2500000 }, // ₹25,000
    { category: 'TRAVEL', limitMinor: 1500000 },   // ₹15,000
    { category: 'EQUIPMENT', limitMinor: 3000000 },// ₹30,000
    { category: 'MARKETING', limitMinor: 2000000 },// ₹20,000
    { category: 'FOOD', limitMinor: 800000 },      // ₹8,000
  ];

  for (const b of sampleBudgets) {
    await Budget.updateOne(
      { workspaceId: workspace._id, category: b.category, year, month },
      {
        $setOnInsert: {
          workspaceId: workspace._id,
          category: b.category,
          limitMinor: b.limitMinor,
          month,
          year,
          createdBy: admin._id,
        },
      },
      { upsert: true }
    );
  }

  const existingExpenses = await Expense.countDocuments({ workspaceId: workspace._id });
  if (existingExpenses === 0) {
    const dayOffset = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const sampleExpenses = [
      {
        workspaceId: workspace._id,
        createdBy: admin._id,
        title: 'Figma Organization Plan',
        merchant: 'Figma',
        description: 'Monthly design collaboration seats',
        amountMinor: 450000, // ₹4,500
        currency: SUPPORTED_CURRENCY,
        category: 'SOFTWARE',
        expenseDate: dayOffset(6),
        paymentMethod: 'CARD',
        status: EXPENSE_STATUS.APPROVED,
        source: EXPENSE_SOURCE.MANUAL,
        reviewedBy: admin._id,
        reviewedAt: dayOffset(5),
      },
      {
        workspaceId: workspace._id,
        createdBy: employee._id,
        title: 'Bengaluru Client Flight',
        merchant: 'IndiGo Airlines',
        description: 'Round-trip flight for enterprise onboarding',
        amountMinor: 920000, // ₹9,200
        currency: SUPPORTED_CURRENCY,
        category: 'TRAVEL',
        expenseDate: dayOffset(4),
        paymentMethod: 'CARD',
        status: EXPENSE_STATUS.APPROVED,
        source: EXPENSE_SOURCE.MCP,
        reviewedBy: admin._id,
        reviewedAt: dayOffset(3),
      },
      {
        workspaceId: workspace._id,
        createdBy: employee._id,
        title: 'Team Sprint Working Lunch',
        merchant: 'Third Wave Coffee',
        description: 'Product sprint review catering',
        amountMinor: 345000, // ₹3,450
        currency: SUPPORTED_CURRENCY,
        category: 'FOOD',
        expenseDate: dayOffset(2),
        paymentMethod: 'UPI',
        status: EXPENSE_STATUS.PENDING,
        source: EXPENSE_SOURCE.MCP,
      },
      {
        workspaceId: workspace._id,
        createdBy: admin._id,
        title: 'LinkedIn Sponsored Campaign',
        merchant: 'LinkedIn Ads',
        description: 'B2B lead generation campaign',
        amountMinor: 1650000, // ₹16,500
        currency: SUPPORTED_CURRENCY,
        category: 'MARKETING',
        expenseDate: dayOffset(3),
        paymentMethod: 'CARD',
        status: EXPENSE_STATUS.APPROVED,
        source: EXPENSE_SOURCE.MANUAL,
        reviewedBy: admin._id,
        reviewedAt: dayOffset(2),
      },
      {
        workspaceId: workspace._id,
        createdBy: employee._id,
        title: 'Personal Noise Cancelling Headphones',
        merchant: 'Amazon India',
        description: 'Unapproved personal accessory request',
        amountMinor: 1499900, // ₹14,999
        currency: SUPPORTED_CURRENCY,
        category: 'EQUIPMENT',
        expenseDate: dayOffset(5),
        paymentMethod: 'CARD',
        status: EXPENSE_STATUS.REJECTED,
        source: EXPENSE_SOURCE.MANUAL,
        reviewedBy: admin._id,
        reviewedAt: dayOffset(4),
        rejectionReason: 'Outside quarterly hardware policy; requires manager pre-approval.',
      },
    ];

    const created = await Expense.insertMany(sampleExpenses);

    await AuditLog.insertMany([
      {
        workspaceId: workspace._id,
        actorId: admin._id,
        action: 'WORKSPACE_SEEDED',
        entityType: 'Workspace',
        entityId: workspace._id,
        source: 'REST',
        metadata: { note: 'Idempotent demo workspace initialized' },
      },
      {
        workspaceId: workspace._id,
        actorId: employee._id,
        action: 'EXPENSE_CREATED_MCP',
        entityType: 'Expense',
        entityId: created[1]._id,
        source: 'MCP',
        metadata: { title: created[1].title, amountMinor: created[1].amountMinor },
      },
      {
        workspaceId: workspace._id,
        actorId: admin._id,
        action: 'EXPENSE_APPROVED',
        entityType: 'Expense',
        entityId: created[1]._id,
        source: 'REST',
        metadata: { title: created[1].title, amountMinor: created[1].amountMinor },
      },
    ]);
  }

  console.log('Demo seeding complete for SpendPilot Demo Company.');
  console.log(`Admin: ${env.DEMO_ADMIN_EMAIL}`);
  console.log(`Employee: ${env.DEMO_EMPLOYEE_EMAIL}`);
  await disconnectDB();
}

seedDemo().catch((err) => {
  console.error('Demo seeding failed:', err);
  process.exit(1);
});
