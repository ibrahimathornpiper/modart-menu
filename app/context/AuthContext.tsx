
import React, { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { authAPI } from '../services/api';

interface User {
    username: string;
    name?: string;
    email?: string;
    phone?: string; // Added
    role: string;
    segment?: string;
    permissions?: any;
}

interface AuthContextType {
    adminUser: User | null;
    adminToken: string | null;
    user: User | null;
    register: (email: string, password: string, name: string, phone: string) => Promise<boolean>;
    logout: () => void;
    logoutAdmin: () => void;
    isAuthenticated: boolean;
    isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    // Admin Session State
    const [adminUser, setAdminUser] = useState<User | null>(null);
    const [adminToken, setAdminToken] = useState<string | null>(null);

    // Customer Session State
    const [user, setUser] = useState<User | null>(null);
    const [token, setToken] = useState<string | null>(null);

    // Load sessions from localStorage on mount + Handle social login callback
    useEffect(() => {
        // Check for token in URL (Social Login Redirect)
        const params = new URLSearchParams(window.location.search);
        const urlToken = params.get('token');
        const urlUser = params.get('user');

        if (urlToken && urlUser) {
            try {
                const userData = JSON.parse(decodeURIComponent(urlUser));
                setToken(urlToken);
                setUser(userData);
                localStorage.setItem('token', urlToken);
                localStorage.setItem('user', JSON.stringify(userData));
                // Clear URL params
                window.history.replaceState({}, document.title, window.location.pathname);
            } catch (e) {
                console.error('Failed to parse social user data:', e);
            }
        }

        // Load Admin Session
        const savedAdminToken = localStorage.getItem('admin_token');
        const savedAdminUser = localStorage.getItem('admin_user');
        if (savedAdminToken && savedAdminUser) {
            setAdminToken(savedAdminToken);
            setAdminUser(JSON.parse(savedAdminUser));
        }

        // Load Customer Session
        const savedToken = localStorage.getItem('token');
        if (savedToken && !urlToken) {
            setToken(savedToken);
            // Refresh profile from server to get latest name/data
            authAPI.getMe().then(freshUser => {
                setUser(freshUser);
                localStorage.setItem('user', JSON.stringify(freshUser));
            }).catch(() => {
                // Fallback to saved user if refresh fails
                const savedUser = localStorage.getItem('user');
                if (savedUser) setUser(JSON.parse(savedUser));
            });
        }
    }, []);

    // Customer Login (Enforces Role != 'admin' effectively by context, but we will enforce in logic too)
    const login = async (username: string, password: string): Promise<boolean> => {
        try {
            const data = await authAPI.login(username, password);

            // SECURITY: If user is admin, do NOT allow login as simple customer unless we want to allow admins to order food.
            // Requirement said "user cant acces to admin with his login".
            // It also said "admin cant access with his login to user login". 
            // So if role is 'admin', we should block it here?? 
            // Actually, let's just treat it as a valid customer session for now, OR block it.
            // User: "admin cant access with his login to user login". Okay, BLOCK IT.
            if (data.user.role === 'admin' || data.user.role === 'superadmin') {
                console.error('Admins cannot log in via Customer portal.');
                return false;
            }

            setToken(data.token);
            setUser(data.user);
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            return true;
        } catch (error) {
            console.error('Login error:', error);
            return false;
        }
    };

    const register = async (email: string, password: string, name: string, phone: string): Promise<boolean> => {
        try {
            const data = await authAPI.register(email, password, email, name, phone);
            setToken(data.token);
            setUser(data.user);
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            return true;
        } catch (error) {
            console.error('Register error:', error);
            return false;
        }
    };

    // Admin Login
    const loginAdmin = async (username: string, password: string): Promise<boolean> => {
        try {
            const data = await authAPI.login(username, password);

            // SECURITY: Ensure only admins can log in here
            if (data.user.role !== 'admin' && data.user.role !== 'superadmin') {
                console.error('Only admins allowed.');
                return false;
            }

            setAdminToken(data.token);
            setAdminUser(data.user);
            localStorage.setItem('admin_token', data.token);
            localStorage.setItem('admin_user', JSON.stringify(data.user));
            return true;
        } catch (error) {
            console.error('Admin Login error:', error);
            return false;
        }
    };

    const logout = () => {
        setUser(null);
        setToken(null);
        localStorage.removeItem('token');
        localStorage.removeItem('user');
    };

    const logoutAdmin = () => {
        setAdminUser(null);
        setAdminToken(null);
        localStorage.removeItem('admin_token');
        localStorage.removeItem('admin_user');
    };

    const isAdmin = !!adminUser; // Simple check if admin session exists

    return (
        <AuthContext.Provider value={{
            user,
            token,
            adminUser,
            adminToken,
            login,
            loginAdmin,
            register,
            logout,
            logoutAdmin,
            isAuthenticated: !!user, // Customer authenticated
            isAdmin
        }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within a AuthProvider');
    }
    return context;
}
