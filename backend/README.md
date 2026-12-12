# Node.js REST API
Express + PostgreSQL portfolio API with JWT authentication, bcrypt, Zod validation, parameterized SQL and owner-scoped authorization.

## Run locally
1. Install Node 22+ and PostgreSQL. Create database `taskflow`.
2. Run `psql -d taskflow -f schema.sql` (add your local connection options as needed).
3. Copy `.env.example` to `.env`, set database URL and a random secret (generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
4. `npm install` then `npm run dev`. Run `npm test` for validation tests.

## API
Base URL: `http://localhost:5000/api`. Register/login with JSON email and password; use returned token as `Authorization: Bearer TOKEN`.

- GET /health
- POST /auth/register, /auth/login
- GET/POST /projects (POST body: name)
- DELETE /projects/:id
- GET/POST /projects/:id/tasks (POST body: title, optional status and priority)
- PATCH/DELETE /tasks/:id (PATCH accepts title, status, priority)

Status: todo, doing, done. Priority: low, medium, high.

## Scope
Personal project MVP, not production-ready. Refresh tokens, RBAC, integration tests, OpenAPI and deployment are future work. Access tokens expire after one hour. Never commit .env.
