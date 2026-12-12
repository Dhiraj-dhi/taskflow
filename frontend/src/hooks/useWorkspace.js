import { useEffect, useState } from 'react';
import { projectApi, taskApi } from '../api/services.js';

export default function useWorkspace(token, onExpired) {
    const [projects, setProjects] = useState([]);
    const [id, setId] = useState(null);
    const [tasks, setTasks] = useState([]);
    const [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [revision, setRevision] = useState(0);

    function report(err) {
        if (err.name === 'AbortError') return;
        if (err.status === 401) onExpired();
        else setError(err.message);
    }

    useEffect(() => {
        const controller = new AbortController();
        projectApi.list(token, controller.signal).then(data => {
            if (controller.signal.aborted) return;
            setProjects(data);
            setId(old => data.some(p => p.id === old) ? old : data[0]?.id ?? null);
        }).catch(report);
        return () => controller.abort();
    }, [token]);

    useEffect(() => {
        const controller = new AbortController();
        setTasks([]);
        setLoading(Boolean(id));
        if (id) {
            taskApi.list(token, id, controller.signal).then(data => {
                if (!controller.signal.aborted) setTasks(data);
            }).catch(report).finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        }
        return () => controller.abort();
    }, [token, id, revision]);

    async function run(action) {
        setBusy(true);
        setError('');
        try {
            await action();
            return true;
        } catch (err) {
            report(err);
            return false;
        } finally {
            setBusy(false);
        }
    }

    return {
        projects, id, setId, tasks, busy, loading, error, setError,
        createProject: values => run(async () => {
            const created = await projectApi.create(token, { name: values.name.trim() });
            setProjects(old => [created, ...old]);
            setId(created.id);
        }),
        deleteProject: () => run(async () => {
            await projectApi.remove(token, id);
            const remaining = projects.filter(p => p.id !== id);
            setProjects(remaining);
            setId(remaining[0]?.id ?? null);
        }),
        createTask: values => run(async () => {
            if (!projects.some(p => p.id === id)) throw new Error('Select a valid project first.');
            await taskApi.create(token, id, { title: values.title.trim(), priority: values.priority || 'medium', status: 'todo' });
            setRevision(old => old + 1);
        }),
        updateTask: (task, status) => run(async () => {
            await taskApi.update(token, task.id, { status });
            setRevision(old => old + 1);
        }),
        deleteTask: task => run(async () => {
            await taskApi.remove(token, task.id);
            setRevision(old => old + 1);
        })
    };
}
