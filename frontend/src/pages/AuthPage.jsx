import React, { useState } from 'react';
import { Alert, Button, Card, Form, Input } from 'antd';
import { authApi } from '../api/services.js';

export default function AuthPage({ onLogin }) {
    const [register, setRegister] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function submit(values) {
        setBusy(true);
        setError('');
        try {
            const result = await authApi.submit(register, values);
            onLogin(result.token);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <Card title={register ? 'Create account' : 'Sign in'} className="login">
            {error && <Alert type="error" message={error} showIcon />}
            <Form layout="vertical" onFinish={submit}>
                <Form.Item label="Email" name="email" rules={[{ required: true, type: 'email' }]}>
                    <Input />
                </Form.Item>
                <Form.Item label="Password" name="password" rules={[{ required: true, min: 8 }]}>
                    <Input.Password />
                </Form.Item>
                <Button type="primary" htmlType="submit" loading={busy}>Continue</Button>
                <Button type="link" disabled={busy} onClick={() => setRegister(!register)}>
                    {register ? 'Sign in' : 'Register'}
                </Button>
            </Form>
        </Card>
    );
}
