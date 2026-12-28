import mongoose from 'mongoose';

const mcpOAuthClientSchema = new mongoose.Schema(
  {
    clientId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    clientSecretHash: {
      type: String,
      default: null,
      select: false,
    },
    clientName: {
      type: String,
      default: 'MCP Client',
    },
    redirectUris: {
      type: [String],
      required: true,
    },
    grantTypes: {
      type: [String],
      default: ['authorization_code', 'refresh_token'],
    },
    tokenEndpointAuthMethod: {
      type: String,
      default: 'none',
    },
  },
  {
    timestamps: true,
  }
);

export const McpOAuthClient = mongoose.model('McpOAuthClient', mcpOAuthClientSchema);
