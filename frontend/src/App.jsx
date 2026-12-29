
import React, { useState } from 'react';
import { Alert, Button, Spin } from 'antd';
import AuthPage from './pages/AuthPage.jsx';
import Workspace from './pages/Workspace.jsx';
import { useAuth } from './context/AuthContext.jsx';

export default function App() {
	const { user, loading, logout } = useAuth();
	const [error, setError] = useState('');

	async function handleLogout() {
		setError('');

		try {
			await logout();
		} catch (err) {
			setError(err.message);
		}
	}

	if (loading) {
		return (
			<div className="app-loading">
				<Spin size="large" />
			</div>
		);
	}

	return (
		<>
			<header className="app-header">
				<strong>TaskFlow</strong>

				{user && (
					<div className="app-header-user">
						<span>{user.email}</span>

						<Button onClick={handleLogout}>
							Sign out
						</Button>
					</div>
				)}
			</header>

			<main>
				{error && (
					<Alert
						type="error"
						message={error}
						showIcon
						closable
						onClose={() => setError('')}
					/>
				)}

				{user ? (
					<Workspace onExpired={logout} />
				) : (
					<AuthPage />
				)}
			</main>
		</>
	);
}
