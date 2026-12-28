import { sendSuccess } from '../utils/apiResponse.js';
import {
  createEmployee,
  listTeamMembers,
  updateEmployeeStatus,
} from '../services/teamService.js';

export async function list(req, res, next) {
  try {
    const members = await listTeamMembers(req.user, { search: req.query.search });
    return sendSuccess(res, {
      message: 'Team members retrieved successfully',
      data: members,
    });
  } catch (err) {
    return next(err);
  }
}

export async function create(req, res, next) {
  try {
    const employee = await createEmployee(req.user, req.validatedBody);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Employee account created successfully',
      data: employee,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateStatus(req, res, next) {
  try {
    const updated = await updateEmployeeStatus(
      req.user,
      req.params.id,
      req.validatedBody.isActive
    );
    return sendSuccess(res, {
      message: 'Employee status updated successfully',
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}
