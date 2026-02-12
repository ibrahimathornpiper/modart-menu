import React, { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { HiCheckCircle, HiExclamationCircle, HiXCircle, HiInformationCircle, HiExclamationTriangle } from "react-icons/hi2";

type NotificationType = 'confirm' | 'success' | 'error' | 'warning' | 'info';

interface NotificationOptions {
    message: string;
    title?: string;
    type: NotificationType;
    confirmText?: string;
    cancelText?: string;
    onConfirm?: () => void;
    onCancel?: () => void;
}

interface NotificationContextType {
    showConfirm: (message: string, onConfirm?: () => void, onCancel?: () => void, options?: Partial<NotificationOptions>) => void;
    showAlert: (message: string, type?: NotificationType, options?: Partial<NotificationOptions>) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const useConfirm = () => {
    const context = useContext(NotificationContext);
    if (!context) {
        throw new Error('useConfirm must be used within ConfirmProvider');
    }
    return context;
};

export const ConfirmProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [options, setOptions] = useState<NotificationOptions>({
        message: '',
        type: 'confirm',
        confirmText: 'Onayla',
        cancelText: 'İptal',
    });

    const showConfirm = (message: string, onConfirm?: () => void, onCancel?: () => void, extraOptions?: Partial<NotificationOptions>) => {
        setOptions({
            message,
            title: extraOptions?.title || 'Onay Gerekiyor',
            type: 'confirm',
            confirmText: extraOptions?.confirmText || 'Onayla',
            cancelText: extraOptions?.cancelText || 'İptal',
            onConfirm,
            onCancel,
        });
        setIsOpen(true);
    };

    const showAlert = (message: string, type: NotificationType = 'info', extraOptions?: Partial<NotificationOptions>) => {
        const defaultTitles: Record<string, string> = {
            success: 'Başarılı',
            error: 'Hata',
            warning: 'Uyarı',
            info: 'Bilgi'
        };

        setOptions({
            message,
            title: extraOptions?.title || defaultTitles[type] || 'Bildirim',
            type,
            confirmText: extraOptions?.confirmText || 'Tamam',
            onConfirm: extraOptions?.onConfirm,
        });
        setIsOpen(true);
    };

    const handleConfirm = () => {
        setIsOpen(false);
        if (options.onConfirm) {
            options.onConfirm();
        }
    };

    const handleCancel = () => {
        setIsOpen(false);
        if (options.onCancel) {
            options.onCancel();
        }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
        if (!isOpen) return;
        if (e.key === 'Enter') {
            handleConfirm();
        } else if (e.key === 'Escape') {
            handleCancel();
        }
    };

    useEffect(() => {
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, options]);

    const getIcon = () => {
        switch (options.type) {
            case 'success': return <HiCheckCircle className="w-12 h-12 text-green-500" />;
            case 'error': return <HiXCircle className="w-12 h-12 text-red-500" />;
            case 'warning': return <HiExclamationTriangle className="w-12 h-12 text-amber-500" />;
            case 'confirm': return <HiExclamationCircle className="w-12 h-12 text-blue-500" />;
            default: return <HiInformationCircle className="w-12 h-12 text-brand-primary" />;
        }
    };

    const getColors = () => {
        switch (options.type) {
            case 'success': return { iconBg: 'bg-green-50', btn: 'bg-green-600 hover:bg-green-700 shadow-green-200' };
            case 'error': return { iconBg: 'bg-red-50', btn: 'bg-red-600 hover:bg-red-700 shadow-red-200' };
            case 'warning': return { iconBg: 'bg-amber-50', btn: 'bg-amber-600 hover:bg-amber-700 shadow-amber-200' };
            case 'confirm': return { iconBg: 'bg-blue-50', btn: 'bg-brand-primary hover:bg-brand-primary/90 shadow-brand-primary/20' };
            default: return { iconBg: 'bg-brand-cream', btn: 'bg-brand-primary hover:bg-brand-primary/90 shadow-brand-primary/20' };
        }
    };

    const { iconBg, btn } = getColors();

    return (
        <NotificationContext.Provider value={{ showConfirm, showAlert }}>
            {children}

            {isOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    {/* Backdrop with aggressive blur for premium feel */}
                    <div
                        className="absolute inset-0 bg-black/40 backdrop-blur-md animate-in fade-in duration-300"
                        onClick={options.type === 'confirm' ? undefined : handleConfirm}
                    />

                    {/* Dialog Container */}
                    <div className="relative bg-white/95 backdrop-blur-xl border border-white/20 rounded-[2rem] shadow-[0_20px_50px_rgba(0,0,0,0.15)] max-w-sm w-full p-8 animate-in zoom-in-95 fade-in duration-300 flex flex-col items-center text-center">

                        {/* Icon Wrapper */}
                        <div className={`w-20 h-20 ${iconBg} rounded-3xl flex items-center justify-center mb-6 shadow-inner transform rotate-3`}>
                            <div className="transform -rotate-3">
                                {getIcon()}
                            </div>
                        </div>

                        {/* Text Content */}
                        <div className="space-y-2 mb-8">
                            <h3 className="text-2xl font-black text-gray-900 tracking-tight">
                                {options.title}
                            </h3>
                            <p className="text-gray-500 font-medium leading-relaxed">
                                {options.message}
                            </p>
                        </div>

                        {/* Actions */}
                        <div className="flex gap-3 w-full">
                            {options.type === 'confirm' && (
                                <button
                                    onClick={handleCancel}
                                    className="flex-1 px-6 py-4 bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold rounded-2xl transition-all active:scale-95"
                                >
                                    {options.cancelText}
                                </button>
                            )}
                            <button
                                onClick={handleConfirm}
                                className={`flex-1 px-6 py-4 ${btn} text-white font-bold rounded-2xl transition-all shadow-lg active:scale-95`}
                                autoFocus
                            >
                                {options.confirmText}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </NotificationContext.Provider>
    );
};
