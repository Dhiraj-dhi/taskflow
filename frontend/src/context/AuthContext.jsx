
import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from 'react';
import { authApi } from '../api/services.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // Restore the existing cookie-based session.
    const refreshUser = useCallback(async (signal) => {
        try {
            const result = await authApi.me(signal);
            setUser(result.user);
            return result.user;
        } catch (error) {
            if (error.status === 401) {
                setUser(null);
                return null;
            }

            throw error;
        }
    }, []);

    // Login or register and store the returned user.
    const login = useCallback(async (register, credentials) => {
        const result = await authApi.submit(register, credentials);
        setUser(result.user);
        return result.user;
    }, []);

    // End the server-side session.
    const logout = useCallback(async () => {
        try {
            await authApi.logout();
            setUser(null);
        } catch (error) {
            if (error.status === 401) {
                setUser(null);
                return;
            }

            throw error;
        }
    }, []);

    // Check authentication when the application starts.
    useEffect(() => {
        const controller = new AbortController();

        async function initializeAuth() {
            try {
                await refreshUser(controller.signal);
            } catch (error) {
                if (error.name !== 'AbortError') {
                    console.error('Session restoration failed:', error);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        initializeAuth();

        return () => controller.abort();
    }, [refreshUser]);

    const value = useMemo(() => ({
        user,
        loading,
        login,
        logout,
        refreshUser,
    }), [user, loading, login, logout, refreshUser]);

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }

    return context;
}
