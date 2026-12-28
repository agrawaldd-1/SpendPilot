import mongoose from 'mongoose';
import { EXPENSE_CATEGORIES, MAX_AMOUNT_MINOR, MIN_AMOUNT_MINOR } from '../utils/constants.js';

const budgetSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    category: {
      type: String,
      enum: EXPENSE_CATEGORIES,
      required: true,
    },
    limitMinor: {
      type: Number,
      required: true,
      min: MIN_AMOUNT_MINOR,
      max: MAX_AMOUNT_MINOR,
      validate: {
        validator: Number.isInteger,
        message: 'limitMinor must be an integer in minor units',
      },
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    year: {
      type: Number,
      required: true,
      min: 2020,
      max: 2100,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

budgetSchema.index({ workspaceId: 1, category: 1, year: 1, month: 1 }, { unique: true });

export const Budget = mongoose.model('Budget', budgetSchema);
