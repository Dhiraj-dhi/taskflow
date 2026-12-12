# TaskFlow frontend

React + Ant Design + Vite. Copy `.env.example` to `.env`, then run `npm install` and `npm run dev`. Start the backend separately. Use `npm run build` to check the production build.

Task creation uses POST /api/projects/:id/tasks with title, priority and status. Authentication uses a bearer token held in memory. The workspace reloads tasks after mutations. The dashboard counts tasks in the selected project.
