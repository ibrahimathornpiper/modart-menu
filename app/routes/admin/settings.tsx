import React, { useEffect } from 'react';
import {
    HiOutlinePlus,
    HiOutlineUsers,
    HiOutlineShieldCheck,
    HiOutlineUser,
    HiOutlinePencilSquare,
    HiOutlineTrash,
    HiOutlineXMark
} from "react-icons/hi2";
import { usersAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';

// Define modules with stable IDs
const MODULES = [
    { id: 'orders', label: 'SİPARİŞ YÖNETİMİ' },
    { id: 'content', label: 'İÇERİK YÖNETİMİ' },
    { id: 'crm', label: 'MÜŞTERİ YÖNETİMİ' },
    { id: 'inventory', label: 'KAYNAK YÖNETİMİ' },
    { id: 'analytics', label: 'ANALİTİK' },
    { id: 'campaigns', label: 'KAMPANYA YÖNETİMİ' },
    { id: 'settings', label: 'ERİŞİM AYARLARI' }
];

const INITIAL_PERMISSIONS = MODULES.reduce((acc, module) => ({
    ...acc,
    [module.id]: { view: false, edit: false }
}), {} as Record<string, { view: boolean; edit: boolean }>);

export default function AccessControlPage() {
    const { showToast } = useToast();
    const [isAddModalOpen, setIsAddModalOpen] = React.useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = React.useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = React.useState(false);

    // Users Data
    const [users, setUsers] = React.useState<any[]>([]);
    const [loading, setLoading] = React.useState(true);

    // Add User State
    const [newUser, setNewUser] = React.useState({
        username: '',
        password: '',
        role: 'admin'
    });

    // Edit User State
    const [editingUser, setEditingUser] = React.useState({
        id: 0,
        username: '',
        password: '', // Optional new password
    });

    // Delete User State
    const [userToDelete, setUserToDelete] = React.useState<{ id: number; username: string } | null>(null);

    // Permissions State
    const [permissions, setPermissions] = React.useState(INITIAL_PERMISSIONS);

    // Toggle for showing only checked permissions
    const [showOnlyChecked, setShowOnlyChecked] = React.useState(false);

    useEffect(() => {
        loadUsers();
    }, []);

    const loadUsers = async () => {
        try {
            const data = await usersAPI.getAll();
            setUsers(data);
        } catch (error) {
            console.error('Failed to load users', error);
        } finally {
            setLoading(false);
        }
    };

    const handlePermissionChange = (moduleId: string, type: 'view' | 'edit') => {
        setPermissions(prev => ({
            ...prev,
            [moduleId]: {
                ...(prev[moduleId] || { view: false, edit: false }),
                [type]: !prev[moduleId]?.[type]
            }
        }));
    };

    const handleCreateUser = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await usersAPI.create({
                ...newUser,
                permissions
            });
            showToast(`Kullanıcı oluşturuldu: ${newUser.username}`, 'success');
            setIsAddModalOpen(false);
            setNewUser({ username: '', password: '', role: 'admin' });
            setPermissions(INITIAL_PERMISSIONS);
            loadUsers();
        } catch (error) {
            showToast('Kullanıcı oluşturulamadı: ' + (error as Error).message, 'error');
        }
    };

    const handleEditClick = (user: any) => {
        setEditingUser({
            id: user.id,
            username: user.username,
            password: ''
        });

        if (user.permissions) {
            // Merge existing permissions with initial structure to ensure all keys exist
            // Also handles migration if keys changed (old keys will be ignored, new keys will be default false)
            setPermissions({ ...INITIAL_PERMISSIONS, ...user.permissions });
        } else {
            setPermissions(INITIAL_PERMISSIONS);
        }
        setIsEditModalOpen(true);
    };

    const handleUpdateUser = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await usersAPI.update(editingUser.id, {
                username: editingUser.username,
                password: editingUser.password || undefined,
                permissions
            });
            showToast(`Kullanıcı güncellendi: ${editingUser.username}`, 'success');
            setIsEditModalOpen(false);
            setEditingUser({ id: 0, username: '', password: '' });
            setPermissions(INITIAL_PERMISSIONS);
            loadUsers();
        } catch (error) {
            console.error('Update user error:', error);
            showToast('Kullanıcı güncellenemedi: ' + (error as Error).message, 'error');
        }
    };

    const handleDeleteClick = (user: { id: number; username: string }) => {
        setUserToDelete(user);
        setIsDeleteModalOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!userToDelete) return; // Guard clause

        try {
            await usersAPI.delete(userToDelete.id);
            showToast(`Kullanıcı silindi: ${userToDelete.username}`, 'success');
            setIsDeleteModalOpen(false);
            setUserToDelete(null);
            loadUsers();
        } catch (error) {
            console.error('Delete error details:', error);
            showToast('Silme başarısız: ' + (error as Error).message, 'error');
        }
    };

    // Stats calculation
    const totalUsers = users.length;
    const itemsStats = [
        { label: 'TOPLAM KULLANICI', value: totalUsers.toString(), icon: 'users' },
        { label: 'ADMİNLER', value: users.filter(u => u.role === 'admin').length.toString(), icon: 'shield' },
        { label: 'DİĞER', value: users.filter(u => u.role !== 'admin').length.toString(), icon: 'user' },
    ];

    return (
        <div className="space-y-8">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800">ERİŞİM KONTROLÜ (RBAC)</h2>
                    <p className="text-gray-500 text-sm">Rol tabanlı erişim kontrolü ve kullanıcı izin yönetimi</p>
                </div>
                <button
                    onClick={() => {
                        setPermissions(INITIAL_PERMISSIONS);
                        setIsAddModalOpen(true);
                    }}
                    className="px-4 py-2 bg-brand-primary text-white rounded-lg text-sm font-bold hover:bg-brand-primary/90 transition-colors shadow-lg shadow-brand-primary/20 flex items-center gap-2 whitespace-nowrap w-full md:w-auto justify-center"
                >
                    <HiOutlinePlus className="w-4.5 h-4.5" />
                    <span>Kullanıcı Ekle</span>
                </button>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {itemsStats.map((stat, index) => (
                    <div key={index} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-between group hover:border-brand-primary/30 transition-colors">
                        <div>
                            <div className="text-xs font-semibold text-gray-500 tracking-wider mb-2 uppercase">{stat.label}</div>
                            <div className="text-3xl font-bold text-gray-900">{stat.value}</div>
                        </div>
                        <div className="w-12 h-12 rounded-full bg-gray-50 flex items-center justify-center text-gray-400 group-hover:bg-brand-secondary/30 group-hover:text-brand-primary transition-colors">
                            {stat.icon === 'users' && <HiOutlineUsers className="w-6 h-6" />}
                            {stat.icon === 'shield' && <HiOutlineShieldCheck className="w-6 h-6" />}
                            {stat.icon === 'user' && <HiOutlineUser className="w-6 h-6" />}
                        </div>
                    </div>
                ))}
            </div>

            {/* Users Table */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="p-6 border-b border-gray-100">
                    <h3 className="text-lg font-bold text-gray-800">KULLANICI LİSTESİ</h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="text-xs text-gray-500 uppercase bg-gray-50/50 border-b border-gray-100">
                            <tr>
                                <th className="px-6 py-4 font-semibold">KULLANICI</th>
                                <th className="px-6 py-4 font-semibold">ROL</th>
                                <th className="px-6 py-4 font-semibold">SON AKTİF</th>
                                <th className="px-6 py-4 font-semibold text-right">İŞLEMLER</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {users.map((user) => (
                                <tr key={user.id} className="hover:bg-gray-50/50 transition-colors">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-full bg-brand-secondary/30 text-brand-primary flex items-center justify-center font-bold text-lg">
                                                {user.username.charAt(0).toUpperCase()}
                                            </div>
                                            <div>
                                                <div className="font-bold text-gray-900">{user.username}</div>
                                                <div className="text-xs text-gray-500 flex items-center gap-1">
                                                    <span className={`w-1.5 h-1.5 rounded-full ${user.status === 'active' ? 'bg-green-500' : 'bg-gray-300'}`}></span>
                                                    {user.status === 'active' ? 'Aktif' : 'Pasif'}
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${user.role === 'admin' ? 'bg-purple-100 text-purple-800 border border-purple-200' : 'bg-blue-100 text-blue-800 border border-blue-200'}`}>
                                            {user.role}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-gray-500 font-mono">
                                        {user.lastActive || '-'}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex items-center justify-end gap-2">
                                            <button
                                                onClick={() => handleEditClick(user)}
                                                className="text-gray-400 hover:text-brand-primary p-2 hover:bg-brand-secondary/20 rounded-lg transition-colors"
                                                title="Düzenle"
                                            >
                                                <HiOutlinePencilSquare className="w-4.5 h-4.5" />
                                            </button>
                                            <button
                                                onClick={() => handleDeleteClick(user)}
                                                className="text-gray-400 hover:text-red-500 p-2 hover:bg-red-50 rounded-lg transition-colors"
                                                title="Sil"
                                            >
                                                <HiOutlineTrash className="w-4.5 h-4.5" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {users.length === 0 && !loading && (
                                <tr>
                                    <td colSpan={4} className="px-6 py-4 text-center text-gray-500">
                                        Kullanıcı bulunamadı.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Add User Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                            <div>
                                <h3 className="text-xl font-bold text-gray-900">YENİ KULLANICI EKLE</h3>
                                <p className="text-sm text-gray-500">İzinlere sahip yeni bir kullanıcı hesabı oluşturun</p>
                            </div>
                            <button onClick={() => setIsAddModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                <HiOutlineXMark className="w-6 h-6" />
                            </button>
                        </div>

                        <form onSubmit={handleCreateUser} className="flex-1 overflow-y-auto p-6 space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">KULLANICI ADI</label>
                                    <input
                                        type="text"
                                        required
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={newUser.username}
                                        onChange={e => setNewUser({ ...newUser, username: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">ŞİFRE</label>
                                    <input
                                        type="password"
                                        required
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={newUser.password}
                                        onChange={e => setNewUser({ ...newUser, password: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <h4 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                                        <HiOutlineShieldCheck className="w-4 h-4 text-brand-primary" />
                                        MODÜL İZİNLERİ
                                    </h4>
                                    <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            className="w-4 h-4 rounded text-brand-primary focus:ring-brand-primary/50 border-gray-300"
                                            checked={showOnlyChecked}
                                            onChange={(e) => setShowOnlyChecked(e.target.checked)}
                                        />
                                        Sadece seçilenleri göster
                                    </label>
                                </div>
                                <div className="border border-gray-200 rounded-xl overflow-hidden">
                                    <table className="w-full text-sm text-left">
                                        <thead className="text-xs text-gray-500 uppercase bg-gray-50 border-b border-gray-200">
                                            <tr>
                                                <th className="px-6 py-3 font-semibold">MODÜL</th>
                                                <th className="px-6 py-3 font-semibold text-center w-24">GÖRÜNTÜLE</th>
                                                <th className="px-6 py-3 font-semibold text-center w-24">DÜZENLE</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {MODULES
                                                .filter(module => !showOnlyChecked || permissions[module.id]?.view || permissions[module.id]?.edit)
                                                .map((module) => (
                                                    <tr key={module.id} className="hover:bg-gray-50/50">
                                                        <td className="px-6 py-3 font-medium text-gray-700">
                                                            {module.label}
                                                        </td>
                                                        <td className="px-6 py-3 text-center">
                                                            <input
                                                                type="checkbox"
                                                                className="w-4 h-4 rounded text-brand-primary focus:ring-brand-primary/50 border-gray-300"
                                                                checked={permissions[module.id]?.view || false}
                                                                onChange={() => handlePermissionChange(module.id, 'view')}
                                                            />
                                                        </td>
                                                        <td className="px-6 py-3 text-center">
                                                            <input
                                                                type="checkbox"
                                                                className="w-4 h-4 rounded text-brand-primary focus:ring-brand-primary/50 border-gray-300"
                                                                checked={permissions[module.id]?.edit || false}
                                                                onChange={() => handlePermissionChange(module.id, 'edit')}
                                                            />
                                                        </td>
                                                    </tr>
                                                ))}
                                            {showOnlyChecked && MODULES.filter(m => permissions[m.id]?.view || permissions[m.id]?.edit).length === 0 && (
                                                <tr>
                                                    <td colSpan={3} className="px-6 py-4 text-center text-gray-500">
                                                        Hiçbir modül seçilmedi.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <button
                                type="submit"
                                className="w-full py-3 bg-brand-primary text-white rounded-xl hover:bg-brand-primary/90 transition-colors font-bold shadow-lg shadow-brand-primary/20 mt-4 uppercase tracking-wide"
                            >
                                oluştur
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit User Modal */}
            {isEditModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                            <div>
                                <h3 className="text-xl font-bold text-gray-900">KULLANICI DÜZENLE</h3>
                                <p className="text-sm text-gray-500">Kullanıcı bilgilerini ve izinlerini güncelleyin</p>
                            </div>
                            <button onClick={() => setIsEditModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                <HiOutlineXMark className="w-6 h-6" />
                            </button>
                        </div>

                        <form onSubmit={handleUpdateUser} className="flex-1 overflow-y-auto p-6 space-y-6">
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">KULLANICI ADI</label>
                                    <input
                                        type="text"
                                        required
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={editingUser.username}
                                        onChange={e => setEditingUser({ ...editingUser, username: e.target.value })}
                                    />
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">YENİ ŞİFRE <span className="text-xs font-normal text-gray-400 ml-1">(Boş bırakılırsa değişmez)</span></label>
                                        <input
                                            type="password"
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                            value={editingUser.password}
                                            onChange={e => setEditingUser({ ...editingUser, password: e.target.value })}
                                            placeholder="••••••••"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <h4 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                                        <HiOutlineShieldCheck className="w-4 h-4 text-brand-primary" />
                                        MODÜL İZİNLERİ
                                    </h4>
                                    <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            className="w-4 h-4 rounded text-brand-primary focus:ring-brand-primary/50 border-gray-300"
                                            checked={showOnlyChecked}
                                            onChange={(e) => setShowOnlyChecked(e.target.checked)}
                                        />
                                        Sadece seçilenleri göster
                                    </label>
                                </div>
                                <div className="border border-gray-200 rounded-xl overflow-hidden">
                                    <table className="w-full text-sm text-left">
                                        <thead className="text-xs text-gray-500 uppercase bg-gray-50 border-b border-gray-200">
                                            <tr>
                                                <th className="px-6 py-3 font-semibold">MODÜL</th>
                                                <th className="px-6 py-3 font-semibold text-center w-24">GÖRÜNTÜLE</th>
                                                <th className="px-6 py-3 font-semibold text-center w-24">DÜZENLE</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {MODULES
                                                .filter(module => !showOnlyChecked || permissions[module.id]?.view || permissions[module.id]?.edit)
                                                .map((module) => (
                                                    <tr key={module.id} className="hover:bg-gray-50/50">
                                                        <td className="px-6 py-3 font-medium text-gray-700">
                                                            {module.label}
                                                        </td>
                                                        <td className="px-6 py-3 text-center">
                                                            <input
                                                                type="checkbox"
                                                                className="w-4 h-4 rounded text-brand-primary focus:ring-brand-primary/50 border-gray-300"
                                                                checked={permissions[module.id]?.view || false}
                                                                onChange={() => handlePermissionChange(module.id, 'view')}
                                                            />
                                                        </td>
                                                        <td className="px-6 py-3 text-center">
                                                            <input
                                                                type="checkbox"
                                                                className="w-4 h-4 rounded text-brand-primary focus:ring-brand-primary/50 border-gray-300"
                                                                checked={permissions[module.id]?.edit || false}
                                                                onChange={() => handlePermissionChange(module.id, 'edit')}
                                                            />
                                                        </td>
                                                    </tr>
                                                ))}
                                            {showOnlyChecked && MODULES.filter(m => permissions[m.id]?.view || permissions[m.id]?.edit).length === 0 && (
                                                <tr>
                                                    <td colSpan={3} className="px-6 py-4 text-center text-gray-500">
                                                        Hiçbir modül seçilmedi.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <button
                                type="submit"
                                className="w-full py-3 bg-brand-primary text-white rounded-xl hover:bg-brand-primary/90 transition-colors font-bold shadow-lg shadow-brand-primary/20 mt-4 uppercase tracking-wide"
                            >
                                GÜNCELLE
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {isDeleteModalOpen && userToDelete && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden p-6 text-center">
                        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4 text-red-600">
                            <HiOutlineTrash className="w-8 h-8" />
                        </div>
                        <h3 className="text-xl font-bold text-gray-900 mb-2">Kullanıcıyı Sil</h3>
                        <p className="text-gray-500 mb-6">
                            <span className="font-bold text-gray-800">{userToDelete.username}</span> adlı kullanıcıyı silmek istediğinize emin misiniz? Bu işlem geri alınamaz.
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setIsDeleteModalOpen(false)}
                                className="flex-1 py-2.5 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200 transition-colors"
                            >
                                Vazgeç
                            </button>
                            <button
                                onClick={handleConfirmDelete}
                                className="flex-1 py-2.5 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-colors shadow-lg shadow-red-600/20"
                            >
                                Sil
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
