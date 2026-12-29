
import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import app from '../src/app.js';
import { db } from '../src/config/database.js';

const getCsrfToken = (response) => {
    const cookies = response.headers['set-cookie'] || [];

    const cookie = cookies.find((value) =>
        value.startsWith('taskflow_csrf=')
    );

    assert.ok(cookie, 'CSRF cookie should be present');

    return cookie.split(';')[0].slice('taskflow_csrf='.length);
};

const postWithCsrf = (agent, path, csrfToken, body) =>
    agent.post(path)
        .set('X-CSRF-Token', csrfToken)
        .send(body);

const patchWithCsrf = (agent, path, csrfToken, body) =>
    agent.patch(path)
        .set('X-CSRF-Token', csrfToken)
        .send(body);

const deleteWithCsrf = (agent, path, csrfToken) =>
    agent.delete(path)
        .set('X-CSRF-Token', csrfToken);

test('TaskFlow API integration tests', async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    const email1 = `user1-${suffix}@example.com`;
    const email2 = `user2-${suffix}@example.com`;
    const password = 'Password123';

    // Agents automatically maintain cookies between requests.
    const user1Agent = request.agent(app);
    const user2Agent = request.agent(app);

    let csrf1;
    let csrf2;
    let projectId;
    let taskId;

    const { rows: [adminState] } = await db.query(`
        SELECT EXISTS (
            SELECT 1 FROM users WHERE role = 'admin'
        ) AS has_admin
    `);

    try {
        // 1. Register first user
        const register1 = await user1Agent
            .post('/api/auth/register')
            .send({ email: email1, password });

        assert.equal(register1.status, 201);
        assert.equal(register1.body.token, undefined);
        assert.equal(register1.body.user.email, email1);

        assert.equal(
            register1.body.user.role,
            adminState.has_admin ? 'employee' : 'admin'
        );

        csrf1 = getCsrfToken(register1);

        // Verify cookie configuration
        const cookies = register1.headers['set-cookie'];

        const authCookie = cookies.find(cookie =>
            cookie.startsWith('taskflow_token=')
        );

        const csrfCookie = cookies.find(cookie =>
            cookie.startsWith('taskflow_csrf=')
        );

        assert.ok(authCookie);
        assert.ok(csrfCookie);
        assert.match(authCookie, /HttpOnly/i);
        assert.match(authCookie, /Path=\/api/i);
        assert.doesNotMatch(csrfCookie, /HttpOnly/i);
        assert.match(csrfCookie, /Path=\//i);

        // 2. Duplicate registration
        const duplicate = await user1Agent
            .post('/api/auth/register')
            .send({ email: email1, password });

        assert.equal(duplicate.status, 409);

        // 3. Register second user
        const register2 = await user2Agent
            .post('/api/auth/register')
            .send({ email: email2, password, role: 'admin' });

        assert.equal(register2.status, 201);
        assert.equal(register2.body.user.role, 'employee');
        assert.equal(register2.body.token, undefined);

        csrf2 = getCsrfToken(register2);

        // 4. Login with valid credentials
        const login = await user1Agent
            .post('/api/auth/login')
            .send({ email: email1, password });

        assert.equal(login.status, 200);
        assert.equal(login.body.token, undefined);
        assert.equal(login.body.user.email, email1);
        assert.equal(
            login.body.user.role,
            register1.body.user.role
        );

        // Login generates a new CSRF token.
        csrf1 = getCsrfToken(login);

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

        // 7. Access protected route without authentication
        const unauthorized = await request(app)
            .get('/api/projects');

        assert.equal(unauthorized.status, 401);

        // 8. Reject mutation without CSRF header
        const missingCsrf = await user1Agent
            .post('/api/projects')
            .send({ name: 'Should not be created' });

        assert.equal(missingCsrf.status, 403);

        // 9. Reject mutation with invalid CSRF header
        const invalidCsrf = await user1Agent
            .post('/api/projects')
            .set('X-CSRF-Token', 'invalid-token')
            .send({ name: 'Should not be created' });

        assert.equal(invalidCsrf.status, 403);

        // 10. Create project with valid CSRF token
        const createProject = await postWithCsrf(
            user1Agent,
            '/api/projects',
            csrf1,
            { name: 'Integration Test Project' }
        );

        assert.equal(createProject.status, 201);
        assert.equal(
            createProject.body.name,
            'Integration Test Project'
        );

        projectId = createProject.body.id;

        // 11. List projects
        const projects = await user1Agent
            .get('/api/projects');

        assert.equal(projects.status, 200);
        assert.ok(
            projects.body.some(project => project.id === projectId)
        );

        // 12. Verify project ownership
        const otherUserProjects = await user2Agent
            .get('/api/projects');

        assert.equal(otherUserProjects.status, 200);
        assert.equal(
            otherUserProjects.body.some(
                project => project.id === projectId
            ),
            false
        );

        // 13. Create task through project endpoint
        const createTask = await postWithCsrf(
            user1Agent,
            `/api/projects/${projectId}/tasks`,
            csrf1,
            {
                title: 'Integration Test Task',
                status: 'todo',
                priority: 'high',
            }
        );

        assert.equal(createTask.status, 201);
        assert.equal(createTask.body.title, 'Integration Test Task');
        assert.equal(createTask.body.priority, 'high');

        taskId = createTask.body.id;

        // 14. Create task through existing alternate endpoint
        const secondTask = await postWithCsrf(
            user1Agent,
            '/api/tasks',
            csrf1,
            {
                project_id: projectId,
                title: 'Second Integration Task',
            }
        );

        assert.equal(secondTask.status, 201);
        assert.equal(secondTask.body.status, 'todo');
        assert.equal(secondTask.body.priority, 'medium');

        // 15. List project tasks
        const projectTasks = await user1Agent
            .get(`/api/projects/${projectId}/tasks`);

        assert.equal(projectTasks.status, 200);
        assert.ok(
            projectTasks.body.some(task => task.id === taskId)
        );

        // 16. List all user tasks
        const allTasks = await user1Agent
            .get('/api/tasks');

        assert.equal(allTasks.status, 200);
        assert.ok(allTasks.body.length >= 2);

        // 17. Update task
        const originalUpdatedAt = createTask.body.updated_at;

        assert.ok(
            originalUpdatedAt,
            'Task should have updated_at timestamp'
        );

        const updateTask = await patchWithCsrf(
            user1Agent,
            `/api/tasks/${taskId}`,
            csrf1,
            {
                title: 'Updated Integration Task',
                status: 'doing',
            }
        );

        assert.equal(updateTask.status, 200);
        assert.equal(updateTask.body.title, 'Updated Integration Task');
        assert.equal(updateTask.body.status, 'doing');

        assert.ok(
            updateTask.body.updated_at,
            'Updated task should have updated_at timestamp'
        );

        assert.ok(
            new Date(updateTask.body.updated_at) >
                new Date(originalUpdatedAt),
            'updated_at should change after task update'
        );

        // 18. Create additional tasks for pagination tests
        for (let i = 1; i <= 10; i++) {
            const response = await postWithCsrf(
                user1Agent,
                `/api/projects/${projectId}/tasks`,
                csrf1,
                {
                    title: `Pagination Task ${i}`,
                    status: 'todo',
                    priority: 'medium',
                }
            );

            assert.equal(response.status, 201);
        }

        // 19. First page with custom limit
        const firstPage = await user1Agent
            .get(`/api/projects/${projectId}/tasks/paginated?page=1&limit=5`);

        assert.equal(firstPage.status, 200);
        assert.equal(firstPage.body.tasks.length, 5);
        assert.equal(firstPage.body.pagination.page, 1);
        assert.equal(firstPage.body.pagination.limit, 5);
        assert.equal(firstPage.body.pagination.total, 12);
        assert.equal(firstPage.body.pagination.totalPages, 3);

        // 20. Second page
        const secondPage = await user1Agent
            .get(`/api/projects/${projectId}/tasks/paginated?page=2&limit=5`);

        assert.equal(secondPage.status, 200);
        assert.equal(secondPage.body.tasks.length, 5);

        const firstPageIds = firstPage.body.tasks.map(task => task.id);
        const secondPageIds = secondPage.body.tasks.map(task => task.id);

        assert.equal(
            firstPageIds.some(id => secondPageIds.includes(id)),
            false
        );

        // 21. Third page
        const thirdPage = await user1Agent
            .get(`/api/projects/${projectId}/tasks/paginated?page=3&limit=5`);

        assert.equal(thirdPage.status, 200);
        assert.equal(thirdPage.body.tasks.length, 2);

        // 22. Search filter
        const searchedTasks = await user1Agent
            .get(`/api/projects/${projectId}/tasks/paginated?search=Pagination%20Task`);

        assert.equal(searchedTasks.status, 200);
        assert.equal(searchedTasks.body.pagination.total, 10);
        assert.equal(searchedTasks.body.tasks.length, 10);

        // 23. Status filter
        const filteredTasks = await user1Agent
            .get(`/api/projects/${projectId}/tasks/paginated?status=doing`);

        assert.equal(filteredTasks.status, 200);
        assert.equal(filteredTasks.body.pagination.total, 1);
        assert.equal(filteredTasks.body.tasks[0].status, 'doing');

        // 24. Search and status filters together
        const combinedFilters = await user1Agent
            .get(`/api/projects/${projectId}/tasks/paginated?search=Pagination&status=todo`);

        assert.equal(combinedFilters.status, 200);
        assert.equal(combinedFilters.body.pagination.total, 10);

        // 25. Invalid page
        const invalidPage = await user1Agent
            .get(`/api/projects/${projectId}/tasks/paginated?page=0`);

        assert.equal(invalidPage.status, 400);

        // 26. Invalid limit
        const invalidLimit = await user1Agent
            .get(`/api/projects/${projectId}/tasks/paginated?limit=200`);

        assert.equal(invalidLimit.status, 400);

        // 27. Invalid status
        const invalidStatus = await user1Agent
            .get(`/api/projects/${projectId}/tasks/paginated?status=invalid`);

        assert.equal(invalidStatus.status, 400);

        // 28. Other user cannot access project tasks
        const forbiddenPagination = await user2Agent
            .get(`/api/projects/${projectId}/tasks/paginated`);

        assert.equal(forbiddenPagination.status, 200);
        assert.equal(forbiddenPagination.body.pagination.total, 0);
        assert.equal(forbiddenPagination.body.tasks.length, 0);

        // 29. Invalid task data
        const invalidTask = await postWithCsrf(
            user1Agent,
            `/api/projects/${projectId}/tasks`,
            csrf1,
            {
                title: '',
                status: 'invalid',
            }
        );

        assert.equal(invalidTask.status, 400);

        // 30. Invalid project ID when creating a task
        const invalidProjectId = await postWithCsrf(
            user1Agent,
            '/api/tasks',
            csrf1,
            {
                project_id: -1,
                title: 'Invalid project task',
            }
        );

        assert.equal(invalidProjectId.status, 400);

        // 31. Other user cannot update task
        const forbiddenUpdate = await patchWithCsrf(
            user2Agent,
            `/api/tasks/${taskId}`,
            csrf2,
            { title: 'Unauthorized update' }
        );

        assert.equal(forbiddenUpdate.status, 404);

        // 32. Other user cannot delete task
        const forbiddenDelete = await deleteWithCsrf(
            user2Agent,
            `/api/tasks/${taskId}`,
            csrf2
        );

        assert.equal(forbiddenDelete.status, 404);

        // 33. Delete task
        const deleteTask = await deleteWithCsrf(
            user1Agent,
            `/api/tasks/${taskId}`,
            csrf1
        );

        assert.equal(deleteTask.status, 204);

        // 34. Verify task deletion
        const deletedTask = await patchWithCsrf(
            user1Agent,
            `/api/tasks/${taskId}`,
            csrf1,
            { title: 'Should not exist' }
        );

        assert.equal(deletedTask.status, 404);

        // 35. Delete project
        const deleteProject = await deleteWithCsrf(
            user1Agent,
            `/api/projects/${projectId}`,
            csrf1
        );

        assert.equal(deleteProject.status, 204);

        // 36. Verify project deletion
        const deletedProject = await deleteWithCsrf(
            user1Agent,
            `/api/projects/${projectId}`,
            csrf1
        );

        assert.equal(deletedProject.status, 404);

        // 37. Unknown route
        const unknownRoute = await request(app)
            .get('/unknown-route');

        assert.equal(unknownRoute.status, 404);

        // 38. Get current user without authentication
        const unauthorizedMe = await request(app)
            .get('/api/auth/me');

        assert.equal(unauthorizedMe.status, 401);

        // 39. Get current user with first user's cookie
        const currentUser1 = await user1Agent
            .get('/api/auth/me');

        assert.equal(currentUser1.status, 200);
        assert.equal(currentUser1.body.user.email, email1);
        assert.equal(
            currentUser1.body.user.role,
            register1.body.user.role
        );

        // 40. Get current user with second user's cookie
        const currentUser2 = await user2Agent
            .get('/api/auth/me');

        assert.equal(currentUser2.status, 200);
        assert.equal(currentUser2.body.user.email, email2);
        assert.equal(currentUser2.body.user.role, 'employee');

        // 41. Logout
        const logout = await postWithCsrf(
            user1Agent,
            '/api/auth/logout',
            csrf1,
            {}
        );

        assert.equal(logout.status, 204);

        // 42. Verify authentication cookie was cleared
        const afterLogout = await user1Agent
            .get('/api/auth/me');

        assert.equal(afterLogout.status, 401);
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
