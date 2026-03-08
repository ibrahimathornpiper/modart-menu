import React, { useState, useEffect, useMemo } from 'react';
import {
    HiOutlineMagnifyingGlass,
    HiOutlinePlus,
    HiOutlineArrowUpTray,
    HiOutlinePencilSquare,
    HiOutlineTrash,
    HiOutlineChevronLeft,
    HiOutlineChevronRight,
    HiOutlineXMark,
    HiOutlinePhoto,
    HiOutlineInformationCircle,
    HiOutlineUser,
    HiOutlineExclamationTriangle,
    HiOutlineCalendarDays,
    HiOutlineListBullet,
    HiOutlineFunnel,
    HiOutlineCheck,
    HiOutlineXCircle,
    HiOutlinePhone,
    HiOutlineEnvelope,
    HiOutlineStar,
    HiOutlineReceiptRefund,
    HiOutlineUserGroup,
    HiOutlinePresentationChartLine,
    HiOutlineBanknotes,
    HiOutlineClock,
    HiOutlineUserPlus,
    HiOutlinePause,
    HiOutlineChevronDown,
    HiOutlineChevronUp,
    HiOutlineCube
} from "react-icons/hi2";
import {
    workshopsAPI,
    customersAPI,
    stocksAPI,
    workshopDefinitionsAPI,
    productsAPI,
    categoriesAPI,
    type Workshop,
    type Customer,
    type Stock,
    type Category
} from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';

const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const WEEKDAY_MAP: Record<string, number> = {
    'Pzt': 1, 'Sal': 2, 'Çar': 3, 'Per': 4, 'Cum': 5, 'Cmt': 6, 'Paz': 7
};

const PACKAGE_WEEKDAYS = [
    { id: 1, label: 'Pazartesi' },
    { id: 2, label: 'Salı' },
    { id: 3, label: 'Çarşamba' },
    { id: 4, label: 'Perşembe' },
    { id: 5, label: 'Cuma' },
    { id: 6, label: 'Cumartesi' },
    { id: 7, label: 'Pazar' }
];

