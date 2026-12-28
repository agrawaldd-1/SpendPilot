import { sendSuccess } from '../utils/apiResponse.js';
import { loginUser, registerOwner } from '../services/authService.js';

export async function register(req, res, next) {
  try {
    const result = await registerOwner(req.validatedBody);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Workspace and owner account created successfully',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const result = await loginUser(req.validatedBody);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Logged in successfully',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function me(req, res) {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Authenticated profile retrieved',
    data: {
      user: req.user,
      workspace: req.workspace,
    },
  });
}

export async function logout(_req, res) {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Logged out successfully',
    data: {},
  });
}
