
import React, { useState } from 'react';
import { Button, Card, Form, Input, Progress, Select, Space } from 'antd';
import { statuses, priorities } from '../constants/tasks.js';
import TaskTable from './TaskTable.jsx';
import TaskBoard from './TaskBoard.jsx';

export default function TaskPanel({
    tasks,
    tableTasks,
    done,
    busy,
    loading,
    createTask,
    updateTask,
    deleteTask,
    page,
    setPage,
    limit,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    total,
    totalPages,
}) {
    const [form] = Form.useForm();
    const [board, setBoard] = useState(false);

    const props = {
        tasks: board
            ? tasks.filter(task =>
                task.title.toLowerCase().includes(search.toLowerCase()) &&
                (statusFilter === 'all' || task.status === statusFilter)
            )
            : tableTasks,
        busy: busy || loading,
        updateTask,
        deleteTask,
    };

    return (
        <Card
            title="Tasks"
            extra={
                <Button onClick={() => setBoard(old => !old)}>
                    {board ? 'Table view' : 'Board view'}
                </Button>
            }
        >
            <Progress
                percent={tasks.length ? Math.round(done / tasks.length * 100) : 0}
            />

            <Form
                form={form}
                layout="inline"
                onFinish={async values => {
                    if (await createTask(values)) {
                        form.resetFields();
                    }
                }}
            >
                <Form.Item
                    name="title"
                    rules={[{ required: true, whitespace: true }]}
                >
                    <Input aria-label="Task title" placeholder="New task" />
                </Form.Item>

                <Form.Item name="priority" initialValue="medium">
                    <Select aria-label="Priority" options={priorities} />
                </Form.Item>

                <Button type="primary" htmlType="submit" loading={busy}>
                    Add task
                </Button>
            </Form>

            <Space wrap className="toolbar">
                <Input
                    aria-label="Search tasks"
                    placeholder="Search tasks"
                    value={search}
                    onChange={event => {
                        setSearch(event.target.value);
                        setPage(1);
                    }}
                />

                <Select
                    aria-label="Filter status"
                    value={statusFilter}
                    onChange={value => {
                        setStatusFilter(value);
                        setPage(1);
                    }}
                    options={[
                        { value: 'all', label: 'All statuses' },
                        ...statuses.map(status => ({
                            value: status.value,
                            label: status.label,
                        })),
                    ]}
                />
            </Space>

            {board ? (
                <TaskBoard {...props} />
            ) : (
                <TaskTable
                    {...props}
                    page={page}
                    limit={limit}
                    total={total}
                    totalPages={totalPages}
                    setPage={setPage}
                />
            )}
        </Card>
    );
}
