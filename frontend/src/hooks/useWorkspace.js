
import { useEffect, useState } from 'react';
import { projectApi, taskApi } from '../api/services.js';

export default function useWorkspace(token, onExpired) {
    const [projects, setProjects] = useState([]);
    const [id, setId] = useState(null);

    // Full task list for Kanban Board
    const [tasks, setTasks] = useState([]);

    // Server-paginated task list for Table
    const [tableTasks, setTableTasks] = useState([]);
    const [page, setPage] = useState(1);
    const [limit] = useState(5);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(0);

    const [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [revision, setRevision] = useState(0);

    const [debouncedSearch, setDebouncedSearch] = useState(search);

    const [boardTasksProjectId, setBoardTasksProjectId] = useState(null);
    const [boardLoading, setBoardLoading] = useState(false);

    const [stats, setStats] = useState({
        totalTasks: 0,
        completedTasks: 0,
    });

    // Debounce search input
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
        }, 400);

        return () => clearTimeout(timer);
    }, [search]);

    function report(err) {
        if (err.name === 'AbortError') return;

        if (err.status === 401) {
            onExpired();
        } else {
            setError(err.message);
        }
    }

    // Load projects
    useEffect(() => {
        const controller = new AbortController();

        projectApi.list(token, controller.signal)
            .then(data => {
                if (controller.signal.aborted) return;

                setProjects(data);
                setId(old => data.some(p => p.id === old) ? old : data[0]?.id ?? null);
            })
            .catch(report);

        return () => controller.abort();
    }, [token]);

    // Reset board data when project changes
    useEffect(() => {
        setTasks([]);
        setBoardTasksProjectId(null);
        setBoardLoading(false);
        setStats({
            totalTasks: 0,
            completedTasks: 0,
        });
    }, [id]);

    // Load all tasks only when Board view is requested
    useEffect(() => {
        const controller = new AbortController();

        if (!id || boardTasksProjectId !== id) {
            return () => controller.abort();
        }

        setBoardLoading(true);

        taskApi.list(token, id, controller.signal)
            .then(data => {
                if (!controller.signal.aborted) {
                    setTasks(data);
                }
            })
            .catch(err => {
                if (!controller.signal.aborted) {
                    setBoardTasksProjectId(null);
                    report(err);
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setBoardLoading(false);
                }
            });

        return () => controller.abort();
    }, [token, id, boardTasksProjectId, revision]);

    // Load paginated tasks for Table
    useEffect(() => {
        const controller = new AbortController();

        setTableTasks([]);
        setLoading(Boolean(id));

        if (!id) {
            setTotal(0);
            setTotalPages(0);
            setLoading(false);
            return () => controller.abort();
        }

        taskApi.listPaginated(
            token,
            id,
            {
                page,
                limit,
                search: debouncedSearch,
                status: statusFilter,
            },
            controller.signal
        )

            .then(data => {
                if (controller.signal.aborted) return;

                const newTotalPages = data.pagination.totalPages;

                // Current page no longer exists after deletion or filtering
                if (page > Math.max(1, newTotalPages)) {
                    setPage(Math.max(1, newTotalPages));
                    return;
                }

                setTableTasks(data.tasks);
                setTotal(data.pagination.total);
                setTotalPages(newTotalPages);
                setStats(data.stats);
            })
            .catch(err => {
                if (!controller.signal.aborted) {
                    report(err);
                    setBoardTasksProjectId(null);
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => controller.abort();
    }, [token, id, page, limit, debouncedSearch, statusFilter, revision]);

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
        projects,
        id,
        setId,

        // Board data
        tasks,
        stats,
        boardLoading,

        loadBoardTasks: () => {
            if (id != null && boardTasksProjectId !== id) {
                setBoardTasksProjectId(id);
            }
        },

        // Table data and pagination
        tableTasks,
        page,
        setPage,
        limit,
        search,
        setSearch,
        statusFilter,
        setStatusFilter,
        total,
        totalPages,

        busy,
        loading,
        error,
        setError,

        createProject: values => run(async () => {
            const created = await projectApi.create(token, {
                name: values.name.trim(),
            });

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
            if (!projects.some(p => p.id === id)) {
                throw new Error('Select a valid project first.');
            }

            await taskApi.create(token, id, {
                title: values.title.trim(),
                priority: values.priority || 'medium',
                status: 'todo',
                due_date: values.due_date
                    ? values.due_date.format('YYYY-MM-DD')
                    : null,
            });

            setPage(1);
            setRevision(old => old + 1);
        }),

        updateTask: (task, status) => run(async () => {
            await taskApi.update(token, task.id, { status });
            setRevision(old => old + 1);
        }),

        deleteTask: task => run(async () => {
            await taskApi.remove(token, task.id);
            setRevision(old => old + 1);
        }),
    };
}