export default function WorkshopTrackingCenterPage() {
    const [activeTab, setActiveTab] = useState<"workshops" | "workshopList" | "packages">("workshops");
    const { showToast } = useToast();
    const { showConfirm, showAlert } = useConfirm();
    const [loading, setLoading] = useState(true);

    // Dynamic State Unification
    const [workshops, setWorkshops] = useState<any[]>([]);
    const [customers, setCustomers] = useState<any[]>([]);
    const [stocks, setStocks] = useState<Stock[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [definitions, setDefinitions] = useState<any[]>([]);
    const [menuItems, setMenuItems] = useState<any[]>([]);
    const [lowStockItems, setLowStockItems] = useState<Stock[]>([]);

    // Calendar specific
    const [currentDate, setCurrentDate] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState<Date | null>(null);
    const [isWorkshopModalOpen, setIsWorkshopModalOpen] = useState(false);
    const [activeWorkshopTab, setActiveWorkshopTab] = useState<'info' | 'users'>('info');
    const [editingWorkshop, setEditingWorkshop] = useState<any>(null);
    const [registrations, setRegistrations] = useState<any[]>([]);

    // Package specific
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [modalCalendarDate, setModalCalendarDate] = useState(new Date());

    const changeModalMonth = (offset: number) => {
        const next = new Date(modalCalendarDate.getFullYear(), modalCalendarDate.getMonth() + offset, 1);
        setModalCalendarDate(next);
    };
    const [formData, setFormData] = useState({
        name: '', description: '', price: '', image: '', type: 'monthly' as 'monthly' | 'special',
        selectedDates: {} as Record<string, { time: string; endTime: string }> // ISO date string -> time
    });

    // Tracking specific
    const [isDefineWorkshopModalOpen, setIsDefineWorkshopModalOpen] = useState(false);
    const [newDefinition, setNewDefinition] = useState({
        name: '', description: '', price: '', image: '',
        schedules: [] as { dayOfWeek: number, time: string, endTime: string }[]
    });
    const [scheduleSelection, setScheduleSelection] = useState<Record<number, { selected: boolean, time: string, endTime: string }>>({
        1: { selected: false, time: '19:00', endTime: '21:00' },
        2: { selected: false, time: '19:00', endTime: '21:00' },
        3: { selected: false, time: '19:00', endTime: '21:00' },
        4: { selected: false, time: '19:00', endTime: '21:00' },
        5: { selected: false, time: '19:00', endTime: '21:00' },
        6: { selected: false, time: '11:00', endTime: '13:00' },
        7: { selected: false, time: '11:00', endTime: '13:00' }
    });

    const [workshopSearchQuery, setWorkshopSearchQuery] = useState('');
    const [workshopStartDate, setWorkshopStartDate] = useState('');
    const [workshopEndDate, setWorkshopEndDate] = useState('');
    const [packageDateFilter, setPackageDateFilter] = useState('');
    const [workshopTypeFilter, setWorkshopTypeFilter] = useState<string>('all');
    const [workshopStatusFilter, setWorkshopStatusFilter] = useState<'all' | 'active' | 'passive'>('all');
    const [workshopConditionFilter, setWorkshopConditionFilter] = useState<'all' | 'full' | 'available'>('all');
    const [showPastWorkshops, setShowPastWorkshops] = useState(false);
    const [workshopCategoryTab, setWorkshopCategoryTab] = useState<'monthly' | 'special'>('monthly');
    const [isAddParticipantModalOpen, setIsAddParticipantModalOpen] = useState(false);
    const [confirmingDelete, setConfirmingDelete] = useState(false);    // Registration specific
    const [isRegisterDefinitionModalOpen, setIsRegisterDefinitionModalOpen] = useState(false);
    const [selectedDefinitionForRegistration, setSelectedDefinitionForRegistration] = useState<any>(null);
    const [defRegSelectedUser, setDefRegSelectedUser] = useState<Customer | undefined>(undefined);
    const [defRegDate, setDefRegDate] = useState(new Date().toLocaleDateString('en-CA'));
    const [customerSearchQuery, setCustomerSearchQuery] = useState('');

    const filteredCustomers = useMemo(() => {
        if (!customerSearchQuery) return [];
        const query = customerSearchQuery.toLowerCase();
        return customers.filter(c =>
            c.name.toLowerCase().includes(query) ||
            (c.email && c.email.toLowerCase().includes(query)) ||
            (c.phone && c.phone.includes(query))
        ).slice(0, 5);
    }, [customers, customerSearchQuery]);
    const [isAddFrozenModalOpen, setIsAddFrozenModalOpen] = useState(false);
    const [selectedRegistrationIds, setSelectedRegistrationIds] = useState<Set<number>>(new Set());
    const [selectedCustomerIds, setSelectedCustomerIds] = useState<Set<string>>(new Set());
    const [multiParticipants, setMultiParticipants] = useState<any[]>([{ name: '', phone: '', email: '' }]);
    const [newWorkshop, setNewWorkshop] = useState({
        title: '', date: '', time: '', capacity: '', price: '', description: '', image: '', type: 'standard', status: 'active', frequency: 'once'
    });

    // Handlers: Helpers
    const resetForm = () => {
        setFormData({
            name: '', description: '', price: '', image: '', type: 'monthly',
            selectedDates: {}
        });
        setEditingId(null);
    };

    const handleOpenModal = (def?: any) => {
        if (def) {
            setEditingId(def.id);
            // Reconstruct selectedDates from existing schedules (per-day, not per-date)
            // When editing, show existing recurring days as first occurrences in current month
            const selectedDates: Record<string, { time: string; endTime: string }> = {};
            if (def.schedules) {
                def.schedules.forEach((s: any) => {
                    if (s.date) {
                        const iso = new Date(s.date).toLocaleDateString('en-CA');
                        selectedDates[iso] = { time: s.time || '19:00', endTime: s.endTime || '21:00' };
                    }
                });
            }
            setFormData({
                name: def.name, description: def.description, price: def.price.toString(),
                image: def.image || '', type: def.type, selectedDates
            });
        } else {
            resetForm();
        }
        setIsModalOpen(true);
    };

    const handleToggleDate = (dateStr: string) => {
        setFormData(prev => {
            const next = { ...prev.selectedDates };
            if (next[dateStr]) {
                delete next[dateStr];
            } else {
                next[dateStr] = { time: '19:00', endTime: '21:00' };
            }
            return { ...prev, selectedDates: next };
        });
    };

    const handleDateTimeChange = (dateStr: string, field: 'time' | 'endTime', value: string) => {
        setFormData(prev => ({
            ...prev,
            selectedDates: { ...prev.selectedDates, [dateStr]: { ...prev.selectedDates[dateStr], [field]: value } }
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const activeSchedules = Object.entries(formData.selectedDates)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([dateStr, val]) => ({ date: dateStr, time: val.time, endTime: val.endTime }));

        if (activeSchedules.length === 0) {
            showAlert('Lütfen en az bir tarih seçiniz.', 'warning');
            return;
        }

        const payload = {
            name: formData.name, description: formData.description, price: parseFloat(formData.price),
            image: formData.image, type: formData.type as 'monthly' | 'special', schedules: activeSchedules
        };

        try {
            if (editingId) {
                await workshopDefinitionsAPI.update(editingId, payload);
                showToast('Atölye paketi güncellendi', 'success');
            } else {
                await workshopDefinitionsAPI.create(payload);
                showToast('Atölye paketi oluşturuldu', 'success');
            }
            setIsModalOpen(false);
            loadAllData();
        } catch (error) {
            showAlert('İşlem başarısız: ' + (error as Error).message, 'error');
        }
    };

    const handleDelete = async (id: string) => {
        showConfirm('Bu paketi silmek istediğinize emin misiniz? Gelecek planlanmış atölyeler de silinecektir.', async () => {
            try {
                await workshopDefinitionsAPI.delete(id);
                showToast('Paket silindi', 'success');
                loadAllData();
            } catch (error) {
                showAlert('Silme başarısız', 'error');
            }
        });
    };

    const formatSchedules = (schedules: any[]) => {
        return schedules.map(s => {
            const dayName = PACKAGE_WEEKDAYS.find(d => d.id === s.dayOfWeek)?.label;
            return `${dayName} ${s.time}-${s.endTime}`;
        }).join(', ');
    };

    // Tracking Handlers
    const loadAllData = async () => {
        try {
            setLoading(true);
            const [wData, cData, sData, defData] = await Promise.all([
                workshopsAPI.getAll(),
                customersAPI.getAll(),
                stocksAPI.getAll(),
                workshopDefinitionsAPI.getAll()
            ]);
            setWorkshops(wData.map(w => ({ ...w, date: new Date(w.date) })));
            setCustomers(cData);
            setStocks(sData);
            setDefinitions(defData);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const handleSaveDefinition = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const schedules = Object.entries(scheduleSelection)
                .filter(([_, val]) => val.selected)
                .map(([day, val]) => ({ dayOfWeek: parseInt(day), time: val.time, endTime: val.endTime }));

            if (schedules.length === 0) {
                showAlert('Lütfen en az bir gün seçiniz.', 'warning');
                return;
            }

            await workshopDefinitionsAPI.create({
                name: newDefinition.name, description: newDefinition.description, price: parseFloat(newDefinition.price),
                image: newDefinition.image || 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800',
                schedules
            });

            showToast('Aylık atölye tanımlandı.', 'success');
            setIsDefineWorkshopModalOpen(false);
            loadAllData();
        } catch (error) {
            showAlert('Tanımlama başarısız: ' + (error as Error).message, 'error');
        }
    };

    const toggleScheduleDay = (day: number) => {
        setScheduleSelection(prev => ({ ...prev, [day]: { ...prev[day], selected: !prev[day].selected } }));
    };

    const updateScheduleTime = (day: number, field: 'time' | 'endTime', value: string) => {
        setScheduleSelection(prev => ({ ...prev, [day]: { ...prev[day], [field]: value } }));
    };

    const handleOpenDefinitionRegistration = (def: any) => {
        setSelectedDefinitionForRegistration(def);
        setCustomerSearchQuery('');
        setDefRegSelectedUser(undefined);
        setDefRegDate(new Date().toLocaleDateString('en-CA'));
        setIsRegisterDefinitionModalOpen(true);
    };

    const handleConfirmDefinitionRegistration = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedDefinitionForRegistration || !defRegSelectedUser) {
            showAlert('Lütfen bir kullanıcı seçin.', 'error');
            return;
        }
        try {
            await customersAPI.purchasePackage(
                defRegSelectedUser.id,
                selectedDefinitionForRegistration.id,
                1,
                undefined,
                new Date(defRegDate).toISOString()
            );
            showToast('Paket satışı başarılı', 'success');
            setIsRegisterDefinitionModalOpen(false);
            loadAllData();
        } catch (error) {
            showAlert('Kayıt başarısız oldu.', 'error');
        }
    };

    const getDaysInMonth = (date: Date) => {
        const year = date.getFullYear();
        const month = date.getMonth();
        const days = new Date(year, month + 1, 0).getDate();
        const firstDay = new Date(year, month, 1).getDay();
        const adjustedFirstDay = firstDay === 0 ? 6 : firstDay - 1;
        return { days, firstDay: adjustedFirstDay };
    };

    const changeMonth = (offset: number) => {
        setCurrentDate(new Date(currentDate.setMonth(currentDate.getMonth() + offset)));
    };

    const handleDateClick = (day: number) => {
        const clickedDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
        setSelectedDate(clickedDate);
        setNewWorkshop(prev => ({ ...prev, date: clickedDate.toLocaleDateString('en-CA') }));
        setIsWorkshopModalOpen(true);
    };

    const handleClearFilters = () => {
        setWorkshopSearchQuery('');
        setWorkshopStartDate('');
        setWorkshopEndDate('');
        setWorkshopConditionFilter('all');
        setWorkshopStatusFilter('all');
        setShowPastWorkshops(false);
    };

    const handleDeleteWorkshop = async (id?: string) => {
        const targetId = id || editingWorkshop?.id;
        if (!targetId) return;
        showConfirm('Bu atölyeyi silmek istediğinize emin misiniz?', async () => {
            try {
                await workshopsAPI.delete(targetId);
                showToast('Atölye silindi', 'success');
                setIsWorkshopModalOpen(false);
                setEditingWorkshop(null);
                loadAllData();
            } catch (error) {
                showAlert('Silinemedi: ' + (error as Error).message, 'error');
            }
        });
    };

    const loadRegistrations = async (workshopId: string) => {
        try {
            const data = await workshopsAPI.getRegistrations(workshopId);
            setRegistrations(data);
        } catch (e) {
            console.error(e);
        }
    };

    useEffect(() => {
        if (activeWorkshopTab === 'users' && editingWorkshop) {
            loadRegistrations(editingWorkshop.id);
        }
    }, [activeWorkshopTab, editingWorkshop]);

    const handleMarkAttendance = async (registrationId: number, attended: boolean) => {
        if (!editingWorkshop) return;
        try {
            await workshopsAPI.markAttendance(editingWorkshop.id, registrationId, attended);
            setRegistrations(prev => prev.map(r => r.id === registrationId ? { ...r, attended } : r));
            showToast(attended ? 'Katılım işaretlendi' : 'Katılım kaldırıldı', 'success');
        } catch (e) {
            showToast('Hata oluştu', 'error');
        }
    };

    const handleAddFrozenCustomer = async (customerId: string) => {
        if (!editingWorkshop) return;
        try {
            await workshopsAPI.addFrozenCustomer(editingWorkshop.id, customerId);
            showToast('Dondurulmuş üye eklendi', 'success');
            setIsAddFrozenModalOpen(false);
            loadRegistrations(editingWorkshop.id);
        } catch (e) {
            showToast('Hata oluştu', 'error');
        }
    };

    const handleEditWorkshop = (workshop: any, e: React.MouseEvent, initialTab: 'info' | 'users' = 'info') => {
        e.stopPropagation();
        setEditingWorkshop(workshop);
        setNewWorkshop({
            title: workshop.title,
            date: new Date(workshop.date).toLocaleDateString('en-CA'),
            time: workshop.time,
            capacity: workshop.capacity.toString(),
            price: workshop.price ? workshop.price.toString() : '',
            description: workshop.description || '',
            image: workshop.image || '',
            type: workshop.type || 'standard',
            status: workshop.status || 'active',
            frequency: 'once'
        });
        setActiveWorkshopTab(initialTab);
        setIsWorkshopModalOpen(true);
    };

    const handleSaveWorkshop = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            if (editingWorkshop) {
                await workshopsAPI.update(editingWorkshop.id, {
                    title: newWorkshop.title, date: new Date(newWorkshop.date).toISOString(), time: newWorkshop.time,
                    capacity: parseInt(newWorkshop.capacity), price: parseFloat(newWorkshop.price), description: newWorkshop.description,
                    image: newWorkshop.image, type: newWorkshop.type, status: newWorkshop.status
                });
                showToast('Atölye güncellendi', 'success');
            } else {
                await workshopsAPI.create({
                    title: newWorkshop.title,
                    date: new Date(newWorkshop.date).toISOString(),
                    time: newWorkshop.time,
                    capacity: parseInt(newWorkshop.capacity),
                    price: parseFloat(newWorkshop.price),
                    description: newWorkshop.description,
                    enrolled: 0,
                    image: newWorkshop.image || 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800',
                    type: newWorkshop.type,
                    status: newWorkshop.status
                });
                showToast('Atölye oluşturuldu', 'success');
            }
            setIsWorkshopModalOpen(false);
            setEditingWorkshop(null);
            loadAllData();
        } catch (error) {
            showAlert('Hata: ' + (error as Error).message, 'error');
        }
    };

    useEffect(() => {
        loadAllData();
    }, []);

    if (loading) return <div className="p-20 text-center text-brand-primary animate-pulse font-black text-2xl">YÜKLENİYOR...</div>;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return (
        <div className="space-y-6 pb-20">
            <header>
                <h2 className="text-3xl font-black text-gray-900 tracking-tight flex items-center gap-2">
                    <HiOutlinePresentationChartLine className="w-8 h-8 text-brand-primary" />
                    ATÖLYE YÖNETİM MERKEZİ
                </h2>
                <p className="text-gray-500 font-medium italic">Atölyeleri, katılımları ve paketleri yönetin</p>
            </header>

            <nav className="border-b border-gray-100 flex gap-8 sticky top-0 bg-white/80 backdrop-blur-md z-20 -mx-6 px-6">
                {[
                    { id: 'workshops', label: 'Takvim', icon: HiOutlineCalendarDays },
                    { id: 'workshopList', label: 'Takip Listesi', icon: HiOutlineListBullet },
                    { id: 'packages', label: 'Paket Tanımları', icon: HiOutlinePresentationChartLine },
                ].map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id as any)}
                        className={`group py-4 text-sm font-black border-b-2 transition-all flex items-center gap-2 ${activeTab === tab.id ? 'border-brand-primary text-brand-primary' : 'border-transparent text-gray-400 hover:text-gray-600'
                            }`}
                    >
                        <tab.icon className="w-5 h-5" />
                        {tab.label}
                    </button>
                ))}
            </nav>

            <main className="animate-in fade-in duration-500">
                {activeTab === 'workshops' && (
                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <h3 className="text-xl font-bold text-gray-900 capitalize">
                                    {currentDate.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })}
                                </h3>
                                <div className="flex gap-1">
                                    <button onClick={() => changeMonth(-1)} className="p-2 hover:bg-gray-100 rounded-lg"><HiOutlineChevronLeft className="w-5 h-5" /></button>
                                    <button onClick={() => changeMonth(1)} className="p-2 hover:bg-gray-100 rounded-lg"><HiOutlineChevronRight className="w-5 h-5" /></button>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white rounded-3xl border border-gray-100 shadow-xl shadow-gray-200/50 overflow-hidden text-sm">
                            <div className="grid grid-cols-7 bg-gray-50/50 border-b border-gray-100">
                                {WEEKDAYS.map(day => (
                                    <div key={day} className="py-4 text-center font-black text-gray-400 uppercase tracking-widest text-[10px]">
                                        {day}
                                    </div>
                                ))}
                            </div>
                            <div className="grid grid-cols-7 auto-rows-[160px] divide-x divide-y divide-gray-50">
                                {(() => {
                                    const { days, firstDay } = getDaysInMonth(currentDate);
                                    const cells = [];
                                    for (let i = 0; i < firstDay; i++) {
                                        cells.push(<div key={`pad-${i}`} className="bg-gray-50/30" />);
                                    }
                                    for (let day = 1; day <= days; day++) {
                                        const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
                                        const isToday = date.toDateString() === new Date().toDateString();
                                        const dayWorkshops = workshops.filter(w => w.date.getDate() === day && w.date.getMonth() === currentDate.getMonth());

                                        cells.push(
                                            <div
                                                key={day}
                                                onClick={() => handleDateClick(day)}
                                                className={`p-3 hover:bg-brand-primary/5 transition-colors cursor-pointer group relative flex flex-col gap-2 ${isToday ? 'bg-brand-primary/[0.02]' : ''}`}
                                            >
                                                <div className="flex items-center justify-between">
                                                    <span className={`w-8 h-8 flex items-center justify-center rounded-xl text-sm font-black transition-all ${isToday
                                                        ? 'bg-brand-primary text-white shadow-lg shadow-brand-primary/30 scale-110'
                                                        : 'text-gray-400 group-hover:text-brand-primary'
                                                        }`}>
                                                        {day}
                                                    </span>
                                                    {dayWorkshops.length > 0 && (
                                                        <span className="w-1.5 h-1.5 rounded-full bg-brand-primary animate-pulse" />
                                                    )}
                                                </div>
                                                <div className="flex flex-col gap-1.5 overflow-y-auto pr-1 scrollbar-none">
                                                    {dayWorkshops.map(w => (
                                                        <div
                                                            key={w.id}
                                                            onClick={(e) => handleEditWorkshop(w, e, 'users')}
                                                            className="px-2 py-1.5 rounded-lg bg-white border border-gray-100 shadow-sm text-gray-700 text-[10px] font-extrabold flex items-center gap-1.5 hover:border-brand-primary hover:shadow-md transition-all group/pill"
                                                        >
                                                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                                                            <span className="truncate flex-1">{w.title}</span>
                                                            <span className="text-brand-primary opacity-60 tabular-nums">{w.time}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        );
                                    }
                                    return cells;
                                })()}
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'workshopList' && (
                    <div className="space-y-6">
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                            <div className="flex gap-4 items-center w-full sm:w-auto overflow-x-auto pb-2 sm:pb-0 scrollbar-none">
                                <div className="flex items-center bg-white rounded-lg overflow-hidden border border-gray-200 h-10 shrink-0 min-w-[200px]">
                                    <div className="px-3 text-gray-400 bg-gray-50 border-r border-gray-200 flex items-center h-full">
                                        <HiOutlineMagnifyingGlass className="w-5 h-5" />
                                    </div>
                                    <input
                                        type="text"
                                        placeholder="Atölye Adı Ara..."
                                        value={workshopSearchQuery}
                                        onChange={(e) => setWorkshopSearchQuery(e.target.value)}
                                        className="bg-white px-3 h-full text-sm font-medium text-gray-700 outline-none w-full"
                                    />
                                    {workshopSearchQuery && (
                                        <button
                                            onClick={() => setWorkshopSearchQuery('')}
                                            className="px-3 text-gray-400 hover:text-red-500 transition-colors h-full flex items-center bg-white border-l border-gray-100"
                                        >
                                            <HiOutlineXMark className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                                <div className="flex bg-gray-100 p-1 rounded-lg shrink-0">
                                    <button onClick={() => setWorkshopCategoryTab('monthly')} className={`px-4 py-2 rounded-md text-sm font-bold ${workshopCategoryTab === 'monthly' ? 'bg-white shadow' : ''}`}>Aylık</button>
                                    <button onClick={() => setWorkshopCategoryTab('special')} className={`px-4 py-2 rounded-md text-sm font-bold ${workshopCategoryTab === 'special' ? 'bg-white shadow' : ''}`}>Özel</button>
                                </div>
                                <div className="flex items-center bg-gray-100 rounded-lg overflow-hidden border border-gray-200 h-10 shrink-0">
                                    <div className="px-3 text-gray-400 bg-gray-50 border-r border-gray-200 flex items-center h-full">
                                        <HiOutlineCalendarDays className="w-5 h-5" />
                                    </div>
                                    <input
                                        type="date"
                                        value={workshopStartDate}
                                        onChange={(e) => setWorkshopStartDate(e.target.value)}
                                        className="bg-white px-3 h-full text-sm font-bold text-gray-700 outline-none w-[140px]"
                                    />
                                    {workshopStartDate && (
                                        <button
                                            onClick={() => setWorkshopStartDate('')}
                                            className="px-3 text-gray-400 hover:text-red-500 transition-colors h-full flex items-center bg-white border-l border-gray-100"
                                        >
                                            <HiOutlineXMark className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                                <label className="flex items-center gap-2 cursor-pointer bg-gray-100 px-3 py-2 shrink-0 rounded-lg border border-gray-200">
                                    <input
                                        type="checkbox"
                                        className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                                        checked={showPastWorkshops}
                                        onChange={(e) => setShowPastWorkshops(e.target.checked)}
                                    />
                                    <span className="text-xs font-bold text-gray-700">Geçmişi Göster</span>
                                </label>
                            </div>
                            <button onClick={() => { setEditingWorkshop(null); setIsWorkshopModalOpen(true); }} className="px-4 py-2 bg-brand-primary text-white rounded-lg font-bold flex items-center gap-2 shrink-0"><HiOutlinePlus /> Atölye Ekle</button>
                        </div>

                        <div className="space-y-8">
                            {(() => {
                                const filteredWorkshops = workshops.filter(w => {
                                    const matchCategory = workshopCategoryTab === 'special' ? w.type === 'special' : w.type !== 'special';
                                    if (!matchCategory) return false;
                                    if (workshopStartDate) {
                                        const wDateStr = new Date(w.date).toLocaleDateString('en-CA');
                                        if (wDateStr !== workshopStartDate) return false;
                                    }

                                    // Filter past workshops if toggle is off
                                    const isPast = new Date(`${w.date}T${w.time}`).getTime() < new Date().getTime();
                                    if (isPast && !showPastWorkshops) return false;

                                    if (workshopSearchQuery) {
                                        const query = workshopSearchQuery.toLowerCase();
                                        if (!w.title.toLowerCase().includes(query)) return false;
                                    }

                                    return true;
                                });

                                const today = new Date();
                                const currentMonthStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
                                const nowTime = today.getTime();

                                // Group by YYYY-MM
                                const groups: Record<string, { id: string, label: string, workshops: typeof workshops }> = {};
                                filteredWorkshops.forEach(w => {
                                    const d = new Date(w.date);
                                    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
                                    if (!groups[monthKey]) {
                                        groups[monthKey] = {
                                            id: monthKey,
                                            label: d.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' }),
                                            workshops: []
                                        };
                                    }
                                    groups[monthKey].workshops.push(w);
                                });

                                // Sort the Month Groups
                                const sortedGroups = Object.values(groups).sort((a, b) => {
                                    const isAPastMonth = a.id < currentMonthStr;
                                    const isBPastMonth = b.id < currentMonthStr;

                                    if (!isAPastMonth && isBPastMonth) return -1; // Current/Future comes first
                                    if (isAPastMonth && !isBPastMonth) return 1;

                                    if (!isAPastMonth && !isBPastMonth) {
                                        // Both Current/Future: ASC (March, April, May)
                                        return a.id.localeCompare(b.id);
                                    } else {
                                        // Both Past: DESC (February, January, 2025)
                                        return b.id.localeCompare(a.id);
                                    }
                                });

                                // Sort workshops inside each group
                                sortedGroups.forEach(group => {
                                    group.workshops.sort((a, b) => {
                                        const timeA = a.time || '00:00';
                                        const timeB = b.time || '00:00';
                                        let dateA = new Date(`${a.date}T${timeA}`).getTime();
                                        let dateB = new Date(`${b.date}T${timeB}`).getTime();

                                        if (isNaN(dateA)) dateA = new Date(a.date).getTime();
                                        if (isNaN(dateB)) dateB = new Date(b.date).getTime();

                                        const isAPast = dateA < nowTime;
                                        const isBPast = dateB < nowTime;

                                        if (isAPast && !isBPast) return 1;
                                        if (!isAPast && isBPast) return -1;

                                        if (!isAPast && !isBPast) {
                                            return dateA - dateB; // ASC
                                        } else {
                                            return dateB - dateA; // DESC
                                        }
                                    });
                                });

                                return sortedGroups.map((group) => (
                                    <div key={group.id} className="space-y-4">
                                        <div className="flex items-center gap-4">
                                            <h3 className="text-xl font-black text-gray-900">{group.label}</h3>
                                            <div className="h-px bg-gray-200 flex-1"></div>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                            {group.workshops.map(w => {
                                                const isFull = w.enrolled >= w.capacity;
                                                const isPast = new Date(`${w.date}T${w.time}`) < new Date();

                                                return (
                                                    <div
                                                        key={w.id}
                                                        onClick={(e) => handleEditWorkshop(w, e, 'users')}
                                                        className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col p-5"
                                                    >
                                                        <div className="flex justify-between items-start mb-4">
                                                            <div className="flex flex-col">
                                                                <div className="text-[10px] font-black text-brand-primary uppercase tracking-widest bg-brand-primary/5 px-2 py-0.5 rounded-md self-start mb-2">
                                                                    {workshopCategoryTab === 'special' ? 'Özel Etkinlik' : 'Aylık Atölye'}
                                                                </div>
                                                                <h4 className="font-extrabold text-gray-900 leading-tight group-hover:text-brand-primary transition-colors">{w.title}</h4>
                                                            </div>
                                                            <div className="flex flex-col items-end gap-2">
                                                                {isPast ? (
                                                                    <span className="px-2 py-1 bg-gray-100 text-gray-500 text-[10px] font-black rounded-lg border border-gray-200 uppercase tracking-tighter">Tamamlandı</span>
                                                                ) : isFull ? (
                                                                    <span className="px-2 py-1 bg-red-50 text-red-600 text-[10px] font-black rounded-lg border border-red-100 uppercase tracking-tighter">Kontenjan Dolu</span>
                                                                ) : (
                                                                    <span className="px-2 py-1 bg-green-50 text-green-600 text-[10px] font-black rounded-lg border border-green-100 uppercase tracking-tighter">Yaklaşıyor</span>
                                                                )}
                                                            </div>
                                                        </div>

                                                        <div className="grid grid-cols-2 gap-4 mt-auto">
                                                            <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100/50">
                                                                <div className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mb-1">Tarih & Saat</div>
                                                                <div className="text-xs font-black text-gray-700 flex flex-col">
                                                                    <span>{new Date(w.date).toLocaleDateString('tr-TR')}</span>
                                                                    <span className="text-brand-primary opacity-70">{w.time}</span>
                                                                </div>
                                                            </div>
                                                            <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100/50">
                                                                <div className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mb-1">Katılım</div>
                                                                <div className="text-xs font-black text-gray-700">
                                                                    <span className={isFull ? 'text-red-500' : 'text-gray-900'}>{w.enrolled}</span>
                                                                    <span className="text-gray-400 mx-1">/</span>
                                                                    <span>{w.capacity}</span>
                                                                </div>
                                                                <div className="w-full bg-gray-200 h-1 rounded-full mt-1 overflow-hidden">
                                                                    <div
                                                                        className={`h-full rounded-full ${isFull ? 'bg-red-500' : 'bg-brand-primary'}`}
                                                                        style={{ width: `${Math.min(100, (w.enrolled / w.capacity) * 100)}%` }}
                                                                    ></div>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <div className="mt-4 pt-4 border-t border-gray-50 flex items-center justify-between">
                                                            <div className="text-sm font-black text-gray-900">₺{w.price}</div>
                                                            <div className="flex gap-1">
                                                                <button
                                                                    onClick={(e) => { e.stopPropagation(); handleDeleteWorkshop(w.id); }}
                                                                    className="p-2 text-gray-300 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                                                                >
                                                                    <HiOutlineTrash className="w-5 h-5" />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ));
                            })()}
                        </div>
                    </div>
                )}

                {activeTab === 'packages' && (
                    <div className="space-y-6">
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                            <div className="flex items-center bg-gray-100 rounded-lg overflow-hidden border border-gray-200 h-10 shrink-0">
                                <div className="px-3 text-gray-400 bg-gray-50 border-r border-gray-200 flex items-center h-full">
                                    <HiOutlineCalendarDays className="w-5 h-5" />
                                </div>
                                <input
                                    type="date"
                                    value={packageDateFilter}
                                    onChange={(e) => setPackageDateFilter(e.target.value)}
                                    className="bg-white px-3 h-full text-sm font-bold text-gray-700 outline-none w-[140px]"
                                />
                                {packageDateFilter && (
                                    <button
                                        onClick={() => setPackageDateFilter('')}
                                        className="px-3 text-gray-400 hover:text-red-500 transition-colors h-full flex items-center bg-white border-l border-gray-100"
                                    >
                                        <HiOutlineXMark className="w-4 h-4" />
                                    </button>
                                )}
                            </div>
                            <button onClick={() => handleOpenModal()} className="px-6 py-2 bg-brand-primary text-white rounded-lg font-bold flex items-center gap-2 shrink-0"><HiOutlinePlus /> Yeni Paket</button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {definitions.filter(def => {
                                if (packageDateFilter) {
                                    const createdStr = def.createdAt ? new Date(def.createdAt).toLocaleDateString('en-CA') : '';
                                    if (createdStr === packageDateFilter) return true;
                                    if (def.schedules && def.schedules.length > 0) {
                                        return def.schedules.some((s: any) => s.date && new Date(s.date).toLocaleDateString('en-CA') === packageDateFilter);
                                    }
                                    return false;
                                }
                                return true;
                            }).map(def => (
                                <div
                                    key={def.id}
                                    className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all group flex flex-col p-5"
                                >
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="flex flex-col">
                                            <div className="text-[10px] font-black text-brand-primary uppercase tracking-widest bg-brand-primary/5 px-2 py-0.5 rounded-md self-start mb-2">
                                                Atölye Paketi
                                            </div>
                                            <h4 className="font-extrabold text-gray-900 leading-tight group-hover:text-brand-primary transition-colors text-lg">{def.name}</h4>
                                        </div>
                                        <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400 group-hover:bg-brand-primary group-hover:text-white transition-all">
                                            <HiOutlinePresentationChartLine className="w-5 h-5" />
                                        </div>
                                    </div>

                                    <p className="text-sm text-gray-500 line-clamp-2 mb-6 font-medium leading-relaxed">
                                        {def.description || 'Bu paket için açıklama bulunmuyor.'}
                                    </p>

                                    <div className="mt-auto pt-4 border-t border-gray-50 flex items-center justify-between">
                                        <div className="text-lg font-black text-gray-900">₺{def.price}</div>
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => handleOpenDefinitionRegistration(def)}
                                                className="p-2.5 text-green-600 bg-green-50 hover:bg-green-100 rounded-xl transition-all shadow-sm shadow-green-600/10"
                                                title="Satış Yap"
                                            >
                                                <HiOutlineUserPlus className="w-5 h-5" />
                                            </button>
                                            <button
                                                onClick={() => handleOpenModal(def)}
                                                className="p-2.5 text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-xl transition-all"
                                                title="Düzenle"
                                            >
                                                <HiOutlinePencilSquare className="w-5 h-5" />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(def.id)}
                                                className="p-2.5 text-red-600 bg-red-50 hover:bg-red-100 rounded-xl transition-all"
                                                title="Sil"
                                            >
                                                <HiOutlineTrash className="w-5 h-5" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </main>

            {/* Modals: Simple implementations to ensure balance */}
            {isWorkshopModalOpen && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in duration-300">
                    <div className="bg-white rounded-[2.5rem] w-full max-w-lg overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
                        <div className="p-8 pb-4 flex justify-between items-center bg-gray-50/50">
                            <h3 className="text-2xl font-black text-gray-900 tracking-tight">
                                {editingWorkshop ? 'ATÖLYE DÜZENLE' : 'YENİ ATÖLYE'}
                            </h3>
                            <button
                                onClick={() => setIsWorkshopModalOpen(false)}
                                className="p-2.5 bg-white border border-gray-100 rounded-2xl hover:bg-gray-50 transition-colors shadow-sm"
                            >
                                <HiOutlineXMark className="w-6 h-6 text-gray-400" />
                            </button>
                        </div>

                        <div className="px-8 flex gap-6 border-b border-gray-100 overflow-x-auto scrollbar-none">
                            <button
                                onClick={() => setActiveWorkshopTab('info')}
                                className={`py-4 text-sm font-black transition-all border-b-2 whitespace-nowrap ${activeWorkshopTab === 'info' ? 'border-brand-primary text-brand-primary' : 'border-transparent text-gray-400 hover:text-gray-600'}`}
                            >
                                Temel Bilgiler
                            </button>
                            {editingWorkshop && (
                                <button
                                    onClick={() => setActiveWorkshopTab('users')}
                                    className={`py-4 text-sm font-black transition-all border-b-2 whitespace-nowrap ${activeWorkshopTab === 'users' ? 'border-brand-primary text-brand-primary' : 'border-transparent text-gray-400 hover:text-gray-600'}`}
                                >
                                    Yoklama & Katılımcılar
                                </button>
                            )}
                        </div>

                        <div className="p-8">
                            {activeWorkshopTab === 'info' ? (
                                <form onSubmit={handleSaveWorkshop} className="space-y-6">
                                    <div className="space-y-4">
                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Atölye Başlığı</label>
                                            <input
                                                placeholder="Örn: Seramik Başlangıç"
                                                className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-brand-primary focus:bg-white outline-none transition-all font-bold text-gray-700 placeholder:text-gray-300"
                                                value={newWorkshop.title}
                                                onChange={e => setNewWorkshop({ ...newWorkshop, title: e.target.value })}
                                                required
                                            />
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-1.5">
                                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Tarih</label>
                                                <input
                                                    type="date"
                                                    className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-brand-primary focus:bg-white outline-none transition-all font-bold text-gray-700"
                                                    value={newWorkshop.date}
                                                    onChange={e => setNewWorkshop({ ...newWorkshop, date: e.target.value })}
                                                    required
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Saat</label>
                                                <input
                                                    type="time"
                                                    className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-brand-primary focus:bg-white outline-none transition-all font-bold text-gray-700"
                                                    value={newWorkshop.time}
                                                    onChange={e => setNewWorkshop({ ...newWorkshop, time: e.target.value })}
                                                    required
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-1.5">
                                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Kapasite</label>
                                                <input
                                                    placeholder="0"
                                                    type="number"
                                                    className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-brand-primary focus:bg-white outline-none transition-all font-bold text-gray-700"
                                                    value={newWorkshop.capacity}
                                                    onChange={e => setNewWorkshop({ ...newWorkshop, capacity: e.target.value })}
                                                    required
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Fiyat (₺)</label>
                                                <input
                                                    placeholder="0"
                                                    type="number"
                                                    className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-brand-primary focus:bg-white outline-none transition-all font-bold text-gray-700"
                                                    value={newWorkshop.price}
                                                    onChange={e => setNewWorkshop({ ...newWorkshop, price: e.target.value })}
                                                    required
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex gap-3 pt-4">
                                        <button
                                            type="button"
                                            onClick={() => setIsWorkshopModalOpen(false)}
                                            className="flex-1 py-4 bg-gray-100 hover:bg-gray-200 text-gray-600 font-black rounded-2xl transition-all"
                                        >
                                            İptal
                                        </button>
                                        <button
                                            type="submit"
                                            className="flex-[2] py-4 bg-brand-primary hover:bg-brand-primary-dark text-white font-black rounded-2xl transition-all shadow-lg shadow-brand-primary/20"
                                        >
                                            Kaydet
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <div className="space-y-4 max-h-[450px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent">
                                    <div className="space-y-6">
                                        <div className="space-y-1.5 relative">
                                            <div className="flex items-center justify-between mb-1 px-1">
                                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Hızlı Katılımcı Kaydı</label>
                                            </div>
                                            <div className="relative">
                                                <input
                                                    type="text"
                                                    placeholder="İsim, E-posta veya Telefon ile Ara..."
                                                    className="w-full px-5 py-3 pl-11 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-brand-primary focus:bg-white outline-none transition-all font-bold text-gray-700 placeholder:text-gray-300"
                                                    value={customerSearchQuery}
                                                    onChange={e => setCustomerSearchQuery(e.target.value)}
                                                />
                                                <HiOutlineMagnifyingGlass className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                                            </div>

                                            {customerSearchQuery && (
                                                <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-gray-100 p-2 z-[60] animate-in fade-in zoom-in-95 duration-200">
                                                    {filteredCustomers.length > 0 ? (
                                                        filteredCustomers.map(c => {
                                                            const hasRights = (c.remainingTokens || 0) > 0;
                                                            return (
                                                                <button
                                                                    key={c.id}
                                                                    type="button"
                                                                    onClick={async () => {
                                                                        try {
                                                                            // Register with token check override true 
                                                                            await workshopsAPI.register(editingWorkshop.id, {
                                                                                customerId: c.id,
                                                                                userName: c.name,
                                                                                guestCount: 1,
                                                                                guestNames: [],
                                                                                overrideTokenCheck: true
                                                                            });
                                                                            showToast(`${c.name} kaydedildi`, 'success');
                                                                            setCustomerSearchQuery('');
                                                                            loadRegistrations(editingWorkshop.id);
                                                                            loadAllData(); // Refresh totals
                                                                        } catch (e) {
                                                                            showAlert('Kayıt başarısız: ' + (e as Error).message, 'error');
                                                                        }
                                                                    }}
                                                                    className="w-full text-left p-3 hover:bg-brand-primary/5 rounded-xl transition-all flex items-center justify-between group"
                                                                >
                                                                    <div className="flex flex-col">
                                                                        <span className="text-xs font-black text-gray-900 group-hover:text-brand-primary">{c.name}</span>
                                                                        <span className={`text-[9px] font-bold ${hasRights ? 'text-brand-primary' : 'text-gray-400'}`}>
                                                                            {hasRights ? `${c.remainingTokens} Atölye Hakkı Mevcut` : 'Bakiye Yok - Kayıt Yapılabilir'}
                                                                        </span>
                                                                    </div>
                                                                    <HiOutlineUserPlus className="w-4 h-4 text-brand-primary opacity-40 group-hover:opacity-100" />
                                                                </button>
                                                            );
                                                        })
                                                    ) : (
                                                        <div className="p-4 text-center text-xs text-gray-400 font-bold">Müşteri bulunamadı</div>
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex items-center justify-between border-b border-gray-50 pb-2">
                                            <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest">Kayıtlı Katılımcılar ({registrations.length})</h4>
                                            <button
                                                onClick={() => setIsAddFrozenModalOpen(true)}
                                                className="text-[10px] font-black text-blue-600 hover:text-blue-700 flex items-center gap-1 bg-blue-50 px-2 py-1 rounded"
                                            >
                                                <HiOutlineUserPlus className="w-3.5 h-3.5" />
                                                Dondurulmuş Üye Ekle
                                            </button>
                                        </div>

                                        <div className="divide-y divide-gray-50">
                                            {registrations.length === 0 ? (
                                                <div className="py-12 text-center text-gray-300 font-medium italic">Henüz kayıtlı katılımcı bulunmuyor.</div>
                                            ) : registrations.map(r => (
                                                <div key={r.id} className="group py-4 flex items-center justify-between hover:bg-gray-50 -mx-4 px-4 rounded-2xl transition-all">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-10 h-10 bg-white border border-gray-100 rounded-xl flex items-center justify-center text-brand-primary shadow-sm font-black text-xs">
                                                            {r.userName.slice(0, 2).toUpperCase()}
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <div className="font-extrabold text-gray-900 group-hover:text-brand-primary transition-colors text-sm">{r.userName}</div>
                                                            <div className="text-[10px] font-black text-gray-400 group-hover:text-gray-500">{r.phone || 'Telefon kaydı yok'}</div>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <button
                                                            onClick={() => handleMarkAttendance(r.id, !r.attended)}
                                                            className={`px-4 py-2 rounded-xl text-[10px] font-black transition-all border shadow-sm ${r.attended
                                                                ? 'bg-green-600 text-white border-green-600 shadow-green-600/20'
                                                                : 'bg-white text-gray-400 border-gray-100 hover:border-gray-200'
                                                                }`}
                                                        >
                                                            {r.attended ? 'YOKLAMADA: VAR' : 'YOKLAMADA: YOK'}
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {isRegisterDefinitionModalOpen && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[80] flex items-center justify-center p-4 animate-in fade-in duration-300">
                    <div className="bg-white rounded-[2.5rem] w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
                        <div className="p-8 pb-4 flex justify-between items-center bg-gray-50/50">
                            <h3 className="text-xl font-black text-gray-900 tracking-tight">PAKET SATIŞI</h3>
                            <button
                                onClick={() => setIsRegisterDefinitionModalOpen(false)}
                                className="p-2 bg-white border border-gray-100 rounded-xl hover:bg-gray-50 transition-colors"
                            >
                                <HiOutlineXMark className="w-5 h-5 text-gray-400" />
                            </button>
                        </div>

                        <div className="p-8">
                            <div className="mb-6 p-4 bg-brand-primary/[0.03] border border-brand-primary/10 rounded-2xl flex items-center gap-4">
                                <div className="w-12 h-12 bg-white rounded-xl shadow-sm flex items-center justify-center text-brand-primary">
                                    <HiOutlineCube className="w-6 h-6" />
                                </div>
                                <div>
                                    <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Seçili Paket</div>
                                    <div className="font-extrabold text-gray-900">{selectedDefinitionForRegistration?.name}</div>
                                </div>
                            </div>

                            <form onSubmit={handleConfirmDefinitionRegistration} className="space-y-6">
                                <div className="space-y-4">
                                    <div className="space-y-1.5 relative">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Müşteri Ara & Seç</label>
                                        <div className="relative">
                                            <input
                                                type="text"
                                                placeholder="İsim, E-posta veya Telefon..."
                                                className="w-full px-5 py-3 pl-11 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-brand-primary focus:bg-white outline-none transition-all font-bold text-gray-700"
                                                value={customerSearchQuery}
                                                onChange={e => setCustomerSearchQuery(e.target.value)}
                                            />
                                            <HiOutlineMagnifyingGlass className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                                        </div>

                                        {defRegSelectedUser && (
                                            <div className="flex items-center justify-between p-3 bg-brand-primary/5 rounded-xl border border-brand-primary/10 mt-2 animate-in slide-in-from-top-2 duration-300">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center text-brand-primary shadow-sm">
                                                        <HiOutlineUser className="w-5 h-5" />
                                                    </div>
                                                    <div>
                                                        <div className="text-xs font-black text-gray-900">{defRegSelectedUser.name}</div>
                                                        <div className="text-[10px] font-bold text-gray-400">{defRegSelectedUser.phone}</div>
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => { setDefRegSelectedUser(undefined); setCustomerSearchQuery(''); }}
                                                    className="p-1 hover:bg-white rounded-md transition-colors"
                                                >
                                                    <HiOutlineXMark className="w-4 h-4 text-gray-400" />
                                                </button>
                                            </div>
                                        )}

                                        {customerSearchQuery && !defRegSelectedUser && (
                                            <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-gray-100 p-2 z-[90] animate-in fade-in zoom-in-95 duration-200">
                                                {filteredCustomers.length > 0 ? (
                                                    filteredCustomers.map(c => (
                                                        <button
                                                            key={c.id}
                                                            type="button"
                                                            onClick={() => {
                                                                setDefRegSelectedUser(c);
                                                                setCustomerSearchQuery('');
                                                            }}
                                                            className="w-full text-left p-3 hover:bg-brand-primary/5 rounded-xl transition-all flex items-center justify-between group"
                                                        >
                                                            <div className="flex flex-col">
                                                                <span className="text-xs font-black text-gray-900 group-hover:text-brand-primary">{c.name}</span>
                                                                <span className="text-[10px] font-bold text-gray-400">{c.phone}</span>
                                                            </div>
                                                            <HiOutlinePlus className="w-4 h-4 text-gray-300 group-hover:text-brand-primary" />
                                                        </button>
                                                    ))
                                                ) : (
                                                    <div className="p-4 text-center text-xs text-gray-400 font-bold">Sonuç bulunamadı</div>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Başlangıç Tarihi</label>
                                        <input
                                            type="date"
                                            className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-brand-primary focus:bg-white outline-none transition-all font-bold text-gray-700"
                                            value={defRegDate}
                                            onChange={e => setDefRegDate(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div className="flex gap-3 pt-2">
                                    <button
                                        type="button"
                                        onClick={() => setIsRegisterDefinitionModalOpen(false)}
                                        className="flex-1 py-4 bg-gray-100 hover:bg-gray-200 text-gray-600 font-black rounded-2xl transition-all"
                                    >
                                        İptal
                                    </button>
                                    <button
                                        type="submit"
                                        className="flex-[2] py-4 bg-green-600 hover:bg-green-700 text-white font-black rounded-2xl transition-all shadow-lg shadow-green-600/20"
                                    >
                                        Satışı Tamamla
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {isAddFrozenModalOpen && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[90] flex items-center justify-center p-4 animate-in fade-in duration-300">
                    <div className="bg-white rounded-[2.5rem] w-full max-w-sm overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
                        <div className="p-8 pb-4 bg-gray-50/50">
                            <h3 className="text-xl font-black text-gray-900 tracking-tight text-center">DONDURULMUŞ ÜYELER</h3>
                            <p className="text-center text-xs text-gray-400 font-bold mt-1">Eklemek istediğiniz üyeyi seçin</p>
                        </div>

                        <div className="p-8 pt-4">
                            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1 scrollbar-thin">
                                {customers.filter(c => c.isFrozen).length === 0 ? (
                                    <div className="py-10 text-center text-gray-300 text-sm font-medium">Dondurulmuş üye bulunamadı.</div>
                                ) : (
                                    customers.filter(c => c.isFrozen).map(c => (
                                        <button
                                            key={c.id}
                                            onClick={() => handleAddFrozenCustomer(c.id)}
                                            className="w-full text-left px-5 py-4 hover:bg-brand-primary/[0.03] hover:border-brand-primary/20 rounded-2xl border border-gray-100 transition-all font-bold text-gray-700 flex items-center justify-between group"
                                        >
                                            {c.name}
                                            <HiOutlinePlus className="w-4 h-4 text-gray-300 group-hover:text-brand-primary" />
                                        </button>
                                    ))
                                )}
                            </div>
                            <button
                                onClick={() => setIsAddFrozenModalOpen(false)}
                                className="mt-6 w-full py-4 bg-gray-100 hover:bg-gray-200 text-gray-600 font-black rounded-2xl transition-all"
                            >
                                Kapat
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {isModalOpen && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in duration-300">
                    <div className="bg-white rounded-[2.5rem] w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-300 flex flex-col max-h-[95vh]">
                        <div className="p-8 pb-4 flex justify-between items-center bg-gray-50/50">
                            <h3 className="text-2xl font-black text-gray-900 tracking-tight">
                                {editingId ? 'PAKET DÜZENLE' : 'YENİ PAKET'}
                            </h3>
                            <button
                                onClick={() => setIsModalOpen(false)}
                                className="p-2.5 bg-white border border-gray-100 rounded-2xl hover:bg-gray-50 transition-colors shadow-sm"
                            >
                                <HiOutlineXMark className="w-6 h-6 text-gray-400" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-8 space-y-6 overflow-y-auto flex-1">
                            <div className="space-y-4">
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Paket Adı</label>
                                    <input
                                        placeholder="Örn: 4 Seanslık Paket"
                                        className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-brand-primary focus:bg-white outline-none transition-all font-bold text-gray-700"
                                        value={formData.name}
                                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                                        required
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Açıklama</label>
                                    <textarea
                                        placeholder="Paket içeriği hakkında bilgi..."
                                        className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-brand-primary focus:bg-white outline-none transition-all font-bold text-gray-700 min-h-[100px]"
                                        value={formData.description}
                                        onChange={e => setFormData({ ...formData, description: e.target.value })}
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Paket Fiyatı (₺)</label>
                                    <input
                                        placeholder="0"
                                        type="number"
                                        className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-brand-primary focus:bg-white outline-none transition-all font-bold text-gray-700"
                                        value={formData.price}
                                        onChange={e => setFormData({ ...formData, price: e.target.value })}
                                        required
                                    />
                                </div>

                                <div className="space-y-4 p-6 bg-white border border-gray-100 rounded-[2.5rem] shadow-sm">
                                    <div className="flex items-center justify-between mb-2 px-1">
                                        <div className="text-[11px] font-black text-gray-900 uppercase tracking-widest flex items-center gap-2">
                                            <div className="w-1.5 h-4 bg-brand-primary rounded-full" />
                                            Haftalık Program Takvimi
                                        </div>
                                        <HiOutlineCalendarDays className="w-5 h-5 text-brand-primary opacity-50" />
                                    </div>

                                    <div className="flex items-center justify-between mb-4">
                                        <div className="flex items-center gap-4">
                                            <h3 className="text-lg font-bold text-gray-900 capitalize">
                                                {modalCalendarDate.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })}
                                            </h3>
                                            <div className="flex gap-1">
                                                <button type="button" onClick={() => changeModalMonth(-1)} className="p-1.5 hover:bg-gray-100 rounded-lg"><HiOutlineChevronLeft className="w-4 h-4" /></button>
                                                <button type="button" onClick={() => changeModalMonth(1)} className="p-1.5 hover:bg-gray-100 rounded-lg"><HiOutlineChevronRight className="w-4 h-4" /></button>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden text-[10px]">
                                        <div className="grid grid-cols-7 bg-gray-50/50 border-b border-gray-100">
                                            {WEEKDAYS.map(day => (
                                                <div key={day} className="py-3 text-center font-black text-gray-400 uppercase tracking-widest text-[8px]">
                                                    {day}
                                                </div>
                                            ))}
                                        </div>
                                        <div className="grid grid-cols-7 auto-rows-[40px] divide-x divide-y divide-gray-50">
                                            {(() => {
                                                const { days, firstDay } = getDaysInMonth(modalCalendarDate);
                                                const cells = [];
                                                const today = new Date();
                                                today.setHours(0, 0, 0, 0);
                                                for (let i = 0; i < firstDay; i++) {
                                                    cells.push(<div key={`modal-pad-${i}`} className="bg-gray-50/30" />);
                                                }
                                                for (let day = 1; day <= days; day++) {
                                                    const date = new Date(modalCalendarDate.getFullYear(), modalCalendarDate.getMonth(), day);
                                                    const dateStr = date.toLocaleDateString('en-CA');
                                                    const isSelected = !!formData.selectedDates[dateStr];
                                                    const isPast = date < today;

                                                    cells.push(
                                                        <button
                                                            key={`modal-day-${day}`}
                                                            type="button"
                                                            onClick={() => !isPast && handleToggleDate(dateStr)}
                                                            className={`flex items-center justify-center transition-all relative ${isPast ? 'cursor-not-allowed' : ''} ${isSelected ? 'bg-brand-primary/[0.05]' : (!isPast ? 'hover:bg-gray-50' : '')}`}
                                                        >
                                                            <span className={`w-7 h-7 flex items-center justify-center rounded-xl text-[10px] font-black transition-all ${isSelected
                                                                ? 'bg-brand-primary text-white shadow-md shadow-brand-primary/20 scale-110'
                                                                : isPast ? 'text-gray-200' : 'text-gray-500 hover:text-brand-primary'
                                                                }`}>
                                                                {day}
                                                            </span>
                                                            {isSelected && (
                                                                <div className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-brand-primary animate-pulse" />
                                                            )}
                                                        </button>
                                                    );
                                                }
                                                return cells;
                                            })()}
                                        </div>
                                    </div>

                                    <div className="mt-4 space-y-2 max-h-48 overflow-y-auto pr-1">
                                        {Object.keys(formData.selectedDates).sort().map(dateStr => {
                                            const d = new Date(dateStr + 'T00:00:00');
                                            const label = d.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });
                                            return (
                                                <div key={dateStr} className="flex items-center justify-between bg-white p-3 rounded-2xl border border-gray-100 shadow-sm animate-in slide-in-from-top-1 duration-200">
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-2 h-2 rounded-full bg-brand-primary" />
                                                        <span className="text-xs font-black text-gray-700 capitalize">{label}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <HiOutlineClock className="w-4 h-4 text-gray-300" />
                                                        <input
                                                            type="time"
                                                            className="bg-gray-50 border border-gray-100 rounded-xl px-3 py-1.5 text-xs font-black text-brand-primary outline-none focus:ring-2 focus:ring-brand-primary/20"
                                                            value={formData.selectedDates[dateStr].time}
                                                            onChange={e => handleDateTimeChange(dateStr, 'time', e.target.value)}
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => handleToggleDate(dateStr)}
                                                            className="p-1 text-gray-300 hover:text-red-500 transition-colors"
                                                        >
                                                            <HiOutlineXMark className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        {Object.keys(formData.selectedDates).length === 0 && (
                                            <div className="py-4 text-center text-[10px] font-bold text-gray-300 uppercase tracking-widest italic">
                                                Takvimden tarih seçin
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="flex gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="flex-1 py-4 bg-gray-100 hover:bg-gray-200 text-gray-600 font-black rounded-2xl transition-all"
                                >
                                    İptal
                                </button>
                                <button
                                    type="submit"
                                    className="flex-[2] py-4 bg-brand-primary hover:bg-brand-primary-dark text-white font-black rounded-2xl transition-all shadow-lg shadow-brand-primary/20"
                                >
                                    Kaydet
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
