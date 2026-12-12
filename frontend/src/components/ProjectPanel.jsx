import React from 'react';
import { Button, Card, Form, Input, Popconfirm, Select, Space } from 'antd';

export default function ProjectPanel({ projects, id, setId, busy, createProject, deleteProject }) {
    const [form] = Form.useForm();
    return (
        <Card title="Projects">
            <Form form={form} layout="inline" onFinish={async values => {
                if (await createProject(values)) form.resetFields();
            }}>
                <Form.Item name="name" rules={[{ required: true, whitespace: true }]}>
                    <Input aria-label="Project name" placeholder="New project" />
                </Form.Item>
                <Button type="primary" htmlType="submit" loading={busy}>Create project</Button>
            </Form>
            <Space wrap className="toolbar">
                <Select aria-label="Select project" placeholder="Select project" value={id ?? undefined}
                    disabled={busy} onChange={setId} options={projects.map(p => ({ label: p.name, value: p.id }))} />
                {id != null && <Popconfirm title="Delete project and all tasks?" onConfirm={deleteProject}>
                    <Button danger disabled={busy}>Delete project</Button>
                </Popconfirm>}
            </Space>
        </Card>
    );
}
