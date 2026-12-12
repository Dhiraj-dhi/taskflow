import React from 'react';
import { Card, Col, Row, Select } from 'antd';
import { statuses } from '../constants/tasks.js';

export default function TaskBoard({ tasks, busy, updateTask }) {
    return (
        <Row gutter={[12, 12]}>
            {statuses.map(status => (
                <Col xs={24} md={8} key={status.value}>
                    <Card title={status.label} onDragOver={event => event.preventDefault()} onDrop={event => {
                        event.preventDefault();
                        const task = tasks.find(t => String(t.id) === event.dataTransfer.getData('text/plain'));
                        if (task && !busy && task.status !== status.value) updateTask(task, status.value);
                    }}>
                        {tasks.filter(t => t.status === status.value).map(task => (
                            <Card size="small" className="board-task" key={task.id} draggable={!busy}
                                onDragStart={event => event.dataTransfer.setData('text/plain', String(task.id))}>
                                <p>{task.title}</p>
                                <Select aria-label={`Status for ${task.title}`} value={task.status} disabled={busy}
                                    options={statuses} onChange={value => updateTask(task, value)} />
                            </Card>
                        ))}
                    </Card>
                </Col>
            ))}
        </Row>
    );
}
