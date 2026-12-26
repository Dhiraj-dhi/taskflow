import React from 'react';
import { Alert, Card, Col, Row, Statistic } from 'antd';
import useWorkspace from '../hooks/useWorkspace.js';
import ProjectPanel from '../components/ProjectPanel.jsx';
import TaskPanel from '../components/TaskPanel.jsx';

export default function Workspace({ token, onExpired }) {
    const state = useWorkspace(token, onExpired);
    const done = state.stats.completedTasks;
    const totalTasks = state.stats.totalTasks;
    return (
        <>
            {state.error && <Alert type="error" showIcon closable message={state.error} onClose={() => state.setError('')} />}
            <h1>Workspace overview</h1>
            <Row gutter={[16, 16]}>
                {[
                    ['Projects', state.projects.length],
                    ['Tasks', totalTasks],
                    ['Completed', done],
                ].map(([label, value]) => (
                    <Col xs={24} sm={8} key={label}>
                        <Card>
                            <Statistic title={label} value={value} />
                        </Card>
                    </Col>
                ))}
            </Row>
            <ProjectPanel {...state} />
            {state.id != null && (
                <TaskPanel
                    key={state.id}
                    {...state}
                    done={done}
                    totalTasks={totalTasks}
                />
            )}
        </>
    );
}
