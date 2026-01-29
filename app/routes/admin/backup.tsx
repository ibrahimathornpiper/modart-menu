import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import {
    HiOutlineArrowDownTray,
    HiOutlineArrowUturnLeft,
    HiOutlineCloudArrowUp,
    HiOutlineExclamationTriangle,
    HiOutlineCheckCircle,
    HiOutlineXMark,
    HiOutlineArrowLeft
} from "react-icons/hi2";
import { backupsAPI, type Backup } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function BackupManagementPage() {
    const navigate = useNavigate();
    const { adminUser: user } = useAuth();

    const [backups, setBackups] = useState<Backup[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [restoring, setRestoring] = useState<string | null>(null);
    const [creating, setCreating] = useState(false);
    const [confirmRestore, setConfirmRestore] = useState<Backup | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    // Only main admin can access
    useEffect(() => {
        if (user && user.username !== 'admin') {
            navigate('/admin/pos');
        }
    }, [user, navigate]);

    const loadBackups = async () => {
        try {
            setLoading(true);
            setError(null);
            const data = await backupsAPI.getAll();
            setBackups(data);
        } catch (err: any) {
            setError(err.message || 'Yedekler yüklenemedi');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadBackups();
    }, []);

    const handleCreateBackup = async () => {
        try {
            setCreating(true);
            setError(null);
            const result = await backupsAPI.create();
            setSuccessMessage(`Yedek oluşturuldu: ${result.filename} (${result.size})`);
            loadBackups();
            setTimeout(() => setSuccessMessage(null), 5000);
        } catch (err: any) {
            setError(err.message || 'Yedek oluşturulamadı');
        } finally {
            setCreating(false);
        }
    };

    const handleRestoreBackup = async (backup: Backup) => {
        try {
            setRestoring(backup.filename);
            setError(null);
            const result = await backupsAPI.restore(backup.filename);
            setSuccessMessage(result.message);
            setConfirmRestore(null);
            setTimeout(() => setSuccessMessage(null), 5000);
        } catch (err: any) {
            setError(err.message || 'Yedek geri yüklenemedi');
        } finally {
            setRestoring(null);
        }
    };

    if (user?.username !== 'admin') {
        return (
            <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
                <div className="text-center">
                    <HiOutlineExclamationTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
                    <h1 className="text-xl font-bold text-gray-800">Erişim Reddedildi</h1>
                    <p className="text-gray-600">Bu sayfaya sadece ana admin kullanıcısı erişebilir.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-100 p-4 md:p-8">
            <div className="max-w-4xl mx-auto">
                {/* Header */}
                <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => navigate('/admin/settings')}
                            className="p-2 bg-white rounded-lg shadow-sm hover:bg-gray-50 transition-colors"
                        >
                            <HiOutlineArrowLeft className="w-5 h-5 text-gray-600" />
                        </button>
                        <div>
                            <h1 className="text-2xl font-bold text-gray-900">Yedek Yönetimi</h1>
                            <p className="text-gray-500 text-sm">Veritabanı yedeklerini görüntüle ve geri yükle</p>
                        </div>
                    </div>
                    <button
                        onClick={handleCreateBackup}
                        disabled={creating}
                        className="px-4 py-2 bg-brand-primary text-white rounded-lg font-medium flex items-center gap-2 hover:bg-brand-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-lg shadow-brand-primary/20"
                    >
                        <HiOutlineCloudArrowUp className="w-5 h-5" />
                        {creating ? 'Oluşturuluyor...' : 'Yeni Yedek Oluştur'}
                    </button>
                </div>

                {/* Success Message */}
                {successMessage && (
                    <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-xl flex items-center gap-3">
                        <HiOutlineCheckCircle className="w-6 h-6 text-green-600 flex-shrink-0" />
                        <p className="text-green-800 font-medium">{successMessage}</p>
                    </div>
                )}

                {/* Error Message */}
                {error && (
                    <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3">
                        <HiOutlineExclamationTriangle className="w-6 h-6 text-red-600 flex-shrink-0" />
                        <p className="text-red-800 font-medium">{error}</p>
                    </div>
                )}

                {/* Backups List */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                    <div className="p-6 border-b border-gray-100">
                        <h2 className="text-lg font-bold text-gray-800">Mevcut Yedekler</h2>
                        <p className="text-sm text-gray-500">Toplam {backups.length} yedek bulundu</p>
                    </div>

                    {loading ? (
                        <div className="p-12 text-center">
                            <div className="animate-spin w-8 h-8 border-4 border-brand-primary border-t-transparent rounded-full mx-auto"></div>
                            <p className="text-gray-500 mt-4">Yedekler yükleniyor...</p>
                        </div>
                    ) : backups.length === 0 ? (
                        <div className="p-12 text-center">
                            <HiOutlineArrowDownTray className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                            <p className="text-gray-500">Henüz yedek bulunmuyor</p>
                            <p className="text-gray-400 text-sm">Yeni bir yedek oluşturmak için yukarıdaki butonu kullanın</p>
                        </div>
                    ) : (
                        <div className="divide-y divide-gray-100">
                            {backups.map((backup) => (
                                <div
                                    key={backup.filename}
                                    className="p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-gray-50/50 transition-colors"
                                >
                                    <div className="flex-1 min-w-0">
                                        <p className="font-mono text-sm font-medium text-gray-900 truncate">
                                            {backup.filename}
                                        </p>
                                        <div className="flex flex-wrap items-center gap-3 mt-1 text-sm text-gray-500">
                                            <span>{backup.dateFormatted}</span>
                                            <span className="text-gray-300">•</span>
                                            <span>{backup.sizeFormatted}</span>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setConfirmRestore(backup)}
                                        disabled={restoring === backup.filename}
                                        className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-medium flex items-center gap-2 hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                                    >
                                        <HiOutlineArrowUturnLeft className="w-4 h-4" />
                                        {restoring === backup.filename ? 'Geri yükleniyor...' : 'Geri Yükle'}
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Warning Note */}
                <div className="mt-6 p-4 bg-amber-50 border border-amber-200 rounded-xl">
                    <div className="flex gap-3">
                        <HiOutlineExclamationTriangle className="w-6 h-6 text-amber-600 flex-shrink-0" />
                        <div>
                            <p className="font-medium text-amber-800">Dikkat!</p>
                            <p className="text-sm text-amber-700 mt-1">
                                Bir yedeği geri yüklemek mevcut veritabanını tamamen değiştirir.
                                Geri yükleme öncesinde mevcut verileriniz otomatik olarak yedeklenir.
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Confirm Restore Modal */}
            {confirmRestore && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6">
                        <div className="flex justify-between items-start mb-4">
                            <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center">
                                <HiOutlineExclamationTriangle className="w-6 h-6 text-amber-600" />
                            </div>
                            <button
                                onClick={() => setConfirmRestore(null)}
                                className="text-gray-400 hover:text-gray-600"
                            >
                                <HiOutlineXMark className="w-6 h-6" />
                            </button>
                        </div>
                        <h3 className="text-xl font-bold text-gray-900 mb-2">Yedeği Geri Yükle?</h3>
                        <p className="text-gray-600 mb-4">
                            <span className="font-mono text-sm bg-gray-100 px-2 py-1 rounded">{confirmRestore.filename}</span>
                            <br />
                            <span className="text-sm text-gray-500 mt-2 block">
                                Tarih: {confirmRestore.dateFormatted}
                            </span>
                        </p>
                        <p className="text-sm text-amber-600 mb-6">
                            ⚠️ Bu işlem mevcut veritabanınızı seçilen yedek ile değiştirecek.
                            Mevcut verileriniz otomatik olarak yedeklenecek.
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setConfirmRestore(null)}
                                className="flex-1 py-2.5 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200 transition-colors"
                            >
                                Vazgeç
                            </button>
                            <button
                                onClick={() => handleRestoreBackup(confirmRestore)}
                                disabled={restoring !== null}
                                className="flex-1 py-2.5 bg-amber-500 text-white rounded-xl font-bold hover:bg-amber-600 transition-colors disabled:opacity-50"
                            >
                                {restoring ? 'Geri Yükleniyor...' : 'Geri Yükle'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
