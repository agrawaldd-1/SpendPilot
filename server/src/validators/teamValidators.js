import { z } from 'zod';

export const createEmployeeSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
});

export const updateEmployeeStatusSchema = z.object({
  isActive: z.boolean(),
});
