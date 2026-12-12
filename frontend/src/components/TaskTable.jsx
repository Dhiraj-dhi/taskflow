import React from 'react';
import { Button, Popconfirm, Select, Table } from 'antd';
import { statuses } from '../constants/tasks.js';

export default function TaskTable({ tasks, busy, updateTask, deleteTask }) {
    const columns = [
        { title: 'Task', dataIndex: 'title', sorter: (a, b) => a.title.localeCompare(b.title) },
        { title: 'Priority', dataIndex: 'priority' },
        { title: 'Status', render: (_, task) => (
            <Select aria-label={`Status for ${task.title}`} value={task.status} disabled={busy}
                options={statuses} onChange={value => updateTask(task, value)} />
        ) },
        { title: 'Action', render: (_, task) => (
            <Popconfirm title="Delete task?" onConfirm={() => deleteTask(task)}>
                <Button danger disabled={busy}>Delete</Button>
            </Popconfirm>
        ) }
    ];
    return <Table rowKey="id" columns={columns} dataSource={tasks} loading={busy} scroll={{ x: 500 }} pagination={{ pageSize: 5 }} />;
}
