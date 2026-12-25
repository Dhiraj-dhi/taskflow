
import express from 'express';

import { db } from '../config/database.js';
import { task, patch } from '../validation.js';

const router = express.Router();

// Get tasks belonging to a project
router.get('/projects/:id/tasks', async (req, res) => {
	const { rows } = await db.query(
		`SELECT t.*
		 FROM tasks t
		 JOIN projects p ON p.id = t.project_id
		 WHERE p.id = $1 AND p.owner_id = $2
		 ORDER BY t.id DESC`,
		[req.params.id, req.uid]
	);

	res.json(rows);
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
			`INSERT INTO tasks (project_id, title, status, priority)
			 SELECT id, $3, $4, $5
			 FROM projects
			 WHERE id = $1 AND owner_id = $2
			 RETURNING *`,
			[projectId, req.uid, t.title, t.status, t.priority]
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
			 priority = COALESCE($5, t.priority)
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
		`SELECT t.*, p.name AS project_name
		 FROM tasks t
		 JOIN projects p ON p.id = t.project_id
		 WHERE p.owner_id = $1
		 ORDER BY t.id DESC`,
		[req.uid]
	);

	res.json(rows);
});

export default router;
