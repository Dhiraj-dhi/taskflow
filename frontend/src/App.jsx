
import React, { useState } from 'react';
import { Button } from 'antd';
import AuthPage from './pages/AuthPage.jsx';
import Workspace from './pages/Workspace.jsx';

export default function App() {
    const [token, setToken] = useState(
        () => localStorage.getItem('taskflow_token') || ''
    );

    function handleLogin(newToken) {
        localStorage.setItem('taskflow_token', newToken);
        setToken(newToken);
    }

    function handleLogout() {
        localStorage.removeItem('taskflow_token');
        setToken('');
    }

    return (
        <>
            <header className="app-header">
                <strong>TaskFlow</strong>

                {token && (
                    <Button onClick={handleLogout}>
                        Sign out
                    </Button>
                )}
            </header>

            <main>
                {token ? (
                    <Workspace
                        token={token}
                        onExpired={handleLogout}
                    />
                ) : (
                    <AuthPage onLogin={handleLogin} />
                )}
            </main>
        </>
    );
}
