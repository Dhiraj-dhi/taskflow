import React, { useState } from 'react';
import { Button, Card, Form, Input, Progress, Select, Space } from 'antd';
import { statuses, priorities } from '../constants/tasks.js';
import TaskTable from './TaskTable.jsx';
import TaskBoard from './TaskBoard.jsx';

export default function TaskPanel({ tasks, done, busy, loading, createTask, updateTask, deleteTask }) {
    const [form] = Form.useForm();
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState('all');
    const [board, setBoard] = useState(false);
    const visible = tasks.filter(t => t.title.toLowerCase().includes(search.toLowerCase()) && (filter === 'all' || t.status === filter));
    const props = { tasks: visible, busy: busy || loading, updateTask, deleteTask };
    return (
        <Card title="Tasks" extra={<Button onClick={() => setBoard(!board)}>{board ? 'Table view' : 'Board view'}</Button>}>
            <Progress percent={tasks.length ? Math.round(done / tasks.length * 100) : 0} />
            <Form form={form} layout="inline" onFinish={async values => {
                if (await createTask(values)) form.resetFields();
            }}>
                <Form.Item name="title" rules={[{ required: true, whitespace: true }]}>
                    <Input aria-label="Task title" placeholder="New task" />
                </Form.Item>
                <Form.Item name="priority" initialValue="medium">
                    <Select aria-label="Priority" options={priorities} />
                </Form.Item>
                <Button type="primary" htmlType="submit" loading={busy}>Add task</Button>
            </Form>
            <Space wrap className="toolbar">
                <Input aria-label="Search tasks" placeholder="Search tasks" value={search} onChange={e => setSearch(e.target.value)} />
                <Select aria-label="Filter status" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All statuses' }, ...statuses]} />
            </Space>
            {board ? <TaskBoard {...props} /> : <TaskTable {...props} />}
        </Card>
    );
}
