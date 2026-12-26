
import React from 'react';
import { Card, Col, Row, Select, Tag } from 'antd';
import { statuses } from '../constants/tasks.js';

function getTodayDate() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

function DueDateTag({ task }) {
    if (!task.due_date) return null;

    const today = getTodayDate();
    const dueDate = task.due_date;

    const formattedDate = new Date(
        `${dueDate}T00:00:00`
    ).toLocaleDateString();

    if (task.status !== 'done' && dueDate < today) {
        return (
            <Tag color="error">
                Overdue: {formattedDate}
            </Tag>
        );
    }

    if (task.status !== 'done' && dueDate === today) {
        return (
            <Tag color="warning">
                Due today
            </Tag>
        );
    }

    return (
        <Tag color={task.status === 'done' ? 'success' : 'processing'}>
            {task.status === 'done'
                ? `Completed: ${formattedDate}`
                : `Due: ${formattedDate}`}
        </Tag>
    );
}

export default function TaskBoard({ tasks, busy, updateTask }) {
    return (
        <Row gutter={[12, 12]}>
            {statuses.map(status => (
                <Col xs={24} md={8} key={status.value}>
                    <Card
                        title={status.label}
                        onDragOver={event => event.preventDefault()}
                        onDrop={event => {
                            event.preventDefault();

                            const task = tasks.find(
                                t => String(t.id) ===
                                    event.dataTransfer.getData('text/plain')
                            );

                            if (
                                task &&
                                !busy &&
                                task.status !== status.value
                            ) {
                                updateTask(task, status.value);
                            }
                        }}
                    >
                        {tasks
                            .filter(t => t.status === status.value)
                            .map(task => (
                                <Card
                                    size="small"
                                    className="board-task"
                                    key={task.id}
                                    draggable={!busy}
                                    onDragStart={event =>
                                        event.dataTransfer.setData(
                                            'text/plain',
                                            String(task.id)
                                        )
                                    }
                                >
                                    <p>{task.title}</p>

                                    <DueDateTag task={task} />

                                    <Select
                                        aria-label={`Status for ${task.title}`}
                                        value={task.status}
                                        disabled={busy}
                                        options={statuses}
                                        onChange={value =>
                                            updateTask(task, value)
                                        }
                                    />
                                </Card>
                            ))}
                    </Card>
                </Col>
            ))}
        </Row>
    );
}
