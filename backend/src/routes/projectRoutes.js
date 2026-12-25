
import express from 'express';
import { db } from '../config/database.js';
import { project } from '../validation.js';

const router = express.Router();

// GET /api/projects
router.get('/', async (req, res) => {
	const { rows } = await db.query(
		'SELECT * FROM projects WHERE owner_id=$1 ORDER BY id DESC',
		[req.uid]
	);

	res.json(rows);
});

// POST /api/projects
router.post('/', async (req, res) => {
	const { rows } = await db.query(
		'INSERT INTO projects(owner_id,name) VALUES($1,$2) RETURNING *',
		[req.uid, project.parse(req.body).name]
	);

	res.status(201).json(rows[0]);
});

// DELETE /api/projects/:id
router.delete('/:id', async (req, res) => {
	const result = await db.query(
		'DELETE FROM projects WHERE id=$1 AND owner_id=$2',
		[req.params.id, req.uid]
	);

	res.sendStatus(result.rowCount ? 204 : 404);
});

export default router;
