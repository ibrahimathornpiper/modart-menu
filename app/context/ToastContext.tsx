import React, { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { HiCheckCircle } from "react-icons/hi2";

// React 19 / Vite synchronization comment
type ToastType = 'success' | 'error' | 'info';

interface Toast {
    id: string;
    message: string;
    type: ToastType;
}

interface ToastContextType {
    showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
    const [toasts, setToasts] = useState<Toast[]>([]);

    const showToast = (message: string, type: ToastType = 'success') => {
        const id = Math.random().toString(36).substring(2, 9);
        const newToast = { id, message, type };
        setToasts((prev) => [...prev, newToast]);

        // Auto remove after 2 seconds
        setTimeout(() => {
            removeToast(id);
        }, 2000);
    };

    const removeToast = (id: string) => {
        setToasts((prev) => prev.filter((toast) => toast.id !== id));
    };

    return (
        <ToastContext.Provider value={{ showToast }}>
            {children}
            <div className="fixed top-24 left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-2 w-full max-w-sm px-4 pointer-events-none">
                {toasts.map((toast) => (
                    <div
                        key={toast.id}
                        className={`
                            pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl shadow-xl transform transition-all duration-300 animate-in slide-in-from-top-2 fade-in
                            ${toast.type === 'success' ? 'bg-gray-900 text-white' : ''}
                            ${toast.type === 'error' ? 'bg-red-600 text-white' : ''}
                            ${toast.type === 'info' ? 'bg-blue-600 text-white' : ''}
                        `}
                    >
                        {toast.type === 'success' && (
                            <HiCheckCircle className="w-5 h-5 text-green-400" />
                        )}
                        <p className="text-sm font-medium">{toast.message}</p>
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
}

export function useToast() {
    const context = useContext(ToastContext);
    if (context === undefined) {
        throw new Error('useToast must be used within a ToastProvider');
    }
    return context;
}
