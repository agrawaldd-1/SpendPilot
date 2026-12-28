import mongoose from 'mongoose';
import { SUPPORTED_CURRENCY } from '../utils/constants.js';

const workspaceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    currency: {
      type: String,
      enum: [SUPPORTED_CURRENCY],
      default: SUPPORTED_CURRENCY,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

export const Workspace = mongoose.model('Workspace', workspaceSchema);
