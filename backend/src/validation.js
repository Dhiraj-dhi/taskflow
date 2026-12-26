import { z } from 'zod';

export const credentials = z.object({
    email: z.string().email().transform(v => v.toLowerCase()),
    password: z.string().min(8).max(72),
});

export const project = z.object({
    name: z.string().trim().min(1).max(120),
});

export const task = z.object({
    title: z.string().trim().min(1).max(200),
    status: z.enum(['todo', 'doing', 'done']).default('todo'),
    priority: z.enum(['low', 'medium', 'high']).default('medium'),
    due_date: z.string().date().nullable().optional(),
});

export const patch = task.partial().refine(
    v => Object.keys(v).length > 0
);
