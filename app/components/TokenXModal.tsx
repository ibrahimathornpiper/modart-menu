import React, { useState } from 'react';
import { HiOutlineXMark, HiOutlineCloud, HiOutlineBolt } from "react-icons/hi2";
import { useToast } from '../context/ToastContext';

interface TokenXModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export function TokenXModal({ isOpen, onClose }: TokenXModalProps) {
    const { showToast } = useToast();
    const [apiUrl, setApiUrl] = useState('');
    const [apiKey, setApiKey] = useState('');
    const [isTestMode, setIsTestMode] = useState(false);
    const [isTestingConnection, setIsTestingConnection] = useState(false);

    if (!isOpen) return null;

    const handleTestConnection = () => {
        setIsTestingConnection(true);
        // Mock connection test
        setTimeout(() => {
            setIsTestingConnection(false);
            showToast('Bağlantı testi başarılı! Token X sunucularına erişilebiliyor.', 'success');
        }, 1500);
    };

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        // Mock save
        showToast('Entegrasyon ayarları kaydedildi.', 'success');
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                    <div>
                        <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                            <HiOutlineBolt className="text-amber-500" />
                            TOKEN X ENTEGRASYON
                        </h3>
                        <p className="text-sm text-gray-500">Harici API bağlantısını yapılandırın</p>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
                    >
                        <HiOutlineXMark className="w-6 h-6" />
                    </button>
                </div>

                <form onSubmit={handleSave} className="p-6 space-y-6 overflow-y-auto">
                    {/* Cloud API Config Section */}
                    <div className="space-y-4">
                        <div className="flex items-center gap-2 text-sm font-bold text-gray-900 uppercase tracking-wider">
                            <HiOutlineCloud className="w-4 h-4 text-brand-primary" />
                            Cloud API Yapılandırması
                        </div>

                        <div className="space-y-4 bg-gray-50 p-4 rounded-xl border border-gray-200">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">API ENDPOINT URL</label>
                                <input
                                    type="url"
                                    placeholder="https://api.tokenx.com/v1"
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50 text-sm font-mono placeholder:text-gray-400"
                                    value={apiUrl}
                                    onChange={(e) => setApiUrl(e.target.value)}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">API KEY / AUTH TOKEN</label>
                                <input
                                    type="password"
                                    placeholder="tk_live_..."
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50 text-sm font-mono placeholder:text-gray-400"
                                    value={apiKey}
                                    onChange={(e) => setApiKey(e.target.value)}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Test Mode Toggle */}
                    <div className="flex items-center justify-between p-4 bg-amber-50 rounded-xl border border-amber-100">
                        <div>
                            <div className="font-bold text-amber-900 text-sm">Test Modu</div>
                            <div className="text-xs text-amber-700 mt-0.5">Canlı ortam yerine simülatöre yönlendir</div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                className="sr-only peer"
                                checked={isTestMode}
                                onChange={(e) => setIsTestMode(e.target.checked)}
                            />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-amber-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                        </label>
                    </div>

                    {/* Connection Test */}
                    <button
                        type="button"
                        onClick={handleTestConnection}
                        disabled={isTestingConnection}
                        className="w-full py-2.5 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200 transition-colors flex items-center justify-center gap-2"
                    >
                        {isTestingConnection ? (
                            <>
                                <div className="w-4 h-4 border-2 border-gray-500 border-t-transparent rounded-full animate-spin"></div>
                                Test Ediliyor...
                            </>
                        ) : (
                            <>
                                <HiOutlineBolt className="w-4 h-4" />
                                Bağlantı Testi Test Et
                            </>
                        )}
                    </button>

                    {/* Footer Actions */}
                    <div className="flex gap-3 pt-2 border-t border-gray-100 mt-6">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 py-3 text-gray-600 bg-white border border-gray-300 rounded-xl font-bold hover:bg-gray-50 transition-colors"
                        >
                            İptal
                        </button>
                        <button
                            type="submit"
                            className="flex-1 py-3 bg-brand-primary text-white rounded-xl font-bold shadow-lg shadow-brand-primary/20 hover:bg-brand-primary/90 transition-colors"
                        >
                            Kaydet
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
