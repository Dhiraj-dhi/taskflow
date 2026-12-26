
import express from 'express';

import { db } from '../config/database.js';
import { task, patch } from '../validation.js';

function getPagination(query) {
	const page = Number(query.page ?? 1);
	const limit = Number(query.limit ?? 10);

	if (
		!Number.isSafeInteger(page) ||
		page < 1 ||
		!Number.isSafeInteger(limit) ||
		limit < 1 ||
		limit > 100
	) {
		return null;
	}

	const offset = (page - 1) * limit;

	if (!Number.isSafeInteger(offset)) {
		return null;
	}

	return {
		page,
		limit,
		offset,
	};
}

const router = express.Router();

// Get tasks belonging to a project
router.get('/projects/:id/tasks', async (req, res) => {
	const { rows } = await db.query(
		`SELECT t.*,
    	TO_CHAR(t.due_date, 'YYYY-MM-DD') AS due_date
		FROM tasks t
		JOIN projects p ON p.id = t.project_id
		WHERE p.id = $1 AND p.owner_id = $2
		ORDER BY t.id DESC`,
		[req.params.id, req.uid]
	);

	res.json(rows);
});
// Get paginated tasks belonging to a project
router.get('/projects/:id/tasks/paginated', async (req, res) => {
	const projectId = Number(req.params.id);
	const pagination = getPagination(req.query);

	if (
		!Number.isSafeInteger(projectId) ||
		projectId < 1 ||
		projectId > 2147483647
	) {
		return res.status(400).json({
			message: 'Invalid project ID',
		});
	}

	if (!pagination) {
		return res.status(400).json({
			message: 'Invalid pagination parameters',
		});
	}

	const { search = '', status } = req.query;

	if (
		typeof search !== 'string' ||
		search.length > 100 ||
		(status !== undefined &&
			(typeof status !== 'string' ||
				!['todo', 'doing', 'done'].includes(status)))
	) {
		return res.status(400).json({
			message: 'Invalid search or status filter',
		});
	}

	const conditions = [
		'p.id = $1',
		'p.owner_id = $2',
	];

	const params = [projectId, req.uid];

	if (search.trim()) {
		params.push(`%${search.trim()}%`);
		conditions.push(`t.title ILIKE $${params.length}`);
	}

	if (status) {
		params.push(status);
		conditions.push(`t.status = $${params.length}`);
	}

	const whereClause = conditions.join(' AND ');

	const countResult = await db.query(
		`SELECT
        (
            SELECT COUNT(*)::integer
            FROM tasks t
            JOIN projects p ON p.id = t.project_id
            WHERE ${whereClause}
        ) AS total,

        (
            SELECT COUNT(*)::integer
            FROM tasks st
            JOIN projects sp ON sp.id = st.project_id
            WHERE sp.id = $1 AND sp.owner_id = $2
        ) AS total_tasks,

        (
            SELECT COUNT(*)::integer
            FROM tasks st
            JOIN projects sp ON sp.id = st.project_id
            WHERE sp.id = $1
              AND sp.owner_id = $2
              AND st.status = 'done'
        ) AS completed_tasks`,
		params
	);

	const total = countResult.rows[0].total;

	const taskParams = [
		...params,
		pagination.limit,
		pagination.offset,
	];

	const { rows } = await db.query(
		`SELECT t.*,
    	TO_CHAR(t.due_date, 'YYYY-MM-DD') AS due_date
		FROM tasks t
        JOIN projects p ON p.id = t.project_id
        WHERE ${whereClause}
        ORDER BY t.id DESC
        LIMIT $${params.length + 1}
        OFFSET $${params.length + 2}`,
		taskParams
	);

	return res.json({
		tasks: rows,
		pagination: {
			page: pagination.page,
			limit: pagination.limit,
			total,
			totalPages: Math.ceil(total / pagination.limit),
		},
		stats: {
			totalTasks: countResult.rows[0].total_tasks,
			completedTasks: countResult.rows[0].completed_tasks,
		},
	});
});

// Create task
async function createTask(req, res, next) {
	try {
		const projectId = Number(req.params.id ?? req.body?.project_id);

		if (
			!Number.isSafeInteger(projectId) ||
			projectId < 1 ||
			projectId > 2147483647
		) {
			return res.status(400).json({
				message: 'Invalid project ID',
			});
		}

		const t = task.parse(req.body);

		const { rows } = await db.query(
			`INSERT INTO tasks (project_id, title, status, priority, due_date)
			SELECT id, $3, $4, $5, $6
			FROM projects
			WHERE id = $1 AND owner_id = $2
			RETURNING *`,
			[
				projectId,
				req.uid,
				t.title,
				t.status,
				t.priority,
				t.due_date ?? null,
			]
		);

		if (!rows.length) {
			return res.status(404).json({
				message: 'Project not found or not accessible',
			});
		}

		return res.status(201).json(rows[0]);
	} catch (error) {
		next(error);
	}
}

// Both existing task creation endpoints
router.post('/projects/:id/tasks', createTask);
router.post('/tasks', createTask);

// Update task
router.patch('/tasks/:id', async (req, res) => {
	const t = patch.parse(req.body);
	const { rows } = await db.query(
		`UPDATE tasks t
     SET title = COALESCE($3, t.title),
         status = COALESCE($4, t.status),
         priority = COALESCE($5, t.priority),
         due_date = CASE
             WHEN $6::boolean THEN $7::date
             ELSE t.due_date
         END
     FROM projects p
     WHERE t.project_id = p.id
       AND t.id = $1
       AND p.owner_id = $2
     RETURNING t.*`,
		[
			req.params.id,
			req.uid,
			t.title ?? null,
			t.status ?? null,
			t.priority ?? null,
			Object.hasOwn(t, 'due_date'),
			t.due_date ?? null,
		]
	);

	if (!rows.length) {
		return res.sendStatus(404);
	}

	res.json(rows[0]);
});

// Delete task
router.delete('/tasks/:id', async (req, res) => {
	const result = await db.query(
		`DELETE FROM tasks t
		 USING projects p
		 WHERE t.project_id = p.id
		   AND t.id = $1
		   AND p.owner_id = $2`,
		[req.params.id, req.uid]
	);

	res.sendStatus(result.rowCount ? 204 : 404);
});

// Get all tasks belonging to logged-in user
router.get('/tasks', async (req, res) => {
	const { rows } = await db.query(
		`SELECT
    	t.*,
    	TO_CHAR(t.due_date, 'YYYY-MM-DD') AS due_date,
    	p.name AS project_name
		FROM tasks t
		JOIN projects p ON p.id = t.project_id
		WHERE p.owner_id = $1
		ORDER BY t.id DESC`,
		[req.uid]
	);

	res.json(rows);
});

export default router;
