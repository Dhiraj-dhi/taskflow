
import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import app from '../src/app.js';
import { db } from '../src/config/database.js';

test('TaskFlow API integration tests', async () => {
	const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

	const email1 = `user1-${suffix}@example.com`;
	const email2 = `user2-${suffix}@example.com`;
	const password = 'Password123';

	let user1Token;
	let user2Token;
	let projectId;
	let taskId;

	try {
		// 1. Register first user
		const register1 = await request(app)
			.post('/api/auth/register')
			.send({ email: email1, password });

		assert.equal(register1.status, 201);
		assert.ok(register1.body.token);
		assert.equal(register1.body.user.email, email1);

		user1Token = register1.body.token;

		// 2. Duplicate registration
		const duplicate = await request(app)
			.post('/api/auth/register')
			.send({ email: email1, password });

		assert.equal(duplicate.status, 409);

		// 3. Register second user
		const register2 = await request(app)
			.post('/api/auth/register')
			.send({ email: email2, password });

		assert.equal(register2.status, 201);

		user2Token = register2.body.token;

		// 4. Login with valid credentials
		const login = await request(app)
			.post('/api/auth/login')
			.send({ email: email1, password });

		assert.equal(login.status, 200);
		assert.ok(login.body.token);

		// 5. Login with invalid credentials
		const invalidLogin = await request(app)
			.post('/api/auth/login')
			.send({
				email: email1,
				password: 'WrongPassword123',
			});

		assert.equal(invalidLogin.status, 401);

		// 6. Invalid registration data
		const invalidRegister = await request(app)
			.post('/api/auth/register')
			.send({
				email: 'invalid-email',
				password: '123',
			});

		assert.equal(invalidRegister.status, 400);

		// 7. Access protected route without token
		const unauthorized = await request(app)
			.get('/api/projects');

		assert.equal(unauthorized.status, 401);

		// 8. Create project
		const createProject = await request(app)
			.post('/api/projects')
			.set('Authorization', `Bearer ${user1Token}`)
			.send({ name: 'Integration Test Project' });

		assert.equal(createProject.status, 201);
		assert.equal(createProject.body.name, 'Integration Test Project');

		projectId = createProject.body.id;

		// 9. List projects
		const projects = await request(app)
			.get('/api/projects')
			.set('Authorization', `Bearer ${user1Token}`);

		assert.equal(projects.status, 200);
		assert.ok(
			projects.body.some(project => project.id === projectId)
		);

		// 10. Verify project ownership
		const otherUserProjects = await request(app)
			.get('/api/projects')
			.set('Authorization', `Bearer ${user2Token}`);

		assert.equal(otherUserProjects.status, 200);
		assert.equal(
			otherUserProjects.body.some(project => project.id === projectId),
			false
		);

		// 11. Create task through project endpoint
		const createTask = await request(app)
			.post(`/api/projects/${projectId}/tasks`)
			.set('Authorization', `Bearer ${user1Token}`)
			.send({
				title: 'Integration Test Task',
				status: 'todo',
				priority: 'high',
			});

		assert.equal(createTask.status, 201);
		assert.equal(createTask.body.title, 'Integration Test Task');
		assert.equal(createTask.body.priority, 'high');

		taskId = createTask.body.id;

		// 12. Create task through existing alternate endpoint
		const secondTask = await request(app)
			.post('/api/tasks')
			.set('Authorization', `Bearer ${user1Token}`)
			.send({
				project_id: projectId,
				title: 'Second Integration Task',
			});

		assert.equal(secondTask.status, 201);
		assert.equal(secondTask.body.status, 'todo');
		assert.equal(secondTask.body.priority, 'medium');

		// 13. List project tasks
		const projectTasks = await request(app)
			.get(`/api/projects/${projectId}/tasks`)
			.set('Authorization', `Bearer ${user1Token}`);

		assert.equal(projectTasks.status, 200);
		assert.ok(
			projectTasks.body.some(task => task.id === taskId)
		);

		// 14. List all user tasks
		const allTasks = await request(app)
			.get('/api/tasks')
			.set('Authorization', `Bearer ${user1Token}`);

		assert.equal(allTasks.status, 200);
		assert.ok(allTasks.body.length >= 2);

		// 15. Update task
		const originalUpdatedAt = createTask.body.updated_at;

		assert.ok(originalUpdatedAt, 'Task should have updated_at timestamp');

		const updateTask = await request(app)
			.patch(`/api/tasks/${taskId}`)
			.set('Authorization', `Bearer ${user1Token}`)
			.send({
				title: 'Updated Integration Task',
				status: 'doing',
			});

		assert.equal(updateTask.status, 200);
		assert.equal(updateTask.body.title, 'Updated Integration Task');
		assert.equal(updateTask.body.status, 'doing');

		assert.ok(
			updateTask.body.updated_at,
			'Updated task should have updated_at timestamp'
		);

		assert.ok(
			new Date(updateTask.body.updated_at) > new Date(originalUpdatedAt),
			'updated_at should change after task update'
		);


        // 16. Create additional tasks for pagination tests
        for (let i = 1; i <= 10; i++) {
            const response = await request(app)
                .post(`/api/projects/${projectId}/tasks`)
                .set('Authorization', `Bearer ${user1Token}`)
                .send({
                    title: `Pagination Task ${i}`,
                    status: 'todo',
                    priority: 'medium',
                });

            assert.equal(response.status, 201);
        }

        // 17. First page with custom limit
        const firstPage = await request(app)
            .get(`/api/projects/${projectId}/tasks/paginated?page=1&limit=5`)
            .set('Authorization', `Bearer ${user1Token}`);

        assert.equal(firstPage.status, 200);
        assert.equal(firstPage.body.tasks.length, 5);
        assert.equal(firstPage.body.pagination.page, 1);
        assert.equal(firstPage.body.pagination.limit, 5);
        assert.equal(firstPage.body.pagination.total, 12);
        assert.equal(firstPage.body.pagination.totalPages, 3);

        // 18. Second page
        const secondPage = await request(app)
            .get(`/api/projects/${projectId}/tasks/paginated?page=2&limit=5`)
            .set('Authorization', `Bearer ${user1Token}`);

        assert.equal(secondPage.status, 200);
        assert.equal(secondPage.body.tasks.length, 5);

        // Verify pages contain different tasks
        const firstPageIds = firstPage.body.tasks.map(task => task.id);
        const secondPageIds = secondPage.body.tasks.map(task => task.id);

        assert.equal(
            firstPageIds.some(id => secondPageIds.includes(id)),
            false
        );

        // 19. Third page
        const thirdPage = await request(app)
            .get(`/api/projects/${projectId}/tasks/paginated?page=3&limit=5`)
            .set('Authorization', `Bearer ${user1Token}`);

        assert.equal(thirdPage.status, 200);
        assert.equal(thirdPage.body.tasks.length, 2);

        // 20. Search filter
        const searchedTasks = await request(app)
            .get(`/api/projects/${projectId}/tasks/paginated?search=Pagination%20Task`)
            .set('Authorization', `Bearer ${user1Token}`);

        assert.equal(searchedTasks.status, 200);
        assert.equal(searchedTasks.body.pagination.total, 10);
        assert.equal(searchedTasks.body.tasks.length, 10);

        // 21. Status filter
        const filteredTasks = await request(app)
            .get(`/api/projects/${projectId}/tasks/paginated?status=doing`)
            .set('Authorization', `Bearer ${user1Token}`);

        assert.equal(filteredTasks.status, 200);
        assert.equal(filteredTasks.body.pagination.total, 1);
        assert.equal(filteredTasks.body.tasks[0].status, 'doing');

        // 22. Search and status filters together
        const combinedFilters = await request(app)
            .get(`/api/projects/${projectId}/tasks/paginated?search=Pagination&status=todo`)
            .set('Authorization', `Bearer ${user1Token}`);

        assert.equal(combinedFilters.status, 200);
        assert.equal(combinedFilters.body.pagination.total, 10);

        // 23. Invalid page
        const invalidPage = await request(app)
            .get(`/api/projects/${projectId}/tasks/paginated?page=0`)
            .set('Authorization', `Bearer ${user1Token}`);

        assert.equal(invalidPage.status, 400);

        // 24. Invalid limit
        const invalidLimit = await request(app)
            .get(`/api/projects/${projectId}/tasks/paginated?limit=200`)
            .set('Authorization', `Bearer ${user1Token}`);

        assert.equal(invalidLimit.status, 400);

        // 25. Invalid status
        const invalidStatus = await request(app)
            .get(`/api/projects/${projectId}/tasks/paginated?status=invalid`)
            .set('Authorization', `Bearer ${user1Token}`);

        assert.equal(invalidStatus.status, 400);

        // 26. Other user cannot access project tasks
        const forbiddenPagination = await request(app)
            .get(`/api/projects/${projectId}/tasks/paginated`)
            .set('Authorization', `Bearer ${user2Token}`);

        assert.equal(forbiddenPagination.status, 200);
        assert.equal(forbiddenPagination.body.pagination.total, 0);
        assert.equal(forbiddenPagination.body.tasks.length, 0);

		// 27. Invalid task data
		const invalidTask = await request(app)
			.post(`/api/projects/${projectId}/tasks`)
			.set('Authorization', `Bearer ${user1Token}`)
			.send({
				title: '',
				status: 'invalid',
			});

		assert.equal(invalidTask.status, 400);

		// 28. Invalid project ID when creating a task
		const invalidProjectId = await request(app)
			.post('/api/tasks')
			.set('Authorization', `Bearer ${user1Token}`)
			.send({
				project_id: -1,
				title: 'Invalid project task',
			});

		assert.equal(invalidProjectId.status, 400);

		// 29. Other user cannot update task
		const forbiddenUpdate = await request(app)
			.patch(`/api/tasks/${taskId}`)
			.set('Authorization', `Bearer ${user2Token}`)
			.send({ title: 'Unauthorized update' });

		assert.equal(forbiddenUpdate.status, 404);

		// 30. Other user cannot delete task
		const forbiddenDelete = await request(app)
			.delete(`/api/tasks/${taskId}`)
			.set('Authorization', `Bearer ${user2Token}`);

		assert.equal(forbiddenDelete.status, 404);

		// 30. Delete task
		const deleteTask = await request(app)
			.delete(`/api/tasks/${taskId}`)
			.set('Authorization', `Bearer ${user1Token}`);

		assert.equal(deleteTask.status, 204);

		// 31. Verify task deletion
		const deletedTask = await request(app)
			.patch(`/api/tasks/${taskId}`)
			.set('Authorization', `Bearer ${user1Token}`)
			.send({ title: 'Should not exist' });

		assert.equal(deletedTask.status, 404);

		// 32. Delete project
		const deleteProject = await request(app)
			.delete(`/api/projects/${projectId}`)
			.set('Authorization', `Bearer ${user1Token}`);

		assert.equal(deleteProject.status, 204);

		// 33. Verify project deletion
		const deletedProject = await request(app)
			.delete(`/api/projects/${projectId}`)
			.set('Authorization', `Bearer ${user1Token}`);

		assert.equal(deletedProject.status, 404);

		// 34. Unknown route
		const unknownRoute = await request(app)
			.get('/unknown-route');

		assert.equal(unknownRoute.status, 404);
	} finally {
		// Clean up test data, even when an assertion fails.
		await db.query(
			`DELETE FROM tasks
			 WHERE project_id IN (
				 SELECT id FROM projects
				 WHERE owner_id IN (
					 SELECT id FROM users WHERE email = ANY($1::text[])
				 )
			 )`,
			[[email1, email2]]
		);

		await db.query(
			`DELETE FROM projects
			 WHERE owner_id IN (
				 SELECT id FROM users WHERE email = ANY($1::text[])
			 )`,
			[[email1, email2]]
		);

		await db.query(
			'DELETE FROM users WHERE email = ANY($1::text[])',
			[[email1, email2]]
		);
	}
});

test.after(async () => {
    await db.end();
});
