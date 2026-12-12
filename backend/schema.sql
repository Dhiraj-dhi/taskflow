CREATE TABLE IF NOT EXISTS users(id serial PRIMARY KEY, email text UNIQUE NOT NULL, password_hash text NOT NULL);
CREATE TABLE IF NOT EXISTS projects(id serial PRIMARY KEY, owner_id integer NOT NULL REFERENCES users(id), name text NOT NULL);
CREATE TABLE IF NOT EXISTS tasks(id serial PRIMARY KEY, project_id integer NOT NULL REFERENCES projects(id) ON DELETE CASCADE, title text NOT NULL, status text NOT NULL DEFAULT 'todo' CHECK(status IN ('todo','doing','done')), priority text NOT NULL DEFAULT 'medium' CHECK(priority IN ('low','medium','high')), created_at timestamptz DEFAULT now());
CREATE INDEX IF NOT EXISTS tasks_project_idx ON tasks(project_id);
CREATE INDEX IF NOT EXISTS projects_owner_idx ON projects(owner_id);
