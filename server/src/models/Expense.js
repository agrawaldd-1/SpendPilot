import mongoose from 'mongoose';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_SOURCE,
  EXPENSE_STATUS,
  MAX_AMOUNT_MINOR,
  MIN_AMOUNT_MINOR,
  PAYMENT_METHODS,
  SUPPORTED_CURRENCY,
} from '../utils/constants.js';

const expenseSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 160,
    },
    merchant: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    amountMinor: {
      type: Number,
      required: true,
      min: MIN_AMOUNT_MINOR,
      max: MAX_AMOUNT_MINOR,
      validate: {
        validator: Number.isInteger,
        message: 'amountMinor must be an integer in minor units',
      },
    },
    currency: {
      type: String,
      enum: [SUPPORTED_CURRENCY],
      default: SUPPORTED_CURRENCY,
      required: true,
    },
    category: {
      type: String,
      enum: EXPENSE_CATEGORIES,
      required: true,
      index: true,
    },
    expenseDate: {
      type: Date,
      required: true,
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      required: true,
      default: 'CARD',
    },
    status: {
      type: String,
      enum: Object.values(EXPENSE_STATUS),
      default: EXPENSE_STATUS.PENDING,
      required: true,
      index: true,
    },
    source: {
      type: String,
      enum: Object.values(EXPENSE_SOURCE),
      default: EXPENSE_SOURCE.MANUAL,
      required: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
    receiptUrl: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
    idempotencyKey: {
      type: String,
      default: null,
    },
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

expenseSchema.index({ workspaceId: 1, deletedAt: 1, expenseDate: -1 });
expenseSchema.index({ workspaceId: 1, status: 1, deletedAt: 1 });
expenseSchema.index({ workspaceId: 1, createdBy: 1, deletedAt: 1 });
expenseSchema.index(
  { workspaceId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const Expense = mongoose.model('Expense', expenseSchema);
