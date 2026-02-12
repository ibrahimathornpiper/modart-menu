import React, { useState, useEffect } from 'react';
import { HiOutlineMagnifyingGlass, HiOutlineXMark, HiOutlineSparkles, HiOutlinePencilSquare, HiOutlineTrash, HiOutlineUser, HiOutlineShoppingBag, HiOutlineCalendar, HiChevronUp, HiChevronDown } from "react-icons/hi2";
import { customersAPI, workshopsAPI, customerCategoriesAPI, type Customer, type Order, type CustomerCategory } from '../../services/api';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';


export default function CustomersPage() {
    const { showConfirm, showAlert } = useConfirm();
    const { showToast } = useToast();

    const [filter, setFilter] = useState('Tümü');
    const [searchQuery, setSearchQuery] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [categories, setCategories] = useState<CustomerCategory[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
    const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
    const [customerWorkshops, setCustomerWorkshops] = useState<any[]>([]);
    const [selectedTab, setSelectedTab] = useState<'profile' | 'orders' | 'workshops'>('profile');
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
    const [newCategoryName, setNewCategoryName] = useState('');
    const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);
    const [sortField, setSortField] = useState<keyof Customer | 'category'>('name');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

    const toggleOrder = (orderId: number) => {
        if (expandedOrderId === orderId) {
            setExpandedOrderId(null);
        } else {
            setExpandedOrderId(orderId);
        }
    };

    const handleSort = (field: keyof Customer | 'category') => {
        if (sortField === field) {
            setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
        } else {
            setSortField(field);
            setSortOrder('asc');
        }
    };

    // New Customer Form State
    const [newCustomer, setNewCustomer] = useState({
        name: '',
        email: '',
        phone: '',
        source: 'Manual',
    });

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            const [customersData, categoriesData] = await Promise.all([
                customersAPI.getAll(),
                customerCategoriesAPI.getAll()
            ]);
            setCustomers(customersData);
            setCategories(categoriesData);
        } catch (error) {
            console.error('Failed to load data:', error);
        } finally {
            setLoading(false);
        }
    };

    const loadCustomers = async () => {
        try {
            const data = await customersAPI.getAll();
            setCustomers(data);
        } catch (error) {
            console.error('Failed to load customers:', error);
        }
    };

    const filteredCustomers = customers
        .filter(c => {
            const matchesFilter = filter === 'Tümü' ||
                (filter === 'Monthly Workshop' && c.category?.name === 'Monthly Workshop') ||
                (filter === 'Special Event' && c.category?.name === 'Special Event') ||
                (c.category?.name === filter);

            const matchesSearch =
                c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                c.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
                (c.phone || '').includes(searchQuery);
            return matchesFilter && matchesSearch;
        })
        .sort((a, b) => {
            let aValue: any = a[sortField as keyof Customer];
            let bValue: any = b[sortField as keyof Customer];

            if (sortField === 'category') {
                aValue = a.category?.name || '';
                bValue = b.category?.name || '';
            }

            if (typeof aValue === 'string') {
                aValue = aValue.toLowerCase();
                bValue = bValue.toLowerCase();
                return sortOrder === 'asc'
                    ? aValue.localeCompare(bValue, 'tr')
                    : bValue.localeCompare(aValue, 'tr');
            }

            const numA = Number(aValue) || 0;
            const numB = Number(bValue) || 0;

            return sortOrder === 'asc' ? numA - numB : numB - numA;
        });

    const handleAddCustomer = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await customersAPI.create({
                name: newCustomer.name,
                email: newCustomer.email,
                phone: newCustomer.phone,
                source: newCustomer.source,
                segment: 'new',
                totalSpent: 0,
                workshopsAttended: 0,
                lastVisit: new Date().toISOString(),
                ordersCount: 0
            });
            await loadCustomers();
            setIsModalOpen(false);
            setNewCustomer({ name: '', email: '', phone: '', source: 'Manual' });
            showToast('Müşteri başarıyla eklendi', 'success');

        } catch (error) {
            showAlert('Müşteri eklenemedi: ' + (error as Error).message, 'error');
        }
    };

    const handleEditClick = async (customer: Customer) => {
        setSelectedCustomer(customer);
        try {
            const [orders, workshops] = await Promise.all([
                customersAPI.getOrders(customer.id),
                customersAPI.getWorkshops(customer.id)
            ]);
            setCustomerOrders(orders);
            setCustomerWorkshops(workshops);
        } catch (error) {
            console.error('Failed to load customer details', error);
            setCustomerOrders([]);
            setCustomerWorkshops([]);
        }
        setSelectedTab('profile'); // Reset tab
        setIsEditModalOpen(true);
    };

    const handleUpdateCustomer = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedCustomer) return;

        try {
            await customersAPI.update(selectedCustomer.id, {
                name: selectedCustomer.name,
                email: selectedCustomer.email,
                phone: selectedCustomer.phone,
                segment: selectedCustomer.segment,
                note: selectedCustomer.note,
                categoryId: selectedCustomer.categoryId,
            });
            await loadCustomers();
            setIsEditModalOpen(false);
            setSelectedCustomer(null);
            showToast('Müşteri bilgileri güncellendi', 'success');

        } catch (error) {
            showAlert('Müşteri güncellenemedi: ' + (error as Error).message, 'error');
        }
    };

    const handleDeleteCustomer = async (id: string) => {
        showConfirm('Bu müşteriyi silmek istediğinize emin misiniz?', async () => {
            try {
                await customersAPI.delete(id);
                await loadCustomers();
                showToast('Müşteri silindi', 'success');

            } catch (error) {
                showAlert('Müşteri silinemedi: ' + (error as Error).message, 'error');
            }
        });
    };

    const handleTogglePayment = async (workshopId: string, registrationId: number, currentPaidStatus: boolean) => {
        showConfirm(
            currentPaidStatus ? 'Ödeme durumunu "Ödenmedi" olarak değiştirmek istiyor musunuz?' : 'Ödeme durumunu "Ödendi" olarak değiştirmek istiyor musunuz?',
            async () => {
                try {
                    await workshopsAPI.updateRegistration(workshopId, registrationId, {
                        paid: !currentPaidStatus,
                        paymentMethod: !currentPaidStatus ? 'Nakit' : undefined // Default to Nakit or clear
                    });

                    // Update local state
                    setCustomerWorkshops(prev => prev.map(reg => {
                        if (reg.id === registrationId) {
                            return { ...reg, paid: !currentPaidStatus };
                        }
                        return reg;
                    }));

                    // Refresh customers list to update stats if needed
                    // await loadCustomers(); 
                    showToast('Ödeme durumu güncellendi', 'success');
                } catch (error) {
                    showAlert('Ödeme durumu güncellenemedi: ' + (error as Error).message, 'error');
                }
            }
        );
    };

    const handleToggleAttendance = async (workshopId: string, registrationId: number, currentAttendedStatus: boolean) => {
        try {
            await workshopsAPI.updateRegistration(workshopId, registrationId, {
                attended: !currentAttendedStatus
            });

            // Update local state
            setCustomerWorkshops(prev => prev.map(reg => {
                if (reg.id === registrationId) {
                    return { ...reg, attended: !currentAttendedStatus };
                }
                return reg;
            }));
            showToast('Katılım durumu güncellendi', 'success');

        } catch (error) {
            showAlert('Katılım durumu güncellenemedi: ' + (error as Error).message, 'error');
        }
    };

    const getSourceColor = (source: string) => {
        switch (source) {
            case 'Instagram': return 'bg-pink-100 text-pink-700';
            case 'Facebook': return 'bg-blue-100 text-blue-700';
            case 'Google': return 'bg-green-100 text-green-700';
            case 'Manual': return 'bg-gray-100 text-gray-700';
            case 'Website': return 'bg-purple-100 text-purple-700';
            default: return 'bg-indigo-100 text-indigo-700';
        }
    };

    const handleCreateCategory = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newCategoryName.trim()) return;
        try {
            await customerCategoriesAPI.create(newCategoryName.trim());
            const updatedCategories = await customerCategoriesAPI.getAll();
            setCategories(updatedCategories);
            setNewCategoryName('');
            setIsCategoryModalOpen(false);
            showToast('Kategori oluşturuldu', 'success');

        } catch (error) {
            showAlert('Kategori oluşturulamadı: ' + (error as Error).message, 'error');
        }
    };

    const getSegmentColor = (segment: string) => {
        switch (segment) {
            case 'vip': return 'bg-yellow-100 text-yellow-700';
            case 'regular': return 'bg-blue-100 text-blue-700';
            case 'new': return 'bg-green-100 text-green-700';
            default: return 'bg-gray-100 text-gray-700';
        }
    };

    // Stats calculation
    const totalCustomers = customers.length;
    const avgSpend = customers.length > 0
        ? Math.round(customers.reduce((sum, c) => sum + c.totalSpent, 0) / customers.length)
        : 0;
    const workshopAttendees = customers.filter(c => c.workshopsAttended > 0).length;

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800">MÜŞTERİ ZEKASI (CRM)</h2>
                    <p className="text-gray-500 text-sm">Otomatik kopya tespiti ve satın alma geçmişi ile müşteri veri tabanı</p>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => setIsCategoryModalOpen(true)}
                        className="px-4 py-2 bg-white border border-gray-300 cursor-pointer text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors shadow-sm"
                    >
                        Kategorileri Yönet
                    </button>
                    <button
                        onClick={() => setIsModalOpen(true)}
                        className="px-4 py-2 bg-brand-primary cursor-pointer text-white rounded-lg text-sm font-medium hover:bg-brand-primary/90 transition-colors shadow-sm"
                    >
                        + Yeni Müşteri
                    </button>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                    <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-1">Toplam Müşteri</div>
                    <div className="text-2xl font-bold text-gray-900">{totalCustomers}</div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                    <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-1">Ort. Harcama</div>
                    <div className="text-2xl font-bold text-gray-900">₺{avgSpend}</div>
                    <div className="text-xs text-gray-400 font-medium mt-1">Müşteri başına</div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                    <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-1">Atölye Kayıtları</div>
                    <div className="text-2xl font-bold text-gray-900">{workshopAttendees}</div>
                    <div className="text-xs text-blue-600 font-medium mt-1">Aktif katılımcı</div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                    <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-1">VIP Müşteriler</div>
                    <div className="text-2xl font-bold text-yellow-600">{customers.filter(c => c.segment === 'vip').length}</div>
                </div>
            </div>

            {/* Main Content */}
            <div className="bg-white rounded-xl border border-brand-secondary shadow-sm overflow-hidden">
                {/* Filters and Search */}
                <div className="p-4 border-b border-brand-secondary flex flex-col md:flex-row justify-between gap-4 items-center">
                    <div className="flex gap-2 overflow-x-auto w-full md:w-auto pb-2 md:pb-0">
                        {Array.from(new Set(['Tümü', 'Monthly Workshop', 'Special Event', ...categories.map(c => c.name)])).map(f => (
                            <button
                                key={f}
                                onClick={() => setFilter(f)}
                                className={`
                                    px-4 py-2 rounded-full text-sm font-medium transition-colors whitespace-nowrap
                                    ${filter === f
                                        ? 'bg-gray-900 text-white'
                                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                    }
                                `}
                            >
                                {f}
                            </button>
                        ))}
                    </div>
                    <div className="relative w-full md:w-64">
                        <input
                            type="text"
                            placeholder="Müşteri ara..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-primary/50 focus:border-brand-primary text-sm"
                        />
                        <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                    </div>
                </div>

                {/* Table */}
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-200">
                            <tr>
                                <th className="px-6 py-4 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('name')}>
                                    <div className="flex items-center gap-1">
                                        MÜŞTERİ
                                        {sortField === 'name' && (sortOrder === 'asc' ? <HiChevronUp /> : <HiChevronDown />)}
                                    </div>
                                </th>
                                <th className="px-6 py-4">İLETİŞİM</th>
                                <th className="px-6 py-4 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('category')}>
                                    <div className="flex items-center gap-1">
                                        KATEGORİ
                                        {sortField === 'category' && (sortOrder === 'asc' ? <HiChevronUp /> : <HiChevronDown />)}
                                    </div>
                                </th>
                                <th className="px-6 py-4 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('segment')}>
                                    <div className="flex items-center gap-1">
                                        SEGMENT
                                        {sortField === 'segment' && (sortOrder === 'asc' ? <HiChevronUp /> : <HiChevronDown />)}
                                    </div>
                                </th>
                                <th className="px-6 py-4 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('totalSpent')}>
                                    <div className="flex items-center gap-1">
                                        TOPLAM HARCAMA
                                        {sortField === 'totalSpent' && (sortOrder === 'asc' ? <HiChevronUp /> : <HiChevronDown />)}
                                    </div>
                                </th>
                                <th className="px-6 py-4 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('ordersCount')}>
                                    <div className="flex items-center gap-1">
                                        SİPARİŞLER
                                        {sortField === 'ordersCount' && (sortOrder === 'asc' ? <HiChevronUp /> : <HiChevronDown />)}
                                    </div>
                                </th>
                                <th className="px-6 py-4 text-right">İŞLEMLER</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {filteredCustomers.map(customer => (
                                <tr
                                    key={customer.id}
                                    className={`
                                        transition-colors group cursor-pointer
                                        ${customer.hasAbsenteeism ? 'bg-red-50 hover:bg-red-100' : (customer.hasDebt ? 'bg-yellow-50 hover:bg-yellow-100' : 'hover:bg-gray-50/50')}
                                    `}
                                    onClick={() => handleEditClick(customer)}
                                >
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-full bg-brand-cream flex items-center justify-center text-brand-primary font-bold text-sm">
                                                {customer.name.substring(0, 2).toUpperCase()}
                                            </div>
                                            <div>
                                                <div className="font-semibold text-gray-900">{customer.name}</div>
                                                <div className="text-gray-500 text-xs">{customer.email}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-gray-600">{customer.phone || '-'}</td>
                                    <td className="px-6 py-4">
                                        {customer.category ? (
                                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-700">
                                                {customer.category.name}
                                            </span>
                                        ) : (
                                            <span className="text-gray-400 italic font-medium">Kategorisiz</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${getSegmentColor(customer.segment)}`}>
                                            {customer.segment.toUpperCase()}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 font-medium text-gray-900">₺{customer.totalSpent}</td>
                                    <td className="px-6 py-4">
                                        <span className="flex items-center gap-1 text-blue-600 font-medium">
                                            <HiOutlineShoppingBag className="w-3.5 h-3.5" />
                                            {customer.ordersCount}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex items-center justify-end gap-2">
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleEditClick(customer); }}
                                                className="p-1 hover:bg-gray-100 rounded cursor-pointer text-gray-500 hover:text-blue-600"
                                            >
                                                <HiOutlinePencilSquare className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleDeleteCustomer(customer.id); }}
                                                className="p-1 hover:bg-red-50 rounded cursor-pointer text-gray-500 hover:text-red-600"
                                            >
                                                <HiOutlineTrash className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* New Customer Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                            <h3 className="font-bold text-lg text-gray-900">Yeni Müşteri Ekle</h3>
                            <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 transition-colors">
                                <HiOutlineXMark className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleAddCustomer} className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Ad Soyad</label>
                                <input
                                    required
                                    type="text"
                                    className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                    value={newCustomer.name}
                                    onChange={e => setNewCustomer({ ...newCustomer, name: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">E-posta</label>
                                <input
                                    required
                                    type="email"
                                    className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                    value={newCustomer.email}
                                    onChange={e => setNewCustomer({ ...newCustomer, email: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Telefon</label>
                                <input
                                    type="tel"
                                    className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                    value={newCustomer.phone}
                                    onChange={e => setNewCustomer({ ...newCustomer, phone: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Kaynak</label>
                                <select
                                    className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                    value={newCustomer.source}
                                    onChange={e => setNewCustomer({ ...newCustomer, source: e.target.value })}
                                >
                                    <option value="Manual">Manual</option>
                                    <option value="Instagram">Instagram</option>
                                    <option value="Facebook">Facebook</option>
                                    <option value="Google">Google</option>
                                    <option value="Website">Website</option>
                                </select>
                            </div>
                            <div className="pt-2 flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="flex-1 py-2.5 bg-gray-100 text-gray-700 font-semibold rounded-lg hover:bg-gray-200 transition-colors"
                                >
                                    İptal
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 py-2.5 bg-brand-primary text-white font-semibold rounded-lg hover:bg-brand-primary/90 transition-colors shadow-lg hover:shadow-brand-primary/20"
                                >
                                    Kaydet
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Category Management Modal */}
            {isCategoryModalOpen && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                            <h3 className="font-bold text-lg text-gray-900">Kategorileri Yönet</h3>
                            <button onClick={() => setIsCategoryModalOpen(false)} className="text-gray-400 hover:text-gray-600 transition-colors">
                                <HiOutlineXMark className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            <form onSubmit={handleCreateCategory} className="flex gap-2">
                                <input
                                    required
                                    type="text"
                                    placeholder="Yeni kategori adı..."
                                    className="flex-1 px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                    value={newCategoryName}
                                    onChange={e => setNewCategoryName(e.target.value)}
                                />
                                <button
                                    type="submit"
                                    className="px-4 py-2 bg-brand-primary text-white font-semibold rounded-lg hover:bg-brand-primary/90 transition-colors"
                                >
                                    Ekle
                                </button>
                            </form>
                            <div className="max-h-64 overflow-y-auto space-y-2">
                                {categories.length > 0 ? (
                                    categories.map(cat => (
                                        <div key={cat.id} className="flex justify-between items-center p-2 bg-gray-50 rounded-lg group">
                                            <span className="font-medium text-gray-700">{cat.name}</span>
                                            <button
                                                onClick={async () => {
                                                    showConfirm('Bu kategoriyi silmek istediğinize emin misiniz?', async () => {
                                                        try {
                                                            await customerCategoriesAPI.delete(cat.id);
                                                            setCategories(categories.filter(c => c.id !== cat.id));
                                                        } catch (e) {
                                                            showAlert('Silinemedi: ' + (e as Error).message, 'error');
                                                        }
                                                    });
                                                }}
                                                className="p-1 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                                            >
                                                <HiOutlineTrash className="w-4 h-4" />
                                            </button>
                                        </div>
                                    ))
                                ) : (
                                    <p className="text-center text-gray-500 text-sm italic py-4">Henüz kategori eklenmedi.</p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Edit Customer Modal */}
            {isEditModalOpen && selectedCustomer && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in duration-200 h-[80vh] flex flex-col">
                        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                            <div>
                                <h3 className="font-bold text-lg text-gray-900">{selectedCustomer.name}</h3>
                                <p className="text-sm text-gray-500">Müşteri ID: {selectedCustomer.id.slice(0, 8)}...</p>
                            </div>
                            <button onClick={() => setIsEditModalOpen(false)} className="text-gray-400 hover:text-gray-600 transition-colors">
                                <HiOutlineXMark className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-6">
                            <form id="edit-form" onSubmit={handleUpdateCustomer} className="space-y-6">
                                {/* Stats Banner */}
                                <div className="grid grid-cols-2 gap-4 mb-6">
                                    <div className="p-4 bg-brand-cream/30 rounded-xl border border-brand-primary/10">
                                        <div className="flex items-center gap-2 text-brand-primary font-bold mb-1">
                                            <HiOutlineShoppingBag className="w-5 h-5" />
                                            <span>Toplam Harcama</span>
                                        </div>
                                        <div className="text-2xl font-bold text-gray-900">₺{selectedCustomer.totalSpent}</div>
                                    </div>
                                    <div className="p-4 bg-blue-50 rounded-xl border border-blue-100">
                                        <div className="flex items-center gap-2 text-blue-600 font-bold mb-1">
                                            <HiOutlineSparkles className="w-5 h-5" />
                                            <span>Toplam Sipariş</span>
                                        </div>
                                        <div className="text-2xl font-bold text-gray-900">{selectedCustomer.ordersCount}</div>
                                    </div>
                                </div>

                                {/* Tabs Navigation */}
                                <div className="flex border-b border-gray-200 mb-6">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedTab('profile')}
                                        className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${selectedTab === 'profile'
                                            ? 'border-brand-primary text-brand-primary'
                                            : 'border-transparent text-gray-500 hover:text-gray-700'
                                            }`}
                                    >
                                        Profil & Notlar
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedTab('orders')}
                                        className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${selectedTab === 'orders'
                                            ? 'border-brand-primary text-brand-primary'
                                            : 'border-transparent text-gray-500 hover:text-gray-700'
                                            }`}
                                    >
                                        Sipariş Geçmişi
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedTab('workshops')}
                                        className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${selectedTab === 'workshops'
                                            ? 'border-brand-primary text-brand-primary'
                                            : 'border-transparent text-gray-500 hover:text-gray-700'
                                            }`}
                                    >
                                        Atölye Geçmişi
                                    </button>
                                </div>

                                {/* Tab Content: PROFILE */}
                                {selectedTab === 'profile' && (
                                    <div className="space-y-4 animate-in fade-in slide-in-from-left-4 duration-300">
                                        <h4 className="font-bold text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-2">
                                            <HiOutlineUser className="w-4 h-4" />
                                            Kişisel Bilgiler
                                        </h4>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Ad Soyad</label>
                                                <input
                                                    type="text"
                                                    className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                                    value={selectedCustomer.name}
                                                    onChange={e => setSelectedCustomer({ ...selectedCustomer, name: e.target.value })}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Segment</label>
                                                <select
                                                    className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                                    value={selectedCustomer.segment}
                                                    onChange={e => setSelectedCustomer({ ...selectedCustomer, segment: e.target.value })}
                                                >
                                                    <option value="new">Yeni</option>
                                                    <option value="regular">Düzenli</option>
                                                    <option value="vip">VIP</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Kategori</label>
                                                <select
                                                    className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                                    value={selectedCustomer.categoryId || ''}
                                                    onChange={e => setSelectedCustomer({ ...selectedCustomer, categoryId: e.target.value ? parseInt(e.target.value) : undefined })}
                                                >
                                                    <option value="">Kategori Seçin</option>
                                                    {categories.map(cat => (
                                                        <option key={cat.id} value={cat.id}>{cat.name}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Edinim Kaynağı</label>
                                                <div className="flex items-center gap-2 px-3 py-2 bg-gray-50 rounded-lg border border-gray-200">
                                                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${getSourceColor(selectedCustomer.source)}`}>
                                                        {selectedCustomer.source}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">E-posta</label>
                                            <input
                                                type="email"
                                                className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                                value={selectedCustomer.email}
                                                onChange={e => setSelectedCustomer({ ...selectedCustomer, email: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Telefon</label>
                                            <input
                                                type="tel"
                                                className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                                value={selectedCustomer.phone || ''}
                                                onChange={e => setSelectedCustomer({ ...selectedCustomer, phone: e.target.value })}
                                            />
                                        </div>

                                        <div className="pt-4">
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Müşteri Notu</label>
                                            <textarea
                                                rows={4}
                                                className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-primary/50 text-sm"
                                                placeholder="Müşteri hakkında özel notlar..."
                                                value={selectedCustomer.note || ''}
                                                onChange={e => setSelectedCustomer({ ...selectedCustomer, note: e.target.value })}
                                            />
                                            <p className="text-xs text-gray-500 mt-1">Bu notlar sadece yöneticiler tarafından görülebilir.</p>
                                        </div>
                                    </div>
                                )}

                                {/* Tab Content: ORDERS */}
                                {selectedTab === 'orders' && (
                                    <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300">
                                        <div className="bg-gray-50 rounded-xl border border-gray-200 overflow-hidden">
                                            <table className="w-full text-sm text-left">
                                                <thead className="bg-gray-100 text-gray-500 font-semibold border-b border-gray-200">
                                                    <tr>
                                                        <th className="px-4 py-3">Tarih</th>
                                                        <th className="px-4 py-3">Sipariş ID</th>
                                                        <th className="px-4 py-3">Durum</th>
                                                        <th className="px-4 py-3 text-right">Tutar</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-200">
                                                    {customerOrders.length > 0 ? (
                                                        customerOrders.map(order => (
                                                            <React.Fragment key={order.id}>
                                                                <tr
                                                                    onClick={() => toggleOrder(order.id)}
                                                                    className="hover:bg-white transition-colors cursor-pointer group"
                                                                >
                                                                    <td className="px-4 py-3 text-gray-600">
                                                                        {new Date(order.createdAt).toLocaleDateString('tr-TR')}
                                                                    </td>
                                                                    <td className="px-4 py-3 font-mono text-xs text-blue-600 group-hover:underline">
                                                                        #{order.id}
                                                                    </td>
                                                                    <td className="px-4 py-3">
                                                                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${order.status === 'tamamlandı' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                                                                            }`}>
                                                                            {order.status}
                                                                        </span>
                                                                    </td>
                                                                    <td className="px-4 py-3 text-right font-medium">₺{order.total}</td>
                                                                </tr>
                                                                {expandedOrderId === order.id && (
                                                                    <tr className="bg-gray-50 border-b border-gray-100 animate-in fade-in duration-200">
                                                                        <td colSpan={4} className="p-4 pl-12">
                                                                            <div className="bg-white rounded-lg border border-gray-200 p-3 shadow-sm">
                                                                                <h5 className="font-bold text-xs text-gray-500 uppercase tracking-wider mb-2">Sipariş İçeriği</h5>
                                                                                <ul className="space-y-2 text-sm">
                                                                                    {Array.isArray(order.items) && order.items.map((item: any, idx: number) => (
                                                                                        <li key={idx} className="flex justify-between items-center text-gray-700">
                                                                                            <div className="flex items-center gap-2">
                                                                                                <span className="font-semibold bg-brand-cream text-brand-primary px-2 py-0.5 rounded text-xs">
                                                                                                    {item.quantity}x
                                                                                                </span>
                                                                                                <span>{item.name}</span>
                                                                                            </div>
                                                                                            <span className="text-gray-500">₺{item.price * item.quantity}</span>
                                                                                        </li>
                                                                                    ))}
                                                                                </ul>
                                                                            </div>
                                                                        </td>
                                                                    </tr>
                                                                )}
                                                            </React.Fragment>
                                                        ))
                                                    ) : (
                                                        <tr>
                                                            <td colSpan={4} className="px-4 py-8 text-center text-gray-500 italic">
                                                                Henüz sipariş kaydı bulunmuyor.
                                                            </td>
                                                        </tr>
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}

                                {/* Tab Content: WORKSHOPS */}
                                {selectedTab === 'workshops' && (
                                    <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300">
                                        <div className="bg-gray-50 rounded-xl border border-gray-200 overflow-hidden">
                                            <table className="w-full text-sm text-left">
                                                <thead className="bg-gray-100 text-gray-500 font-semibold border-b border-gray-200">
                                                    <tr>
                                                        <th className="px-4 py-3">Tarih</th>
                                                        <th className="px-4 py-3">Atölye</th>
                                                        <th className="px-4 py-3">Ücret</th>
                                                        <th className="px-4 py-3">Katılım Durumu</th>
                                                        <th className="px-4 py-3 text-right">Misafir</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-200">
                                                    {customerWorkshops.length > 0 ? (
                                                        customerWorkshops.map(reg => (
                                                            <tr key={reg.id} className="hover:bg-white transition-colors">
                                                                <td className="px-4 py-3 text-gray-600">
                                                                    {reg.workshop?.date ? new Date(reg.workshop.date).toLocaleDateString('tr-TR') : '-'}
                                                                </td>
                                                                <td className="px-4 py-3 font-medium text-gray-900">
                                                                    {reg.workshop?.title || 'Bilinmeyen Atölye'}
                                                                </td>
                                                                <td className="px-4 py-3 text-gray-900">
                                                                    {reg.workshop?.price ? `₺${reg.workshop.price}` : '-'}
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleTogglePayment(reg.workshopId, reg.id, reg.paid)}
                                                                        className={`ml-2 text-xs font-bold px-2 py-0.5 rounded cursor-pointer transition-colors ${reg.paid
                                                                            ? 'bg-green-100 text-green-700 hover:bg-green-200'
                                                                            : 'bg-red-100 text-red-700 hover:bg-red-200'
                                                                            }`}
                                                                    >
                                                                        {reg.paid ? 'Ödendi' : 'Ödenmedi'}
                                                                    </button>
                                                                </td>
                                                                <td className="px-4 py-3">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleToggleAttendance(reg.workshopId, reg.id, reg.attended)}
                                                                        className={`px-2 py-0.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${reg.attended
                                                                            ? 'bg-green-100 text-green-700 hover:bg-green-200'
                                                                            : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                                                                            }`}
                                                                    >
                                                                        {reg.attended ? 'Katıldı' : 'Katılmadı/Gelecek'}
                                                                    </button>
                                                                </td>
                                                                <td className="px-4 py-3 text-right font-medium">
                                                                    {reg.guestCount > 1 ? `+${reg.guestCount - 1} kişi` : 'Tek'}
                                                                </td>
                                                            </tr>
                                                        ))
                                                    ) : (
                                                        <tr>
                                                            <td colSpan={5} className="px-4 py-8 text-center text-gray-500 italic">
                                                                Henüz atölye kaydı bulunmuyor.
                                                            </td>
                                                        </tr>
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}
                            </form>
                        </div>

                        <div className="p-4 border-t border-gray-100 bg-gray-50 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setIsEditModalOpen(false)}
                                className="px-6 py-2.5 bg-white border border-gray-300 text-gray-700 font-semibold rounded-lg hover:bg-gray-50 transition-colors"
                            >
                                Vazgeç
                            </button>
                            <button
                                type="submit"
                                form="edit-form"
                                className="px-6 py-2.5 bg-brand-primary text-white font-semibold rounded-lg hover:bg-brand-primary/90 transition-colors shadow-lg shadow-brand-primary/20"
                            >
                                Değişiklikleri Kaydet
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
