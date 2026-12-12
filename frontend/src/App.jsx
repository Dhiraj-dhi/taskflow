import React, { useState } from 'react';
import { Button } from 'antd';
import AuthPage from './pages/AuthPage.jsx';
import Workspace from './pages/Workspace.jsx';

export default function App() {
    const [token, setToken] = useState('');
    return (
        <>
            <header className="app-header">
                <strong>TaskFlow</strong>
                {token && <Button onClick={() => setToken('')}>Sign out</Button>}
            </header>
            <main>
                {token ? <Workspace token={token} onExpired={() => setToken('')} /> : <AuthPage onLogin={setToken} />}
            </main>
        </>
    );
}
