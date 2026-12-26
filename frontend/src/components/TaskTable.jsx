
import React from 'react';
import { Button, Popconfirm, Select, Table, Tag } from 'antd';
import { statuses } from '../constants/tasks.js';

function getTodayDate() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

function renderDueDate(task) {
    console.log('task.due_date:', task);
    if (!task.due_date) {
        return <span>—</span>;
    }

    const dueDate = task.due_date;
    const today = getTodayDate();

    const formattedDate = new Date(
        `${dueDate}T00:00:00`
    ).toLocaleDateString();

    if (task.status !== 'done' && dueDate < today) {
        return (
            <>
                <div>{formattedDate}</div>
                <Tag color="error">Overdue</Tag>
            </>
        );
    }

    if (task.status !== 'done' && dueDate === today) {
        return (
            <>
                <div>{formattedDate}</div>
                <Tag color="warning">Due today</Tag>
            </>
        );
    }

    return (
        <>
            <div>{formattedDate}</div>
            <Tag color={task.status === 'done' ? 'success' : 'processing'}>
                {task.status === 'done' ? 'Completed' : 'Upcoming'}
            </Tag>
        </>
    );
}

export default function TaskTable({
    tasks,
    busy,
    updateTask,
    deleteTask,
    page,
    limit,
    total,
    setPage,
}) {
    const columns = [
        {
            title: 'Task',
            dataIndex: 'title',
        },
        {
            title: 'Priority',
            dataIndex: 'priority',
        },
        {
            title: 'Due Date',
            render: (_, task) => renderDueDate(task),
        },
        {
            title: 'Status',
            render: (_, task) => (
                <Select
                    aria-label={`Status for ${task.title}`}
                    value={task.status}
                    disabled={busy}
                    options={statuses}
                    onChange={value => updateTask(task, value)}
                />
            ),
        },
        {
            title: 'Action',
            render: (_, task) => (
                <Popconfirm
                    title="Delete task?"
                    onConfirm={() => deleteTask(task)}
                >
                    <Button danger disabled={busy}>
                        Delete
                    </Button>
                </Popconfirm>
            ),
        },
    ];

    return (
        <Table
            rowKey="id"
            columns={columns}
            dataSource={tasks}
            loading={busy}
            scroll={{ x: 650 }}
            pagination={{
                current: page,
                pageSize: limit,
                total,
                showSizeChanger: false,
                showTotal: count => `Total ${count} tasks`,
                onChange: nextPage => setPage(nextPage),
            }}
        />
    );
}
