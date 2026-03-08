import React, { useState, useEffect } from 'react';
import { HiOutlineMagnifyingGlass, HiOutlineXMark, HiOutlineSparkles, HiOutlinePencilSquare, HiOutlineTrash, HiOutlineUser, HiOutlineShoppingBag, HiOutlineCalendar, HiChevronUp, HiChevronDown, HiOutlinePlus } from "react-icons/hi2";
import { customersAPI, workshopsAPI, customerCategoriesAPI, workshopDefinitionsAPI, type Customer, type Order, type CustomerCategory } from '../../services/api';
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
    const [customerTokens, setCustomerTokens] = useState<any[]>([]);
    const [definitions, setDefinitions] = useState<any[]>([]);
    const [customerWorkshops, setCustomerWorkshops] = useState<any[]>([]);

    const [selectedTab, setSelectedTab] = useState<'profile' | 'orders' | 'workshops'>('profile');
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
    const [newCategoryName, setNewCategoryName] = useState('');
    const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);
    const [sortField, setSortField] = useState<keyof Customer | 'category'>('name');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
    const [archiveFilter, setArchiveFilter] = useState<'active' | 'archived' | 'all'>('active');
    const [assignmentSearchQuery, setAssignmentSearchQuery] = useState('');
    const [selectedWorkshopForAssignment, setSelectedWorkshopForAssignment] = useState<string>('');
    const [showAvailableWorkshops, setShowAvailableWorkshops] = useState(true);
    const [showPastWorkshops, setShowPastWorkshops] = useState(true);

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

    const [availableWorkshops, setAvailableWorkshops] = useState<any[]>([]);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            const [customersData, categoriesData, definitionsData, workshopsData] = await Promise.all([
                customersAPI.getAll(),
                customerCategoriesAPI.getAll(),
                workshopDefinitionsAPI.getAll(),
                workshopsAPI.getAll()
            ]);
            setCustomers(customersData);
            setCategories(categoriesData);
            setDefinitions(definitionsData);

            // Generate list of upcoming active workshops for registration
            const now = new Date();
            const upcoming = workshopsData.filter((w: any) => new Date(w.date) >= now && w.status === 'active');
            setAvailableWorkshops(upcoming);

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
            return data;
        } catch (error) {
            console.error('Failed to load customers:', error);
            return null;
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
        .filter(c => {
            if (archiveFilter === 'all') return true;
            const hasTokens = (c as any).hasActiveTokens;
            const totalTokens = (c as any).totalTokens || 0;
            if (archiveFilter === 'active') {
                // Show customers who have active tokens OR have never had tokens (non-workshop customers)
                return hasTokens || totalTokens === 0;
            }
            // archived: show only customers who had tokens but all are consumed
            return !hasTokens && totalTokens > 0;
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
            const [orders, workshops, tokens] = await Promise.all([
                customersAPI.getOrders(customer.id),
                customersAPI.getWorkshops(customer.id),
                customersAPI.getTokens(customer.id)
            ]);
            setCustomerOrders(orders);
            setCustomerWorkshops(workshops);
            setCustomerTokens(tokens);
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

    // CRM Handlers
    const handleFreezeTokens = async (definitionId: string) => {
        if (!selectedCustomer) return;
        showConfirm('Bu paketi dondurmak istediğinize emin misiniz? Gelecek katılımlar iptal edilecektir.', async () => {
            try {
                await customersAPI.freezeTokens(selectedCustomer.id, definitionId);
                const updatedTokens = await customersAPI.getTokens(selectedCustomer.id);
                setCustomerTokens(updatedTokens);
                await loadCustomers(); // Refresh the main table list for active token counts
                showToast('Paket donduruldu', 'success');
            } catch (e) {
                showAlert('Dondurma başarısız: ' + (e as Error).message, 'error');
            }
        });
    };

    const handleDeleteToken = async () => {
        if (!selectedCustomer) return;
        showConfirm('1 atölye hakkını silmek istediğinize emin misiniz? Bu işlem geri alınamaz.', async () => {
            try {
                // Find any active token across all groups to delete manually
                let activeToken = null;
                for (const group of customerTokens) {
                    const found = group.tokens?.find((t: any) => t.status === 'active');
                    if (found) {
                        activeToken = found;
                        break;
                    }
                }

                if (!activeToken) {
                    return showAlert('Silinmek için uygun aktif hak bulunamadı.', 'error');
                }

                await customersAPI.deleteToken(selectedCustomer.id, activeToken.id);

                const updatedTokens = await customersAPI.getTokens(selectedCustomer.id);
                setCustomerTokens(updatedTokens);

                // Refresh customer list in background to sync main table
                const latestCustomers = await loadCustomers();

                // Sync selectedCustomer profile so Atölye Hakkı updates instantly
                if (latestCustomers) {
                    const updatedProfile = latestCustomers.find((c: Customer) => c.id === selectedCustomer.id);
                    if (updatedProfile) setSelectedCustomer(updatedProfile);
                }

                showToast('1 atölye hakkı kalıcı olarak silindi', 'success');
            } catch (e) {
                showAlert('Hak silme başarısız: ' + (e as Error).message, 'error');
            }
        });
    };

    const handleUnfreezeTokens = async (definitionId: string) => {
        if (!selectedCustomer) return;
        showConfirm('Bu paketi aktif etmek istediğinize emin misiniz? Gelecek katılımlar otomatik planlanacaktır.', async () => {
            try {
                await customersAPI.unfreezeTokens(selectedCustomer.id, definitionId);
                const updatedTokens = await customersAPI.getTokens(selectedCustomer.id);
                setCustomerTokens(updatedTokens);
                await loadCustomers(); // Refresh the main table list for active token counts
                showToast('Paket aktif edildi', 'success');
            } catch (e) {
                showAlert('Aktifleştirme başarısız: ' + (e as Error).message, 'error');
            }
        });
    };

    const handleAddOneToken = async (e: any) => {
        if (e && e.preventDefault) e.preventDefault();
        if (!selectedCustomer) return;

        showConfirm('Bu müşteriye 1 yeni atölye hakkı tanımlamak istediğinize emin misiniz?', async () => {
            try {
                await customersAPI.purchasePackage(selectedCustomer.id, 'generic', 0, 1);

                const updatedTokens = await customersAPI.getTokens(selectedCustomer.id);
                setCustomerTokens(updatedTokens);

                // Refresh customer list in background to sync main table
                const latestCustomers = await loadCustomers();

                // Sync selectedCustomer profile so Atölye Hakkı updates instantly
                if (latestCustomers) {
                    const updatedProfile = latestCustomers.find((c: Customer) => c.id === selectedCustomer.id);
                    if (updatedProfile) setSelectedCustomer(updatedProfile);
                }

                showToast('1 Atölye hakkı eklendi', 'success');
            } catch (e) {
                showAlert('Ekleme başarısız: ' + (e as Error).message, 'error');
            }
        });
    };

    const handleRegisterWithHak = async (workshop: any) => {
        if (!selectedCustomer) return;

        showConfirm(`${workshop.title} atölyesine hak bakiyenizle kayıt olmak istediğinize emin misiniz?`, async () => {
            try {
                // Determine Hak requirement
                const isMonthly = (workshop.title || '').toLowerCase().includes('aylık') || (workshop.type || '').toLowerCase().includes('aylık');
                const requiredHak = isMonthly ? 4 : 1;

                // Find enough active tokens across all groups
                let activeTokensToDeduct: any[] = [];
                for (const group of customerTokens) {
                    const activeInGroup = (group.tokens || []).filter((t: any) => t.status === 'active');
                    activeTokensToDeduct.push(...activeInGroup);
                }

                // We only need up to requiredHak amount
                activeTokensToDeduct = activeTokensToDeduct.slice(0, requiredHak);

                const shortage = requiredHak - activeTokensToDeduct.length;

                // Deduct Tokens 
                for (const token of activeTokensToDeduct) {
                    await customersAPI.deleteToken(selectedCustomer.id, token.id);
                }

                // If short on tokens, generate debt tokens
                if (shortage > 0) {
                    await customersAPI.addDebtTokens(selectedCustomer.id, shortage, workshop.definitionId);
                }

                // Register user to Workshop
                await workshopsAPI.register(workshop.id, {
                    customerId: selectedCustomer.id,
                    userName: selectedCustomer.name,
                    phone: selectedCustomer.phone,
                    email: selectedCustomer.email,
                    guestCount: 1,
                    guestNames: [],
                    overrideTokenCheck: true
                });

                // Soft refresh states
                const [updatedTokens, latestWorkshops] = await Promise.all([
                    customersAPI.getTokens(selectedCustomer.id),
                    customersAPI.getWorkshops(selectedCustomer.id)
                ]);

                setCustomerTokens(updatedTokens);
                setCustomerWorkshops(latestWorkshops);

                const latestCustomers = await loadCustomers();
                if (latestCustomers) {
                    const updatedProfile = latestCustomers.find((c: Customer) => c.id === selectedCustomer.id);
                    if (updatedProfile) setSelectedCustomer(updatedProfile);
                }

                showToast(`Kayıt tamamlandı, ${requiredHak} hak düşüldü.`, 'success');
            } catch (e) {
                showAlert('Kayıt başarısız: ' + (e as Error).message, 'error');
            }
        });
    };

    const handleConfirmDirectAssignment = async () => {
        if (!selectedCustomer || !selectedWorkshopForAssignment) return;

        const workshop = availableWorkshops.find(w => w.id === selectedWorkshopForAssignment);
        if (!workshop) return;

        showConfirm(`${workshop.title} atölyesine doğrudan atama yapmak istediğinize emin misiniz?`, async () => {
            try {
                // Determine Hak requirement
                const isMonthly = (workshop.title || '').toLowerCase().includes('aylık') || (workshop.type || '').toLowerCase().includes('aylık');
                const requiredHak = isMonthly ? 4 : 1;

                // Find enough active tokens across all groups
                let activeTokensToDeduct: any[] = [];
                for (const group of customerTokens) {
                    const activeInGroup = (group.tokens || []).filter((t: any) => t.status === 'active');
                    activeTokensToDeduct.push(...activeInGroup);
                }

                // Dedcut up to requiredHak
                activeTokensToDeduct = activeTokensToDeduct.slice(0, requiredHak);
                const shortage = requiredHak - activeTokensToDeduct.length;

                for (const token of activeTokensToDeduct) {
                    await customersAPI.deleteToken(selectedCustomer.id, token.id);
                }

                if (shortage > 0) {
                    await customersAPI.addDebtTokens(selectedCustomer.id, shortage, workshop.definitionId);
                }

                await workshopsAPI.register(workshop.id, {
                    customerId: selectedCustomer.id,
                    userName: selectedCustomer.name,
                    phone: selectedCustomer.phone,
                    email: selectedCustomer.email,
                    guestCount: 1,
                    guestNames: [],
                    overrideTokenCheck: true
                });

                // Refresh
                const [updatedTokens, latestWorkshops] = await Promise.all([
                    customersAPI.getTokens(selectedCustomer.id),
                    customersAPI.getWorkshops(selectedCustomer.id)
                ]);

                setCustomerTokens(updatedTokens);
                setCustomerWorkshops(latestWorkshops);

                const latestCustomers = await loadCustomers();
                if (latestCustomers) {
                    const updatedProfile = latestCustomers.find((c: Customer) => c.id === selectedCustomer.id);
                    if (updatedProfile) setSelectedCustomer(updatedProfile);
                }

                setSelectedWorkshopForAssignment('');
                setAssignmentSearchQuery('');
                showToast('Atama tamamlandı.', 'success');
            } catch (e) {
                showAlert('Atama başarısız: ' + (e as Error).message, 'error');
            }
        });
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
                    <h2 className="text-2xl font-bold text-gray-800">MÜŞTERİ YÖNETİM MERKEZİ</h2>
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
                {/* Active/Archived Toggle */}
                <div className="p-4 pb-0 flex gap-2">
                    {(['active', 'archived', 'all'] as const).map(f => (
                        <button
                            key={f}
                            onClick={() => setArchiveFilter(f)}
                            className={`
                                px-4 py-1.5 rounded-full text-xs font-semibold transition-colors
                                ${archiveFilter === f
                                    ? f === 'archived' ? 'bg-orange-500 text-white' : 'bg-emerald-600 text-white'
                                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                                }
                            `}
                        >
                            {f === 'active' ? '🟢 Aktif' : f === 'archived' ? '📦 Arşiv' : 'Tümü'}
                        </button>
                    ))}
                    {archiveFilter === 'archived' && (
                        <span className="text-xs text-orange-600 self-center ml-2 italic">
                            Paketleri tamamlanmış müşteriler
                        </span>
                    )}
                </div>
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
                                <th className="px-6 py-4 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('remainingTokens')}>
                                    <div className="flex items-center gap-1">
                                        KALAN HAK
                                        {sortField === 'remainingTokens' && (sortOrder === 'asc' ? <HiChevronUp /> : <HiChevronDown />)}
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
                                        <div className="flex flex-col gap-1">
                                            <span className={`flex items-center gap-1 font-bold ${customer.remainingTokens && customer.remainingTokens > 0 ? 'text-emerald-600' : 'text-gray-400'}`}>
                                                <HiOutlineSparkles className="w-3.5 h-3.5" />
                                                {customer.remainingTokens || 0} Hak
                                            </span>
                                            {customer.hasAbsenteeism && (
                                                <span className="text-[10px] bg-red-600 text-white px-1.5 py-0.5 rounded font-bold uppercase w-fit animate-pulse">
                                                    Devamsızlık
                                                </span>
                                            )}
                                        </div>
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
                                            <span>Atölye Hakkı</span>
                                        </div>
                                        <div className="text-2xl font-bold text-gray-900">{selectedCustomer.remainingTokens || 0}</div>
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
                                    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">                                        {/* GENERIC HAK BUTTONS */}
                                        <div className="flex justify-end items-center mb-4 gap-2">
                                            <button
                                                type="button"
                                                onClick={handleAddOneToken}
                                                className="px-3 py-1.5 bg-brand-primary text-white text-xs font-bold rounded-lg hover:bg-brand-primary/90 transition-colors"
                                            >
                                                + Hak Ekle
                                            </button>
                                            <button
                                                type="button"
                                                onClick={handleDeleteToken}
                                                className="px-3 py-1.5 bg-red-100 text-red-700 text-xs font-bold rounded-lg hover:bg-red-200 transition-colors"
                                            >
                                                - Hak Eksilt
                                            </button>
                                        </div>

                                        {/* DIRECT ASSIGNMENT SECTION */}
                                        <div className="bg-brand-cream/10 rounded-xl border border-brand-primary/20 p-5 mb-6">
                                            <div className="flex items-center justify-between mb-4">
                                                <h5 className="font-bold text-gray-800 text-sm">Münferit Atölye Atama</h5>
                                                <div className="text-[10px] font-black text-brand-primary uppercase tracking-widest bg-brand-primary/5 px-2 py-0.5 rounded">Bakiye ile Kayıt</div>
                                            </div>
                                            <div className="space-y-3">
                                                <div className="relative">
                                                    <input
                                                        type="text"
                                                        placeholder="Atölye Ara..."
                                                        className="w-full pl-10 pr-4 py-2.5 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary focus:bg-white bg-gray-50/50 outline-none transition-all font-medium"
                                                        value={assignmentSearchQuery}
                                                        onChange={(e) => setAssignmentSearchQuery(e.target.value)}
                                                    />
                                                    <HiOutlineMagnifyingGlass className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                                                </div>
                                                <div className="flex flex-col md:flex-row gap-2">
                                                    <select
                                                        className="flex-1 px-4 py-2.5 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary focus:bg-white bg-white outline-none transition-all font-bold text-gray-700"
                                                        value={selectedWorkshopForAssignment}
                                                        onChange={(e) => setSelectedWorkshopForAssignment(e.target.value)}
                                                    >
                                                        <option value="">Atölye Seçin...</option>
                                                        {availableWorkshops
                                                            .filter(w => w.title.toLowerCase().includes(assignmentSearchQuery.toLowerCase()))
                                                            .map(w => (
                                                                <option key={w.id} value={w.id}>
                                                                    {w.title} ({new Date(w.date).toLocaleDateString('tr-TR')})
                                                                </option>
                                                            ))
                                                        }
                                                    </select>
                                                    <button
                                                        type="button"
                                                        disabled={!selectedWorkshopForAssignment}
                                                        onClick={handleConfirmDirectAssignment}
                                                        className={`px-8 py-2.5 rounded-xl text-sm font-black transition-all shadow-sm ${selectedWorkshopForAssignment
                                                            ? 'bg-brand-primary text-white hover:bg-brand-primary/90 hover:shadow-brand-primary/20 active:scale-95'
                                                            : 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-100'
                                                            }`}
                                                    >
                                                        Hemen Ata
                                                    </button>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="mt-8 mb-6">
                                            <div className="flex justify-between items-center mb-4 border-b border-gray-100 pb-4">
                                                <div className="flex items-center gap-4">
                                                    <h5 className="font-bold text-gray-800 flex items-center gap-2">
                                                        <HiOutlineSparkles className="text-brand-primary" />
                                                        Mevcut Paketler & Haklar
                                                    </h5>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-in fade-in duration-300">
                                                {customerTokens && customerTokens.length > 0 ? (
                                                    customerTokens.map((group, idx) => (
                                                        <div key={idx} className="bg-white border text-sm border-gray-200 rounded-xl p-4 shadow-sm relative">
                                                            <div className="flex justify-between items-start mb-2">
                                                                <div>
                                                                    <div className="font-bold text-gray-900">{group.definitionName}</div>
                                                                    <div className="text-xs text-gray-500 mt-0.5">Toplam: {group.totalTokens} Hak</div>
                                                                </div>
                                                                {group.status === 'frozen' ? (
                                                                    <span className="bg-blue-100 text-blue-700 text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">
                                                                        DONDURULDU
                                                                    </span>
                                                                ) : group.remainingTokens === 0 ? (
                                                                    <span className="bg-gray-100 text-gray-500 text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">
                                                                        BİTTİ
                                                                    </span>
                                                                ) : (
                                                                    <span className="bg-green-100 text-green-700 text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">
                                                                        AKTİF
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="flex items-center justify-between text-xs mt-3 bg-gray-50 rounded-lg p-2 border border-gray-100">
                                                                <div className="font-medium">
                                                                    Kalan: <span className="text-brand-primary text-sm font-bold ml-1">{group.remainingTokens}</span>
                                                                </div>
                                                                <div className="text-gray-500">
                                                                    Kullanılan: {group.usedTokens}
                                                                </div>
                                                            </div>

                                                            {group.remainingTokens > 0 && (
                                                                <div className="mt-4 flex justify-end">
                                                                    {group.status === 'frozen' ? (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleUnfreezeTokens(group.definitionId)}
                                                                            className="w-full text-center px-3 py-1.5 bg-brand-primary text-white hover:bg-brand-primary/90 text-xs font-bold rounded shadow-sm transition-colors"
                                                                        >
                                                                            ▶ Paketi Aktifleştir
                                                                        </button>
                                                                    ) : (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleFreezeTokens(group.definitionId)}
                                                                            className="w-full text-center px-3 py-1.5 bg-white border border-blue-200 text-blue-600 hover:bg-blue-50 text-xs font-bold rounded shadow-sm transition-colors"
                                                                        >
                                                                            ⏸ Paketi Dondur
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    ))
                                                ) : (
                                                    <div className="col-span-full py-6 text-center text-gray-500 bg-gray-50 rounded-xl border border-gray-200 border-dashed text-sm">
                                                        <HiOutlineShoppingBag className="w-8 h-8 mx-auto text-gray-300 mb-2" />
                                                        Müşterinin üzerinde tanımlı bir atölye paketi bulunamadı.
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        <div className="mt-8 mb-6">
                                            <div className="flex justify-between items-center mb-4 border-b border-gray-100 pb-4">
                                                <div className="flex items-center gap-4">
                                                    <h5 className="font-bold text-gray-800 flex items-center gap-2">
                                                        <HiOutlineCalendar className="text-blue-500" />
                                                        Geçmiş Katılımlar
                                                    </h5>
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowPastWorkshops(!showPastWorkshops)}
                                                        className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-brand-primary transition-all"
                                                        title={showPastWorkshops ? "Gizle" : "Göster"}
                                                    >
                                                        {showPastWorkshops ? <HiChevronUp className="w-5 h-5" /> : <HiChevronDown className="w-5 h-5" />}
                                                    </button>
                                                </div>
                                            </div>

                                            {showPastWorkshops && (
                                                <div className="bg-gray-50 rounded-xl border border-gray-200 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-300">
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
                                            )}
                                        </div>

                                        {/* AVAILABLE WORKSHOPS SECTION */}
                                        <div className="bg-white rounded-xl border border-brand-secondary/30 shadow-sm p-4">
                                            <div className="flex justify-between items-center mb-4 border-b border-gray-100 pb-4">
                                                <div className="flex items-center gap-4">
                                                    <h5 className="font-bold text-gray-800 flex items-center gap-2">
                                                        <HiOutlineSparkles className="text-brand-primary" />
                                                        Kayıt Olunabilir Atölyeler
                                                    </h5>
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowAvailableWorkshops(!showAvailableWorkshops)}
                                                        className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-brand-primary transition-all"
                                                        title={showAvailableWorkshops ? "Gizle" : "Göster"}
                                                    >
                                                        {showAvailableWorkshops ? <HiChevronUp className="w-5 h-5" /> : <HiChevronDown className="w-5 h-5" />}
                                                    </button>
                                                </div>
                                                <div className="text-xs text-brand-primary font-medium bg-brand-primary/10 px-2 py-1 rounded">
                                                    Hak bakiyenizle kayıt olabilirsiniz
                                                </div>
                                            </div>

                                            {showAvailableWorkshops && (
                                                <div className="bg-gray-50 rounded-xl border border-gray-200 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-300">
                                                    <table className="w-full text-sm text-left">
                                                        <thead className="bg-gray-100 text-gray-500 font-semibold border-b border-gray-200">
                                                            <tr>
                                                                <th className="px-4 py-3">Tarih</th>
                                                                <th className="px-4 py-3">Atölye</th>
                                                                <th className="px-4 py-3">Gereken Hak</th>
                                                                <th className="px-4 py-3 text-right">İşlem</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-gray-200">
                                                            {availableWorkshops.length > 0 ? (
                                                                availableWorkshops.map(w => {
                                                                    const isMonthly = (w.title || '').toLowerCase().includes('aylık') || (w.type || '').toLowerCase().includes('aylık');
                                                                    const requiredHak = isMonthly ? 4 : 1;
                                                                    const canRegister = (selectedCustomer.remainingTokens || 0) >= requiredHak;

                                                                    return (
                                                                        <tr key={`avail-${w.id}`} className="hover:bg-white transition-colors">
                                                                            <td className="px-4 py-3 text-gray-600 font-medium">
                                                                                {new Date(w.date).toLocaleDateString('tr-TR')} <br />
                                                                                <span className="text-xs font-normal text-gray-400">{w.time}</span>
                                                                            </td>
                                                                            <td className="px-4 py-3">
                                                                                <div className="font-bold text-gray-900">{w.title}</div>
                                                                                <div className="text-xs text-gray-500">{w.type}</div>
                                                                            </td>
                                                                            <td className="px-4 py-3">
                                                                                <span className={`px-2 py-1 rounded text-xs font-bold ${isMonthly ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                                                                                    {requiredHak} Hak
                                                                                </span>
                                                                            </td>
                                                                            <td className="px-4 py-3 text-right">
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => handleRegisterWithHak(w)}
                                                                                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors flex items-center gap-1 ml-auto ${canRegister ? 'bg-brand-primary text-white hover:bg-brand-primary/90' : 'bg-orange-500 text-white hover:bg-orange-600'}`}
                                                                                >
                                                                                    <HiOutlinePlus className="w-4 h-4" />
                                                                                    {canRegister ? 'Kayıt Ol' : 'Eksi Hakla Kayıt'}
                                                                                </button>
                                                                            </td>
                                                                        </tr>
                                                                    );
                                                                })
                                                            ) : (
                                                                <tr>
                                                                    <td colSpan={4} className="px-4 py-8 text-center text-gray-500 italic">
                                                                        Şu an için yaklaşan aktif atölye bulunmuyor.
                                                                    </td>
                                                                </tr>
                                                            )}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            )}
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
                </div >
            )
            }
        </div >
    );
}
