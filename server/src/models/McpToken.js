import mongoose from 'mongoose';

const mcpTokenSchema = new mongoose.Schema(
  {
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    tokenPrefix: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      default: 'Claude MCP Connection',
    },
    type: {
      type: String,
      enum: ['OAUTH_REFRESH', 'PERSONAL_TOKEN'],
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    clientId: {
      type: String,
      default: null,
    },
    scope: {
      type: String,
      default: 'mcp:tools',
    },
    lastUsedAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const McpToken = mongoose.model('McpToken', mcpTokenSchema);
