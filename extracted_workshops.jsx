activeTab === 'workshops' && (
                    <div className="space-y-6">
                        {/* Calendar Controls */}
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <h3 className="text-xl font-bold text-gray-900 capitalize">
                                    {currentDate.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })}
                                </h3>
                                <div className="flex gap-1">
                                    <button onClick={() => changeMonth(-1)} className="p-2 hover:bg-gray-100 rounded-lg text-gray-600">
                                        <HiOutlineChevronLeft className="w-5 h-5" />
                                    </button>
                                    <button onClick={() => changeMonth(1)} className="p-2 hover:bg-gray-100 rounded-lg text-gray-600">
                                        <HiOutlineChevronRight className="w-5 h-5" />
                                    </button>
                                </div>
                            </div>
                            <div className="text-sm text-gray-500">
                                Yeni atölye eklemek için güne tıklayın
                            </div>
                        </div>

                        {/* Calendar Grid */}
                        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                            {/* Days Header */}
                            <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-50">
                                {WEEKDAYS.map(day => (
                                    <div key={day} className="py-3 text-center text-xs font-semibold text-gray-500 uppercase">
                                        {day}
                                    </div>
                                ))}
                            </div>

                            {/* Calendar Body */}
                            <div className="grid grid-cols-7 auto-rows-[140px] divide-x divide-gray-200 divide-y">
                                {(() => {
                                    const { days, firstDay } = getDaysInMonth(currentDate);
                                    const cells = [];

                                    // Padding for previous month
                                    for (let i = 0; i < firstDay; i++) {
                                        cells.push(<div key={`pad-${i}`} className="bg-gray-50/50" />);
                                    }

                                    // Days of month
                                    for (let day = 1; day <= days; day++) {
                                        const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
                                        const dayWorkshops = workshops.filter(w =>
                                            w.date.getDate() === day &&
                                            w.date.getMonth() === currentDate.getMonth() &&
                                            w.date.getFullYear() === currentDate.getFullYear()
                                        ).sort((a, b) => a.time.localeCompare(b.time));

                                        cells.push(
                                            <div
                                                key={day}
                                                onClick={() => handleDateClick(day)}
                                                className="p-2 hover:bg-gray-50 transition-colors cursor-pointer group relative overflow-y-auto custom-scrollbar"
                                            >
                                                <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-sm font-medium mb-1 ${new Date().getDate() === day &&
                                                    new Date().getMonth() === currentDate.getMonth() &&
                                                    new Date().getFullYear() === currentDate.getFullYear()
                                                    ? 'bg-brand-primary text-white shadow-sm'
                                                    : 'text-gray-700 group-hover:bg-white'
                                                    }`}>
                                                    {day}
                                                </span>

                                                <div className="space-y-1">
                                                    {dayWorkshops.map(workshop => (
                                                        <div
                                                            key={workshop.id}
                                                            onClick={(e) => handleEditWorkshop(workshop, e)}
                                                            className={`px-2 py-1 rounded-md text-xs font-medium border flex items-center justify-between gap-1 cursor-pointer hover:scale-105 transition-transform ${workshop.type === 'coffee' ? 'bg-amber-50 text-amber-700 border-amber-100' :
                                                                workshop.type === 'art' ? 'bg-purple-50 text-purple-700 border-purple-100' :
                                                                    'bg-blue-50 text-blue-700 border-blue-100'
                                                                }`}
                                                        >
                                                            <span className="truncate">{workshop.time} {workshop.title}</span>
                                                            <div className="flex items-center gap-1">
                                                                <div
                                                                    className="bg-white/50 rounded-sm p-0.5 hover:bg-white transition-colors"
                                                                    title="Yoklama Al"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        handleEditWorkshop(workshop, e, 'users');
                                                                    }}
                                                                >
                                                                    <HiOutlineUserGroup className="w-3 h-3" />
                                                                </div>
                                                                <div className="bg-white/50 rounded-sm p-0.5" title="Düzenle">
                                                                    <HiOutlinePencilSquare className="w-3 h-3" />
                                                                </div>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>

                                                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 pointer-events-none">
                                                    <div className="bg-white/90 backdrop-blur-sm p-2 rounded-full shadow-sm text-brand-primary">
                                                        <HiOutlinePlus className="w-5 h-5" />
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    }
                                    return cells;
                                })()}
                            </div>
                        </div>
                    </div>
                )
            }

            


import React, { useState, useEffect } from 'react';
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
    HiOutlineCube, // For define workshop icon
    HiOutlineUserPlus,
    HiOutlinePause,
    HiOutlineUserGroup,
    HiOutlineClipboardDocumentCheck
} from "react-icons/hi2";
import {
    productsAPI,
    workshopsAPI,
    customersAPI,
    stocksAPI,
    categoriesAPI,
    workshopDefinitionsAPI, // Import new API
    type Product,
    type Workshop,
    type Customer,
    type Stock,
    type Category
} from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';

const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
// Map UI weekdays to DB weekdays (1=Mon, ..., 7=Sun)
const WEEKDAY_MAP: Record<string, number> = {
    'Pzt': 1, 'Sal': 2, 'Çar': 3, 'Per': 4, 'Cum': 5, 'Cmt': 6, 'Paz': 7
};

export default function ContentPage() {
    const { showToast } = useToast();
    const { showConfirm, showAlert } = useConfirm();
    const [activeTab, setActiveTab] = useState<'menu' | 'workshops' | 'workshopList' | 'urunler'>('menu');
    // ... existing state ...
    const [selectedCategory, setSelectedCategory] = useState('Tümü');
    const [searchQuery, setSearchQuery] = useState('');
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isAddCategoryModalOpen, setIsAddCategoryModalOpen] = useState(false);
    const [isBulkUploadModalOpen, setIsBulkUploadModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<any>(null);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState<any>(null);
    const [newCategoryName, setNewCategoryName] = useState('');
    const [newCategoryType, setNewCategoryType] = useState<'menu' | 'urunler'>('urunler');
    const [loading, setLoading] = useState(true);
    const [menuItems, setMenuItems] = useState<Product[]>([]);
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [stocks, setStocks] = useState<Stock[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [lowStockItems, setLowStockItems] = useState<Stock[]>([]);

    // Workshop State
    const [currentDate, setCurrentDate] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState<Date | null>(null);
    const [isWorkshopModalOpen, setIsWorkshopModalOpen] = useState(false);
    const [activeWorkshopTab, setActiveWorkshopTab] = useState<'info' | 'users'>('info');
    const [workshops, setWorkshops] = useState<any[]>([]);
    const [editingWorkshop, setEditingWorkshop] = useState<any>(null);
    const [registrations, setRegistrations] = useState<any[]>([]);

    // Monthly Workshop Definition State
    const [isDefineWorkshopModalOpen, setIsDefineWorkshopModalOpen] = useState(false);
    const [workshopDefinitions, setWorkshopDefinitions] = useState<any[]>([]);
    const [newDefinition, setNewDefinition] = useState({
        name: '',
        description: '',
        price: '',
        image: '',
        schedules: [] as { dayOfWeek: number, time: string, endTime: string }[]
    });
    // Helper to manage schedule selection in modal
    const [scheduleSelection, setScheduleSelection] = useState<Record<number, { selected: boolean, time: string, endTime: string }>>({
        1: { selected: false, time: '19:00', endTime: '21:00' },
        2: { selected: false, time: '19:00', endTime: '21:00' },
        3: { selected: false, time: '19:00', endTime: '21:00' },
        4: { selected: false, time: '19:00', endTime: '21:00' },
        5: { selected: false, time: '19:00', endTime: '21:00' },
        6: { selected: false, time: '11:00', endTime: '13:00' },
        7: { selected: false, time: '11:00', endTime: '13:00' }
    });

    // Registration to Definition State
    const [isRegisterDefinitionModalOpen, setIsRegisterDefinitionModalOpen] = useState(false);
    const [selectedDefinitionForRegistration, setSelectedDefinitionForRegistration] = useState<any>(null);
    const [defRegSearchQuery, setDefRegSearchQuery] = useState('');
    const [defRegSelectedUser, setDefRegSelectedUser] = useState<any>(null);
    const [defRegDate, setDefRegDate] = useState(new Date().toISOString().split('T')[0]);

    // Workshop List Filters
    const [workshopSearchQuery, setWorkshopSearchQuery] = useState('');
    const [workshopStartDate, setWorkshopStartDate] = useState('');
    const [workshopEndDate, setWorkshopEndDate] = useState('');
    const [workshopTypeFilter, setWorkshopTypeFilter] = useState<string>('all');
    const [workshopStatusFilter, setWorkshopStatusFilter] = useState<'all' | 'active' | 'passive'>('all');
    const [workshopConditionFilter, setWorkshopConditionFilter] = useState<'all' | 'full' | 'available'>('all');
    const [showPastWorkshops, setShowPastWorkshops] = useState(false);
    const [workshopCategoryTab, setWorkshopCategoryTab] = useState<'monthly' | 'special'>('monthly');
    const [isAddParticipantModalOpen, setIsAddParticipantModalOpen] = useState(false);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const [newParticipant, setNewParticipant] = useState({ name: '', email: '', phone: '', count: 1 });

    // Workshop Participant Management States
    const [selectedRegistrationIds, setSelectedRegistrationIds] = useState<Set<number>>(new Set());
    const [isUserSelectionModalOpen, setIsUserSelectionModalOpen] = useState(false);
    const [selectedCustomerIds, setSelectedCustomerIds] = useState<Set<string>>(new Set());
    const [userSearchQuery, setUserSearchQuery] = useState('');
    const [multiParticipants, setMultiParticipants] = useState<any[]>([{ name: '', phone: '', email: '' }]);
    // CRM Frozen Customer Logic
    const [isAddFrozenModalOpen, setIsAddFrozenModalOpen] = useState(false);
    const [frozenCustomers, setFrozenCustomers] = useState<any[]>([]);

    // ... existing useEffects ...
    useEffect(() => {
        if (!isWorkshopModalOpen) setConfirmingDelete(false);
    }, [isWorkshopModalOpen]);

    // Load data on mount
    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const [productsData, workshopsData, customersData, stocksData, categoriesData, definitionsData] = await Promise.all([
                productsAPI.getAll(),
                workshopsAPI.getAll(),
                customersAPI.getAll(),
                stocksAPI.getAll(),
                categoriesAPI.getAll().catch(() => []),
                workshopDefinitionsAPI.getAll().catch(() => [])
            ]);
            setMenuItems(productsData);
            setCategories(categoriesData);
            setWorkshops(workshopsData.map(w => ({
                ...w,
                date: new Date(w.date),
                instructor: 'Staff',
                registeredUserIds: []
            })));
            setCustomers(customersData);
            setStocks(stocksData);
            setLowStockItems(stocksData.filter(s => s.stock <= s.minStock));
            setWorkshopDefinitions(definitionsData);
        } catch (error) {
            console.error('Failed to load data:', error);
        } finally {
            setLoading(false);
        }
    };

    // ... existing handlers ...

    const handleSaveDefinition = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            // Transform scheduleSelection to array
            const schedules = Object.entries(scheduleSelection)
                .filter(([_, val]) => val.selected)
                .map(([day, val]) => ({
                    dayOfWeek: parseInt(day),
                    time: val.time,
                    endTime: val.endTime
                }));

            if (schedules.length === 0) {
                showAlert('Lütfen en az bir gün seçiniz.', 'warning');
                return;
            }

            await workshopDefinitionsAPI.create({
                name: newDefinition.name,
                description: newDefinition.description,
                price: parseFloat(newDefinition.price),
                image: newDefinition.image || 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800',
                schedules
            });

            showToast('Aylık atölye tanımlandı ve takvime eklendi.', 'success');
            setIsDefineWorkshopModalOpen(false);
            setNewDefinition({ name: '', description: '', price: '', image: '', schedules: [] });
            // Reset schedules
            setScheduleSelection({
                1: { selected: false, time: '19:00', endTime: '21:00' },
                2: { selected: false, time: '19:00', endTime: '21:00' },
                3: { selected: false, time: '19:00', endTime: '21:00' },
                4: { selected: false, time: '19:00', endTime: '21:00' },
                5: { selected: false, time: '19:00', endTime: '21:00' },
                6: { selected: false, time: '11:00', endTime: '13:00' },
                7: { selected: false, time: '11:00', endTime: '13:00' }
            });
            await loadData(); // Reload everything
        } catch (error) {
            showAlert('Tanımlama başarısız: ' + (error as Error).message, 'error');
        }
    };

    const toggleScheduleDay = (day: number) => {
        setScheduleSelection(prev => ({
            ...prev,
            [day]: { ...prev[day], selected: !prev[day].selected }
        }));
    };

    const updateScheduleTime = (day: number, field: 'time' | 'endTime', value: string) => {
        setScheduleSelection(prev => ({
            ...prev,
            [day]: { ...prev[day], [field]: value }
        }));
    };

    const handleDeleteDefinition = async (id: string) => {
        showConfirm('Bu atölye paketini ve gelecekteki tüm planlanmış oturumlarını silmek istediğinize emin misiniz?', async () => {
            try {
                await workshopDefinitionsAPI.delete(id);
                showToast('Paket silindi', 'success');
                await loadData();
            } catch (error) {
                showAlert('Silme işlemi başarısız: ' + (error as Error).message, 'error');
            }
        });
    };

    // ... rest of the component ... 

    // Insert Define Button in Toolbar
    // We need to verify where to insert this. Assuming it's in the button group around line 750.
    // I will replace the existing return statement with one that includes the new modal and button. 
    // BUT this file is huge (2300 lines). replacing entire logic is risky.
    // I will try to target specific blocks. 

    // Actually, I can replace the `activeTab === 'menu'` block and just add the button there?
    // The previous view_file showed lines 1-800.
    // The render logic starts around line 643.

    const handleOpenDefinitionRegistration = (def: any) => {
        setSelectedDefinitionForRegistration(def);
        setDefRegSearchQuery('');
        setDefRegSelectedUser(null);
        setDefRegDate(new Date().toISOString().split('T')[0]);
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
                new Date(defRegDate).toISOString()
            );

            showToast('Paket satışı ve token oluşturma başarılı', 'success');
            setIsRegisterDefinitionModalOpen(false);
            // Reload data
            loadData();
        } catch (error) {
            console.error(error);
            showAlert('Kayıt başarısız oldu.', 'error');
        }
    };

    const [newWorkshop, setNewWorkshop] = useState({
        title: '',
        date: '',
        time: '',
        capacity: '',
        price: '',
        description: '',
        image: '',
        type: 'standard',
        status: 'active',
        frequency: 'once'
    });

    // New Item Form State
    const [newItem, setNewItem] = useState({
        name: '',
        category: 'Kahve',
        price: '',
        description: '',
        image: '',
        stockId: ''
    });

    // Calendar Helpers
    const getDaysInMonth = (date: Date) => {
        const year = date.getFullYear();
        const month = date.getMonth();
        const days = new Date(year, month + 1, 0).getDate();
        const firstDay = new Date(year, month, 1).getDay(); // 0 = Sun, 1 = Mon...

        // Adjust for Monday start (Turkish system)
        // Global: 0(Sun) 1(Mon) 2(Tue) ... 6(Sat)
        // Target: 0(Mon) 1(Tue) ... 6(Sun)
        const adjustedFirstDay = firstDay === 0 ? 6 : firstDay - 1;

        return { days, firstDay: adjustedFirstDay };
    };

    const changeMonth = (offset: number) => {
        const newDate = new Date(currentDate.setMonth(currentDate.getMonth() + offset));
        setCurrentDate(new Date(newDate));
    };

    const handleDateClick = (day: number) => {
        const clickedDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
        setSelectedDate(clickedDate);
        // Set default date string for input (YYYY-MM-DD)
        const dateStr = clickedDate.toLocaleDateString('en-CA'); // en-CA gives YYYY-MM-DD
        setNewWorkshop(prev => ({ ...prev, date: dateStr }));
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

    const handleDeleteWorkshop = async (id?: string, skipConfirm = false) => {
        const targetId = typeof id === 'string' ? id : editingWorkshop?.id;
        console.log('handleDeleteWorkshop called with id:', id, 'targetId:', targetId, 'editingWorkshop:', editingWorkshop);

        if (!targetId) {
            console.error('No target ID for delete');
            showAlert('Silinecek atölye bulunamadı.', 'error');
            return;
        }

        if (!skipConfirm) {
            showConfirm('Bu atölyeyi silmek istediğinize emin misiniz?', async () => {
                try {
                    console.log('Sending delete request for:', targetId);
                    await workshopsAPI.delete(targetId);
                    showToast('Atölye silindi', 'success');

                    // Reload data
                    const workshopsData = await workshopsAPI.getAll();
                    setWorkshops(workshopsData.map(w => ({
                        ...w,
                        date: new Date(w.date),
                        instructor: 'Staff',
                        registeredUserIds: []
                    })));

                    setIsWorkshopModalOpen(false);
                    setEditingWorkshop(null);
                } catch (error) {
                    showAlert('Atölye silinemedi: ' + (error as Error).message, 'error');
                }
            });
            return;
        }

        try {
            console.log('Sending delete request for:', targetId);
            await workshopsAPI.delete(targetId);
            showToast('Atölye silindi', 'success');

            // Reload data
            const workshopsData = await workshopsAPI.getAll();
            setWorkshops(workshopsData.map(w => ({
                ...w,
                date: new Date(w.date),
                instructor: 'Staff',
                registeredUserIds: []
            })));

            setIsWorkshopModalOpen(false);
            setEditingWorkshop(null);
        } catch (error) {
            showAlert('Atölye silinemedi: ' + (error as Error).message, 'error');
        }
    };

    // Load registrations when tab changes
    useEffect(() => {
        if (activeWorkshopTab === 'users' && editingWorkshop) {
            loadRegistrations(editingWorkshop.id);
        }
    }, [activeWorkshopTab, editingWorkshop]);

    const loadRegistrations = async (workshopId: string) => {
        try {
            const data = await workshopsAPI.getRegistrations(workshopId);
            setRegistrations(data);
            setSelectedRegistrationIds(new Set()); // Clear selection on load
        } catch (error) {
            console.error('Failed to load registrations', error);
        }
    };

    const handleRemoveRegistration = async (regId: number) => {
        if (!editingWorkshop) return;
        showConfirm('Katılımcıyı kaldırmak istediğinize emin misiniz?', async () => {
            try {
                await workshopsAPI.deleteRegistration(editingWorkshop.id, regId);
                await loadRegistrations(editingWorkshop.id);
                // Refresh counts
                const workshopsData = await workshopsAPI.getAll();
                setWorkshops(workshopsData.map(w => ({
                    ...w,
                    date: new Date(w.date),
                    instructor: 'Staff',
                    registeredUserIds: []
                })));
                showToast('Katılımcı kaldırıldı', 'success');
            } catch (error) {
                showAlert('Kaldırma işlemi başarısız: ' + (error as Error).message, 'error');
            }
        });
    };

    const handleBulkRemoveRegistrations = async () => {
        if (!editingWorkshop || selectedRegistrationIds.size === 0) return;
        showConfirm(`${selectedRegistrationIds.size} kullanıcıyı kaldırmak istediğinize emin misiniz?`, async () => {
            try {
                await workshopsAPI.bulkDeleteRegistrations(editingWorkshop.id, Array.from(selectedRegistrationIds));
                await loadRegistrations(editingWorkshop.id);
                setSelectedRegistrationIds(new Set());
                // Refresh counts
                const workshopsData = await workshopsAPI.getAll();
                setWorkshops(workshopsData.map(w => ({
                    ...w,
                    date: new Date(w.date),
                    instructor: 'Staff',
                    registeredUserIds: []
                })));
                showToast('Seçilen kullanıcılar kaldırıldı.', 'success');
            } catch (error) {
                showAlert('Toplu kaldırma işlemi başarısız: ' + (error as Error).message, 'error');
            }
        });
    };

    const toggleRegistrationSelection = (regId: number) => {
        const newSet = new Set(selectedRegistrationIds);
        if (newSet.has(regId)) newSet.delete(regId);
        else newSet.add(regId);
        setSelectedRegistrationIds(newSet);
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, fieldName: string = 'image') => {
        const file = e.target.files?.[0];
        if (!file) return;

        const formData = new FormData();
        formData.append('image', file);

        try {
            const response = await fetch('/api/upload', {
                method: 'POST',
                body: formData
            });

            if (!response.ok) throw new Error('Upload failed');

            const data = await response.json();

            if (activeTab === 'menu') {
                if (isEditModalOpen && editingItem) {
                    setEditingItem((prev: any) => ({ ...prev, [fieldName]: data.url }));
                } else if (isAddModalOpen) {
                    setNewItem((prev: any) => ({ ...prev, [fieldName]: data.url }));
                }
            } else if (isWorkshopModalOpen) {
                if (editingWorkshop) {
                    // Direct update not supported in this simplistic handler for workshop, specialized below
                    setNewWorkshop((prev: any) => ({ ...prev, [fieldName]: data.url }));
                } else {
                    setNewWorkshop((prev: any) => ({ ...prev, [fieldName]: data.url }));
                }
            }
        } catch (error) {
            console.error('Upload error:', error);
            showAlert('Fotoğraf yüklenemedi: ' + (error as Error).message, 'error');
        }
    };

    const handleRegistrationUpdate = async (regId: number, field: string, value: any) => {
        try {
            await workshopsAPI.updateRegistration(editingWorkshop.id, regId, { [field]: value });
            // Optimistic update
            setRegistrations(prev => prev.map(r => r.id === regId ? { ...r, [field]: value } : r));
            showToast('Katılım bilgisi güncellendi', 'success');
        } catch (error) {
            console.error('Failed to update registration', error);
            showAlert('Güncelleme başarısız', 'error');
        }
    };


    const handleSaveWorkshop = async (e: React.FormEvent) => {
        e.preventDefault();

        try {
            if (editingWorkshop) {
                // Update existing workshop
                await workshopsAPI.update(editingWorkshop.id, {
                    title: newWorkshop.title,
                    date: new Date(newWorkshop.date).toISOString(),
                    time: newWorkshop.time,
                    capacity: parseInt(newWorkshop.capacity),
                    price: parseFloat(newWorkshop.price),
                    description: newWorkshop.description,
                    image: newWorkshop.image,
                    type: newWorkshop.type,
                    status: newWorkshop.status
                });
                showToast('Atölye güncellendi: ' + newWorkshop.title, 'success');
            } else {
                // Create new workshop(s)
                const baseDate = new Date(newWorkshop.date || selectedDate || new Date());

                // Monthly Workshop Logic: Force 4 weeks (1 month)
                let finalFrequency = newWorkshop.frequency || 'once';
                if (newWorkshop.type === 'monthly') {
                    finalFrequency = 'weekly';
                }

                const frequencies: Record<string, number> = {
                    'once': 1,
                    'weekly': newWorkshop.type === 'monthly' ? 4 : 3, // 4 sessions for monthly package
                    'biweekly': 3,
                    'triweekly': 3
                };
                const intervals: Record<string, number> = {
                    'once': 0,
                    'weekly': 7,
                    'biweekly': 14,
                    'triweekly': 21
                };

                const count = frequencies[finalFrequency] || 1;
                const interval = intervals[finalFrequency] || 0;

                // Generate Group ID for recurring/monthly workshops
                const groupId = count > 1 ? `grp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}` : undefined;

                for (let i = 0; i < count; i++) {
                    const repeatDate = new Date(baseDate);
                    repeatDate.setDate(baseDate.getDate() + (i * interval));

                    await workshopsAPI.create({
                        title: newWorkshop.title,
                        date: repeatDate.toISOString(),
                        time: newWorkshop.time,
                        capacity: parseInt(newWorkshop.capacity),
                        price: parseFloat(newWorkshop.price),
                        description: newWorkshop.description,
                        enrolled: 0,
                        status: newWorkshop.status || 'active',
                        type: newWorkshop.type,
                        image: newWorkshop.image || 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800',
                        groupId
                    });
                }

                if (count > 1) {
                    showToast(`${count} adet atölye başarıyla oluşturuldu.`, 'success');
                } else {
                    showToast('Yeni atölye oluşturuldu: ' + newWorkshop.title, 'success');
                }
            }

            // Reload data
            const workshopsData = await workshopsAPI.getAll();
            setWorkshops(workshopsData.map(w => ({
                ...w,
                date: new Date(w.date),
                instructor: 'Staff',
                registeredUserIds: []
            })));

            setIsWorkshopModalOpen(false);
            setEditingWorkshop(null);
            setNewWorkshop({ title: '', date: '', time: '', capacity: '', price: '', description: '', image: '', type: 'standard', status: 'active', frequency: 'once' });

        } catch (error) {
            showAlert('İşlem başarısız: ' + (error as Error).message, 'error');
        }
    };

    const handleAddParticipant = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingWorkshop) return;

        try {
            // Add ALL participants in multiParticipants array
            for (const participant of multiParticipants) {
                if (!participant.name || !participant.phone) continue;
                await workshopsAPI.register(editingWorkshop.id, {
                    userId: participant.email || `manual-${Date.now()}-${Math.random()}`,
                    userName: participant.name,
                    phone: participant.phone,
                    email: participant.email,
                    guestCount: 1,
                    guestNames: [participant.name],
                    overrideTokenCheck: true
                });
            }

            showToast('Katılımcılar başarıyla eklendi.', 'success');
            setIsAddParticipantModalOpen(false);
            setMultiParticipants([{ name: '', phone: '', email: '' }]);

            if (editingWorkshop) {
                loadRegistrations(editingWorkshop.id);
                const workshopsData = await workshopsAPI.getAll();
                setWorkshops(workshopsData.map(w => ({
                    ...w,
                    date: new Date(w.date),
                    instructor: 'Staff',
                    registeredUserIds: []
                })));
            }
        } catch (error) {
            showAlert('Katılımcı eklenemedi: ' + (error as Error).message, 'error');
        }
    };

    const handleAddExistingCustomers = async () => {
        if (!editingWorkshop || selectedCustomerIds.size === 0) return;

        try {
            const customersToAdd = customers.filter(c => selectedCustomerIds.has(c.id));
            for (const customer of customersToAdd) {
                await workshopsAPI.register(editingWorkshop.id, {
                    userId: customer.id,
                    userName: customer.name,
                    phone: customer.phone || '',
                    email: customer.email,
                    guestCount: 1,
                    guestNames: [customer.name],
                    overrideTokenCheck: true
                });
            }

            showToast(`${selectedCustomerIds.size} katılımcı eklendi.`, 'success');
            setSelectedCustomerIds(new Set());
            setIsUserSelectionModalOpen(false);
            loadRegistrations(editingWorkshop.id);

            const workshopsData = await workshopsAPI.getAll();
            setWorkshops(workshopsData.map(w => ({
                ...w,
                date: new Date(w.date),
                instructor: 'Staff',
                registeredUserIds: []
            })));
        } catch (error) {
            showAlert('Ekleme işlemi başarısız: ' + (error as Error).message, 'error');
        }
    };

    // CRM Attendance & Frozen Logic
    const handleMarkAttendance = async (registrationId: number, attended: boolean) => {
        if (!editingWorkshop) return;
        try {
            const res = await workshopsAPI.markAttendance(editingWorkshop.id, registrationId, attended);
            if (res.success) {
                // Update local state
                setRegistrations(prev => prev.map(r => r.id === registrationId ? { ...r, attended } : r));
                toast.success(attended ? 'Katılım işaretlendi & hak düşüldü' : 'Katılım kaldırıldı & hak iade edildi');
            }
        } catch (error) {
            console.error(error);
            toast.error('Katılım güncellenemedi');
        }
    };

    const handleAddFrozenCustomer = async (customerId: string) => {
        if (!editingWorkshop) return;
        try {
            const res = await workshopsAPI.addFrozenCustomer(editingWorkshop.id, customerId);
            if (res.success) {
                toast.success('Dondurulmuş üye eklendi ve aktif edildi');
                setIsAddFrozenModalOpen(false);
                // Refresh registrations
                const updatedRegs = await workshopsAPI.getRegistrations(editingWorkshop.id);
                setRegistrations(updatedRegs);
            }
        } catch (error) {
            console.error(error);
            toast.error('Dondurulmuş üye eklenemedi (Hak bulunamadı?)');
        }
    };

    const toggleCustomerSelection = (customerId: string) => {
        const newSet = new Set(selectedCustomerIds);
        if (newSet.has(customerId)) newSet.delete(customerId);
        else newSet.add(customerId);
        setSelectedCustomerIds(newSet);
    };

    const handleEditWorkshop = (workshop: any, e: React.MouseEvent, initialTab: 'info' | 'users' = 'info') => {
        e.stopPropagation();
        setEditingWorkshop(workshop);
        setNewWorkshop({
            title: workshop.title,
            date: workshop.date instanceof Date ? workshop.date.toLocaleDateString('en-CA') : new Date(workshop.date).toLocaleDateString('en-CA'),
            time: workshop.time,
            capacity: workshop.capacity.toString(),
            price: workshop.price ? workshop.price.toString() : '',
            description: workshop.description || '',
            image: workshop.image || '',
            type: workshop.type === 'workshop' ? 'standard' : workshop.type || 'standard',
            status: workshop.status || 'active',
            frequency: 'once'
        });
        setActiveWorkshopTab(initialTab);
        setIsWorkshopModalOpen(true);
    };

    // Unique Categories
    const menuCategories = categories.filter(c => c.type === 'menu').map(c => c.name.toLowerCase());
    const activeProducts = menuItems.filter(item => {
        const isCafeCategory = menuCategories.includes(item.category.toLowerCase());
        return activeTab === 'urunler' ? !isCafeCategory : isCafeCategory;
    });

    const displayCategories = ['Tümü', ...categories.filter(c => activeTab === 'urunler' ? c.type !== 'menu' : c.type === 'menu').map(c => c.name)];
    // Fallback logic for item form to default select to a valid category in that tab
    const availableCategories = categories.filter(c => activeTab === 'urunler' ? c.type !== 'menu' : c.type === 'menu').map(c => c.name);

    const handleAddItem = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await productsAPI.create({
                name: newItem.name,
                category: newItem.category,
                price: parseFloat(newItem.price),
                description: newItem.description,
                image: newItem.image || 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=400',
                stockId: newItem.stockId || undefined
            });
            await loadData();
            setIsAddModalOpen(false);
            setNewItem({ name: '', category: 'Kahve', price: '', description: '', image: '', stockId: '' });
            showToast('Ürün başarıyla eklendi', 'success');

        } catch (error) {
            showAlert('Ürün eklenemedi: ' + (error as Error).message, 'error');
        }
    };

    const handleAddCategory = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await categoriesAPI.create(newCategoryName, newCategoryType);
            await loadData(); // Refresh list

            // Fix: Automatically select the newly created category in the Add/Edit Product Modals
            setNewItem(prev => ({ ...prev, category: newCategoryName }));
            if (editingItem) {
                setEditingItem({ ...editingItem, category: newCategoryName });
            }

            setIsAddCategoryModalOpen(false);
            setNewCategoryName('');
            setNewCategoryType('urunler');
            showToast('Kategori eklendi', 'success');

        } catch (error) {
            showAlert('Kategori eklenemedi: ' + (error as Error).message, 'error');
        }
    };

    const handleBulkUpload = () => {
        setIsBulkUploadModalOpen(false);
        showToast('Dosya yükleme işlemi başlatıldı.', 'info');
    };

    const handleEditClick = (item: any) => {
        setEditingItem({ ...item });
        setIsEditModalOpen(true);
    };

    const handleUpdateItem = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await productsAPI.update(editingItem.id, {
                name: editingItem.name,
                category: editingItem.category,
                price: parseFloat(editingItem.price),
                image: editingItem.image,
                stockId: editingItem.stockId || null
            });
            await loadData();
            setIsEditModalOpen(false);
            setEditingItem(null);
            showToast('Ürün güncellendi', 'success');

        } catch (error) {
            showAlert('Ürün güncellenemedi: ' + (error as Error).message, 'error');
        }
    };

    const handleDeleteClick = (item: any) => {
        setItemToDelete(item);
        setIsDeleteModalOpen(true);
    };

    const handleConfirmDelete = async () => {
        try {
            await productsAPI.delete(itemToDelete.id);
            await loadData();
            setIsDeleteModalOpen(false);
            setItemToDelete(null);
            showToast('Ürün silindi', 'success');

        } catch (error) {
            showAlert('Ürün silinemedi: ' + (error as Error).message, 'error');
        }
    };

    // Filtered Items
    const filteredItems = activeProducts.filter(item => {
        const matchesCategory = selectedCategory === 'Tümü' || item.category === selectedCategory;
        const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesCategory && matchesSearch;
    });

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary"></div>
            </div>
        );
    }

    // Helper to check stock status
    const getStockStatus = (item: any) => {
        if (!item.stockId) return 'active';
        const stock = stocks.find(s => s.id === item.stockId);
        if (!stock) return 'active'; // or 'unknown'
        return stock.stock > 0 ? 'active' : 'out_of_stock';
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800">İÇERİK & ATÖLYE YÖNETİCİSİ</h2>
                    <p className="text-gray-500 text-sm">Menü öğelerini ve atölye programlarını yönetin</p>
                </div>
            </div>

            {/* Tabs */}
            <div className="border-b border-gray-200">
                <div className="flex gap-6">
                    <button
                        onClick={() => { setActiveTab('menu'); setSelectedCategory('Tümü'); }}
                        className={`py-4 text-sm font-medium border-b-2 transition-colors ${activeTab === 'menu'
                            ? 'border-brand-primary text-brand-primary'
                            : 'border-transparent text-gray-500 hover:text-gray-700'
                            }`}
                    >
                        Menü Editörü
                    </button>
                    <button
                        onClick={() => { setActiveTab('urunler'); setSelectedCategory('Tümü'); }}
                        className={`py-4 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${activeTab === 'urunler'
                            ? 'border-brand-primary text-brand-primary'
                            : 'border-transparent text-gray-500 hover:text-gray-700'
                            }`}
                    >
                        <HiOutlineCube className="w-4 h-4" />
                        Ürünler
                    </button>
                    <button
                        onClick={() => setActiveTab('workshops')}
                        className={`py-4 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${activeTab === 'workshops'
                            ? 'border-brand-primary text-brand-primary'
                            : 'border-transparent text-gray-500 hover:text-gray-700'
                            }`}
                    >
                        <HiOutlineCalendarDays className="w-4 h-4" />
                        Atölye Takvimi
                    </button>
                    <button
                        onClick={() => setActiveTab('workshopList')}
                        className={`py-4 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${activeTab === 'workshopList'
                            ? 'border-brand-primary text-brand-primary'
                            : 'border-transparent text-gray-500 hover:text-gray-700'
                            }`}
                    >
                        <HiOutlineListBullet className="w-4 h-4" />
                        Atölye Takip Listesi
                    </button>
                </div>
            </div>

            {(activeTab === 'menu' || activeTab === 'urunler') && (
                <div className="space-y-6">
                    {/* Low Stock Alert */}
                    {lowStockItems.length > 0 && (
                        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 flex items-start gap-3">
                            <div className="bg-yellow-100 p-2 rounded-full text-yellow-600 shrink-0">
                                <HiOutlineExclamationTriangle className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-sm font-bold text-yellow-800 mb-1">Düşük Stok Uyarısı</h3>
                                <p className="text-sm text-yellow-700 mb-2">
                                    Aşağıdaki ürünlerin stok seviyesi kritiktir:
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    {lowStockItems.map(item => (
                                        <span key={item.id} className="inline-flex items-center px-2 py-1 rounded-md bg-yellow-100 text-yellow-700 text-xs font-medium border border-yellow-200">
                                            {item.name} ({item.stock} {item.unit})
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Toolbar and Filters */}
                    <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                        <div className="flex gap-2 overflow-x-auto pb-2 lg:pb-0 no-scrollbar w-full lg:w-auto">
                            {displayCategories.map(category => (
                                <button
                                    key={category}
                                    onClick={() => setSelectedCategory(category)}
                                    className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${selectedCategory === category
                                        ? 'bg-brand-primary text-white shadow-md shadow-brand-primary/20'
                                        : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                                        }`}
                                >
                                    {category}
                                </button>
                            ))}
                        </div>

                        <div className="flex items-center gap-3 w-full lg:w-auto">
                            <div className="relative flex-1 lg:flex-none">
                                <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                                <input
                                    type="text"
                                    placeholder="Ürün ara..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="pl-9 pr-4 py-2 w-full lg:w-64 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary"
                                />
                            </div>
                            <button
                                onClick={() => {
                                    setNewItem({ name: '', category: availableCategories.length > 0 ? availableCategories[0] : '', price: '', description: '', image: '', stockId: '' });
                                    setIsAddModalOpen(true);
                                }}
                                className="px-4 py-2 bg-brand-primary text-white rounded-lg text-sm font-medium hover:bg-brand-primary/90 transition-colors shadow-sm flex items-center gap-2 whitespace-nowrap"
                            >
                                <HiOutlinePlus className="w-4 h-4" />
                                <span className="hidden sm:inline">Öge Ekle</span>
                            </button>
                            <button
                                onClick={() => setIsAddCategoryModalOpen(true)}
                                className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors flex items-center gap-2 whitespace-nowrap"
                            >
                                <HiOutlinePlus className="w-4 h-4" />
                                <span className="hidden sm:inline">Kategori Ekle</span>
                            </button>
                            <button
                                onClick={() => setIsBulkUploadModalOpen(true)}
                                className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors flex items-center gap-2 whitespace-nowrap"
                            >
                                <HiOutlineArrowUpTray className="w-4 h-4" />
                                <span className="hidden sm:inline">Toplu İçerik Yükle</span>
                            </button>
                        </div>
                    </div>

                    {/* Unified Menu Table */}
                    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                        <table className="w-full text-sm text-left">
                            <thead className="text-xs text-gray-500 uppercase bg-gray-50 border-b border-gray-100">
                                <tr>
                                    <th className="px-6 py-4 font-semibold">Ürün</th>
                                    <th className="px-6 py-4 font-semibold">Kategori</th>
                                    <th className="px-6 py-4 font-semibold">Fiyat</th>
                                    <th className="px-6 py-4 font-semibold">Durum</th>
                                    <th className="px-6 py-4 font-semibold text-right">İşlemler</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {filteredItems.length > 0 ? (
                                    filteredItems.map(item => (
                                        <tr key={item.id} className="hover:bg-gray-50/50 transition-colors group">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-4">
                                                    <img
                                                        src={item.image}
                                                        alt={item.name}
                                                        className="w-10 h-10 rounded-lg object-cover shadow-sm bg-gray-100"
                                                    />
                                                    <div>
                                                        <div className="font-medium text-gray-900">{item.name}</div>
                                                        <div className="text-xs text-gray-500">#{item.id}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col">
                                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800 w-fit mb-1">
                                                        {item.category}
                                                    </span>
                                                    {item.stockId && (
                                                        <span className="text-[10px] text-gray-400 font-mono">
                                                            🔗 {stocks.find(s => s.id === item.stockId)?.name || 'Bilinmeyen Stok'}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 font-medium text-gray-900">
                                                ₺{item.price}
                                            </td>
                                            <td className="px-6 py-4">
                                                {getStockStatus(item) === 'active' ? (
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-700">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-green-600"></span>
                                                        Aktif
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-red-600"></span>
                                                        Tükendi
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <button
                                                        onClick={() => handleEditClick(item)}
                                                        className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                                        title="Düzenle"
                                                    >
                                                        <HiOutlinePencilSquare className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDeleteClick(item)}
                                                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                        title="Sil"
                                                    >
                                                        <HiOutlineTrash className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                                            Arama kriterlerinize uygun ürün bulunamadı.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )
            }

            {
                activeTab === 'workshops' && (
                    <div className="space-y-6">
                        {/* Calendar Controls */}
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <h3 className="text-xl font-bold text-gray-900 capitalize">
                                    {currentDate.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })}
                                </h3>
                                <div className="flex gap-1">
                                    <button onClick={() => changeMonth(-1)} className="p-2 hover:bg-gray-100 rounded-lg text-gray-600">
                                        <HiOutlineChevronLeft className="w-5 h-5" />
                                    </button>
                                    <button onClick={() => changeMonth(1)} className="p-2 hover:bg-gray-100 rounded-lg text-gray-600">
                                        <HiOutlineChevronRight className="w-5 h-5" />
                                    </button>
                                </div>
                            </div>
                            <div className="text-sm text-gray-500">
                                Yeni atölye eklemek için güne tıklayın
                            </div>
                        </div>

                        {/* Calendar Grid */}
                        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                            {/* Days Header */}
                            <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-50">
                                {WEEKDAYS.map(day => (
                                    <div key={day} className="py-3 text-center text-xs font-semibold text-gray-500 uppercase">
                                        {day}
                                    </div>
                                ))}
                            </div>

                            {/* Calendar Body */}
                            <div className="grid grid-cols-7 auto-rows-[140px] divide-x divide-gray-200 divide-y">
                                {(() => {
                                    const { days, firstDay } = getDaysInMonth(currentDate);
                                    const cells = [];

                                    // Padding for previous month
                                    for (let i = 0; i < firstDay; i++) {
                                        cells.push(<div key={`pad-${i}`} className="bg-gray-50/50" />);
                                    }

                                    // Days of month
                                    for (let day = 1; day <= days; day++) {
                                        const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
                                        const dayWorkshops = workshops.filter(w =>
                                            w.date.getDate() === day &&
                                            w.date.getMonth() === currentDate.getMonth() &&
                                            w.date.getFullYear() === currentDate.getFullYear()
                                        ).sort((a, b) => a.time.localeCompare(b.time));

                                        cells.push(
                                            <div
                                                key={day}
                                                onClick={() => handleDateClick(day)}
                                                className="p-2 hover:bg-gray-50 transition-colors cursor-pointer group relative overflow-y-auto custom-scrollbar"
                                            >
                                                <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-sm font-medium mb-1 ${new Date().getDate() === day &&
                                                    new Date().getMonth() === currentDate.getMonth() &&
                                                    new Date().getFullYear() === currentDate.getFullYear()
                                                    ? 'bg-brand-primary text-white shadow-sm'
                                                    : 'text-gray-700 group-hover:bg-white'
                                                    }`}>
                                                    {day}
                                                </span>

                                                <div className="space-y-1">
                                                    {dayWorkshops.map(workshop => (
                                                        <div
                                                            key={workshop.id}
                                                            onClick={(e) => handleEditWorkshop(workshop, e)}
                                                            className={`px-2 py-1 rounded-md text-xs font-medium border flex items-center justify-between gap-1 cursor-pointer hover:scale-105 transition-transform ${workshop.type === 'coffee' ? 'bg-amber-50 text-amber-700 border-amber-100' :
                                                                workshop.type === 'art' ? 'bg-purple-50 text-purple-700 border-purple-100' :
                                                                    'bg-blue-50 text-blue-700 border-blue-100'
                                                                }`}
                                                        >
                                                            <span className="truncate">{workshop.time} {workshop.title}</span>
                                                            <div className="flex items-center gap-1">
                                                                <div
                                                                    className="bg-white/50 rounded-sm p-0.5 hover:bg-white transition-colors"
                                                                    title="Yoklama Al"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        handleEditWorkshop(workshop, e, 'users');
                                                                    }}
                                                                >
                                                                    <HiOutlineUserGroup className="w-3 h-3" />
                                                                </div>
                                                                <div className="bg-white/50 rounded-sm p-0.5" title="Düzenle">
                                                                    <HiOutlinePencilSquare className="w-3 h-3" />
                                                                </div>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>

                                                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 pointer-events-none">
                                                    <div className="bg-white/90 backdrop-blur-sm p-2 rounded-full shadow-sm text-brand-primary">
                                                        <HiOutlinePlus className="w-5 h-5" />
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    }
                                    return cells;
                                })()}
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Workshop Tracking List Tab */}
            {