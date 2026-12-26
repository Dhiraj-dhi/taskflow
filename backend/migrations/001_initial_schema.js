
export const up = (pgm) => {
    pgm.sql(`
        CREATE TABLE users (
            id SERIAL PRIMARY KEY,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL
        );

        CREATE TABLE projects (
            id SERIAL PRIMARY KEY,
            owner_id INTEGER NOT NULL REFERENCES users(id),
            name TEXT NOT NULL
        );

        CREATE TABLE tasks (
            id SERIAL PRIMARY KEY,
            project_id INTEGER NOT NULL
                REFERENCES projects(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'todo'
                CHECK (status IN ('todo', 'doing', 'done')),
            priority TEXT NOT NULL DEFAULT 'medium'
                CHECK (priority IN ('low', 'medium', 'high')),
            created_at TIMESTAMPTZ DEFAULT NOW()
        );

        CREATE INDEX tasks_project_idx ON tasks(project_id);
        CREATE INDEX projects_owner_idx ON projects(owner_id);
    `);
};

export const down = (pgm) => {
    pgm.sql(`
        DROP TABLE IF EXISTS tasks;
        DROP TABLE IF EXISTS projects;
        DROP TABLE IF EXISTS users;
    `);
};
