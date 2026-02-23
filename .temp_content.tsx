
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
            {activeTab === 'workshopList' && (
                <div className="space-y-6">
                    {/* Category Tabs and Add Button Row */}
                    <div className="flex items-center justify-between">
                        <div className="inline-flex bg-gray-100 rounded-xl p-1">
                            <button
                                onClick={() => setWorkshopCategoryTab('monthly')}
                                className={`px-6 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${workshopCategoryTab === 'monthly'
                                    ? 'bg-brand-primary text-white shadow-md'
                                    : 'text-gray-600 hover:text-brand-primary'
                                    }`}
                            >
                                Aylık Atölyeler
                            </button>
                            <button
                                onClick={() => setWorkshopCategoryTab('special')}
                                className={`px-6 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${workshopCategoryTab === 'special'
                                    ? 'bg-brand-primary text-white shadow-md'
                                    : 'text-gray-600 hover:text-brand-primary'
                                    }`}
                            >
                                Özel Etkinlikler
                            </button>
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={() => setIsDefineWorkshopModalOpen(true)}
                                className="px-4 py-2.5 bg-white text-brand-primary border border-brand-primary rounded-lg text-sm font-medium hover:bg-brand-primary/5 transition-colors shadow-sm flex items-center gap-2"
                            >
                                <HiOutlineCube className="w-4 h-4" />
                                Aylık Atölye Tanımla
                            </button>
                            <button
                                onClick={() => {
                                    setEditingWorkshop(null);
                                    setNewWorkshop({
                                        title: '',
                                        date: new Date().toISOString().split('T')[0],
                                        time: '10:00',
                                        capacity: '10',
                                        price: '0',
                                        type: workshopCategoryTab,
                                        status: 'active',
                                        description: '',
                                        image: '',
                                        frequency: 'once'
                                    });
                                    setIsWorkshopModalOpen(true);
                                }}
                                className="px-4 py-2.5 bg-brand-primary text-white rounded-lg text-sm font-medium hover:bg-brand-primary/90 transition-colors shadow-sm flex items-center gap-2"
                            >
                                <HiOutlinePlus className="w-4 h-4" />
                                Atölye Ekle
                            </button>
                        </div>
                    </div>

                    {/* Filters Bar */}
                    <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                        <div className="flex flex-col lg:flex-row gap-4">
                            {/* Search */}
                            <div className="flex-1">
                                <div className="relative">
                                    <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                                    <input
                                        type="text"
                                        placeholder="Atölye ara..."
                                        value={workshopSearchQuery}
                                        onChange={(e) => setWorkshopSearchQuery(e.target.value)}
                                        className="pl-10 pr-10 py-2.5 w-full border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary"
                                    />
                                    {workshopSearchQuery && (
                                        <button
                                            onClick={() => setWorkshopSearchQuery('')}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-brand-primary transition-colors"
                                        >
                                            <HiOutlineXMark className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Date Range Filter */}
                            <div className="flex items-center gap-2">
                                <div className="flex items-center gap-2 border border-gray-200 rounded-lg px-3 py-2.5 bg-white">
                                    <HiOutlineCalendarDays className="w-4 h-4 text-gray-400" />
                                    <span className="text-sm text-gray-500 whitespace-nowrap">Tarih Aralığı:</span>
                                    <div className="relative flex items-center">
                                        <input
                                            type="date"
                                            value={workshopStartDate}
                                            onChange={(e) => setWorkshopStartDate(e.target.value)}
                                            className="text-sm focus:outline-none text-gray-700 bg-transparent pr-6"
                                        />
                                        {workshopStartDate && (
                                            <button
                                                onClick={() => setWorkshopStartDate('')}
                                                className="absolute right-0 text-gray-400 hover:text-brand-primary"
                                            >
                                                <HiOutlineXMark className="w-3 h-3" />
                                            </button>
                                        )}
                                    </div>
                                    <span className="text-gray-400">-</span>
                                    <div className="relative flex items-center">
                                        <input
                                            type="date"
                                            value={workshopEndDate}
                                            onChange={(e) => setWorkshopEndDate(e.target.value)}
                                            className="text-sm focus:outline-none text-gray-700 bg-transparent pr-6"
                                        />
                                        {workshopEndDate && (
                                            <button
                                                onClick={() => setWorkshopEndDate('')}
                                                className="absolute right-0 text-gray-400 hover:text-brand-primary"
                                            >
                                                <HiOutlineXMark className="w-3 h-3" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>


                            <div className="flex items-center gap-2 relative">
                                <select
                                    value={workshopConditionFilter}
                                    onChange={(e) => setWorkshopConditionFilter(e.target.value as any)}
                                    className="pl-3 pr-8 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary bg-white appearance-none min-w-[140px]"
                                >
                                    <option value="all">Tüm Durumlar</option>
                                    <option value="full">Kontenjan Dolu</option>
                                    <option value="available">Kontenjan Var</option>
                                </select>
                                {workshopConditionFilter !== 'all' && (
                                    <button
                                        onClick={() => setWorkshopConditionFilter('all')}
                                        className="absolute right-3 text-gray-400 hover:text-brand-primary"
                                    >
                                        <HiOutlineXMark className="w-4 h-4" />
                                    </button>
                                )}
                            </div>

                            <div className="flex items-center gap-2 relative">
                                <select
                                    value={workshopStatusFilter}
                                    onChange={(e) => setWorkshopStatusFilter(e.target.value as any)}
                                    className="pl-3 pr-8 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary bg-white appearance-none min-w-[140px]"
                                >
                                    <option value="all">Tüm Durumlar</option>
                                    <option value="active">Aktif</option>
                                    <option value="passive">Pasif</option>
                                </select>
                                {workshopStatusFilter !== 'all' && (
                                    <button
                                        onClick={() => setWorkshopStatusFilter('all')}
                                        className="absolute right-3 text-gray-400 hover:text-brand-primary"
                                    >
                                        <HiOutlineXMark className="w-4 h-4" />
                                    </button>
                                )}
                            </div>

                            <div className="flex items-center">
                                <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-700 bg-white border border-gray-200 py-2.5 px-3 rounded-lg hover:bg-gray-50 transition-colors">
                                    <input
                                        type="checkbox"
                                        checked={showPastWorkshops}
                                        onChange={(e) => setShowPastWorkshops(e.target.checked)}
                                        className="w-4 h-4 text-brand-primary rounded border-gray-300 focus:ring-brand-primary"
                                    />
                                    Geçmişleri Göster
                                </label>
                            </div>

                            <button
                                onClick={handleClearFilters}
                                className="px-4 py-2 text-sm font-medium text-gray-500 hover:text-brand-primary hover:bg-gray-50 rounded-lg transition-colors border border-gray-200 lg:border-none"
                                title="Filtreleri Temizle"
                            >
                                Temizle
                            </button>
                        </div>

                        {/* Clear Filters Button (Full Width Mobile / Secondary Desktop) */}
                        <div className="mt-4 pt-4 border-t border-gray-50 flex justify-end">
                            <button
                                onClick={handleClearFilters}
                                className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-gray-500 hover:text-brand-primary hover:bg-brand-primary/5 rounded-lg transition-all"
                            >
                                <HiOutlineTrash className="w-4 h-4" />
                                Filtreleri Temizle
                            </button>
                        </div>
                    </div>

                    {/* Workshop Table */}
                    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                        <table className="w-full text-sm text-left">
                            <thead className="text-xs text-gray-500 uppercase bg-gray-50 border-b border-gray-100">
                                <tr>
                                    <th className="px-6 py-4 font-semibold">Atölye</th>
                                    <th className="px-6 py-4 font-semibold">Tarih & Saat</th>
                                    <th className="px-6 py-4 font-semibold">Tür</th>
                                    <th className="px-6 py-4 font-semibold">Kapasite</th>
                                    <th className="px-6 py-4 font-semibold">Fiyat</th>
                                    <th className="px-6 py-4 font-semibold">Durum</th>
                                    <th className="px-6 py-4 font-semibold text-right">İşlemler</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {(() => {
                                    const today = new Date();
                                    today.setHours(0, 0, 0, 0);

                                    // MONTHLY WORKSHOPS TAB: Show Definitions & Individual Sessions
                                    if (workshopCategoryTab === 'monthly') {
                                        const today = new Date();
                                        today.setHours(0, 0, 0, 0);

                                        const definitions = workshopDefinitions || [];
                                        const filteredDefinitions = definitions.filter(def =>
                                            workshopSearchQuery === '' ||
                                            def.name?.toLowerCase().includes(workshopSearchQuery.toLowerCase()) ||
                                            def.description?.toLowerCase().includes(workshopSearchQuery.toLowerCase())
                                        );

                                        // Also get individual sessions for these definitions
                                        const monthlySessions = workshops.filter(w => {
                                            const matchesSearch = workshopSearchQuery === '' ||
                                                w.title?.toLowerCase().includes(workshopSearchQuery.toLowerCase());

                                            const isMonthly = (w.type === 'monthly' || w.type === 'workshop' || w.definitionId);

                                            // Date filter
                                            const wDate = new Date(w.date);
                                            const matchesPast = showPastWorkshops || wDate >= today;

                                            return isMonthly && matchesSearch && matchesPast;
                                        }).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

                                        if (filteredDefinitions.length === 0 && monthlySessions.length === 0) {
                                            return (
                                                <tr><td colSpan={7} className="px-6 py-12 text-center text-gray-500">Kayıtlı aylık atölye veya seans bulunamadı.</td></tr>
                                            );
                                        }

                                        return (
                                            <>
                                                {/* Definitions Section Header */}
                                                {filteredDefinitions.length > 0 && (
                                                    <tr className="bg-gray-50/50"><td colSpan={7} className="px-6 py-2 text-[10px] font-bold text-gray-400 uppercase tracking-wider italic">ATÖLYE PAKET TANIMLARI</td></tr>
                                                )}
                                                {filteredDefinitions.map(def => (
                                                    <tr key={def.id} className="hover:bg-gray-50/50 transition-colors group">
                                                        <td className="px-6 py-4">
                                                            <div className="flex items-center gap-4">
                                                                <img
                                                                    src={def.image || 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=400'}
                                                                    alt={def.name}
                                                                    className="w-12 h-12 rounded-lg object-cover shadow-sm bg-gray-100"
                                                                />
                                                                <div>
                                                                    <div className="font-medium text-gray-900">{def.name}</div>
                                                                    <div className="text-xs text-gray-500 line-clamp-1">{def.description}</div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            <div className="flex flex-col gap-1">
                                                                {def.schedules?.map((s: any, idx: number) => (
                                                                    <div key={idx} className="text-sm text-gray-600">
                                                                        <span className="font-medium w-8 inline-block">{WEEKDAYS[s.dayOfWeek - 1]}</span>
                                                                        {s.time}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-brand-primary/10 text-brand-primary">
                                                                Aylık Paket
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            <span className="text-gray-400 text-xs">-</span>
                                                        </td>
                                                        <td className="px-6 py-4 font-medium text-gray-900">
                                                            ₺{def.price || 0} / Ay
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            {def.active ? (
                                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-700">
                                                                    <HiOutlineCheck className="w-3 h-3" /> Aktif
                                                                </span>
                                                            ) : (
                                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-gray-100 text-gray-500">
                                                                    <HiOutlineXCircle className="w-3 h-3" /> Pasif
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="px-6 py-4 text-right">
                                                            <div className="flex items-center justify-end gap-2">
                                                                <button
                                                                    onClick={(e) => { e.stopPropagation(); handleOpenDefinitionRegistration(def); }}
                                                                    className="p-1.5 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                                                                    title="Paket Satışı Yap"
                                                                >
                                                                    <HiOutlineUserPlus className="w-5 h-5" />
                                                                </button>
                                                                <button
                                                                    onClick={(e) => { e.stopPropagation(); handleDeleteDefinition(def.id); }}
                                                                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                                    title="Paketi Sil"
                                                                >
                                                                    <HiOutlineTrash className="w-4 h-4" />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}

                                                {/* Sessions Section Header */}
                                                {monthlySessions.length > 0 && (
                                                    <tr className="bg-gray-50/50"><td colSpan={7} className="px-6 py-2 text-[10px] font-bold text-gray-400 uppercase tracking-wider italic">PAKET DERS SEANSLARI (YOKLAMA)</td></tr>
                                                )}
                                                {monthlySessions.map(workshop => {
                                                    const wDate = new Date(workshop.date);
                                                    const isPast = wDate < today;
                                                    return (
                                                        <tr
                                                            key={workshop.id}
                                                            className={`hover:bg-gray-50/50 transition-colors group cursor-pointer ${isPast ? 'opacity-60' : ''}`}
                                                            onClick={(e) => handleEditWorkshop(workshop, e, 'users')}
                                                        >
                                                            <td className="px-6 py-4 pl-10">
                                                                <div className="font-medium text-gray-900">{workshop.title}</div>
                                                                <div className="text-[10px] text-gray-400">Seans Kimliği: {workshop.id.split('-')[0]}</div>
                                                            </td>
                                                            <td className="px-6 py-4 text-xs font-medium text-gray-600">
                                                                {wDate.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })} @ {workshop.time}
                                                            </td>
                                                            <td className="px-6 py-4">
                                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-600 border border-blue-100">
                                                                    Ders Seansı
                                                                </span>
                                                            </td>
                                                            <td className="px-6 py-4 text-xs font-bold text-gray-700">
                                                                {workshop.enrolled || 0} / {workshop.capacity}
                                                            </td>
                                                            <td className="px-6 py-4 text-gray-400 text-xs">
                                                                -
                                                            </td>
                                                            <td className="px-6 py-4 text-xs">
                                                                {isPast ? 'Tamamlandı' : 'Bekliyor'}
                                                            </td>
                                                            <td className="px-6 py-4 text-right">
                                                                <div className="flex items-center justify-end gap-2">
                                                                    <button
                                                                        onClick={(e) => handleEditWorkshop(workshop, e, 'users')}
                                                                        className="p-1.5 text-brand-primary hover:bg-brand-primary/10 rounded-lg transition-colors"
                                                                        title="Yoklama Al"
                                                                    >
                                                                        <HiOutlineUserGroup className="w-5 h-5" />
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </>
                                        );
                                    }

                                    // Filter workshops
                                    const filteredWorkshops = workshops.filter(workshop => {
                                        // Search filter
                                        const matchesSearch = workshopSearchQuery === '' ||
                                            workshop.title?.toLowerCase().includes(workshopSearchQuery.toLowerCase()) ||
                                            workshop.description?.toLowerCase().includes(workshopSearchQuery.toLowerCase());

                                        // Category tab filter (monthly/special)
                                        const workshopCategory = workshop.type || 'monthly';
                                        const matchesCategory = workshopCategoryTab === workshopCategory ||
                                            (workshopCategoryTab === 'monthly' && (workshopCategory === 'workshop' || workshopCategory === 'monthly')) ||
                                            (workshopCategoryTab === 'special' && workshopCategory === 'special');

                                        // Date Range filter - Use string comparison for inclusive check
                                        const workshopDateStr = workshop.date instanceof Date
                                            ? workshop.date.toLocaleDateString('en-CA')
                                            : new Date(workshop.date).toLocaleDateString('en-CA');

                                        let matchesDate = true;
                                        if (workshopStartDate) {
                                            matchesDate = matchesDate && workshopDateStr >= workshopStartDate;
                                        }
                                        if (workshopEndDate) {
                                            matchesDate = matchesDate && workshopDateStr <= workshopEndDate;
                                        }

                                        // Status filter
                                        // Treat 'available' as 'active' for backward compatibility
                                        const workshopStatus = (workshop.status === 'available' || !workshop.status) ? 'active' : workshop.status;

                                        let matchesStatus = workshopStatusFilter === 'all';
                                        if (workshopStatusFilter === 'active') {
                                            matchesStatus = workshopStatus === 'active';
                                        } else if (workshopStatusFilter === 'passive') {
                                            matchesStatus = workshopStatus === 'passive' || workshopStatus === 'inactive';
                                        }

                                        // Condition Filter (New) - Robust Date Comparison
                                        let matchesCondition = true;
                                        const workshopDate = new Date(workshop.date);

                                        if (!showPastWorkshops && workshopDate.getTime() < today.getTime()) {
                                            return false;
                                        }

                                        if (workshopConditionFilter === 'full') {
                                            matchesCondition = (workshop.enrolled || 0) >= workshop.capacity;
                                        } else if (workshopConditionFilter === 'available') {
                                            matchesCondition = (workshop.enrolled || 0) < workshop.capacity;
                                        }

                                        return matchesSearch && matchesCategory && matchesDate && matchesStatus && matchesCondition;
                                    });

                                    // Sort Logic: Chronological Ascending
                                    const sortedWorkshops = [...filteredWorkshops].sort((a, b) => {
                                        const dateA = new Date(a.date);
                                        const dateB = new Date(b.date);

                                        // Handle invalid dates
                                        if (isNaN(dateA.getTime())) return 1;
                                        if (isNaN(dateB.getTime())) return -1;

                                        const timeDiff = dateA.getTime() - dateB.getTime();
                                        if (timeDiff !== 0) return timeDiff;

                                        // Fallback to sorting by hour
                                        if (a.time && b.time) {
                                            return (a.time as string).localeCompare(b.time as string);
                                        }

                                        return 0;
                                    });

                                    if (sortedWorkshops.length === 0) {
                                        return (
                                            <tr>
                                                <td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                                                    Filtrelere uygun atölye bulunamadı.
                                                </td>
                                            </tr>
                                        );
                                    }

                                    return sortedWorkshops.map(workshop => {
                                        const workshopDate = new Date(workshop.date);
                                        const isPast = workshopDate < today;
                                        const isToday = workshopDate.toDateString() === today.toDateString();

                                        return (
                                            <tr
                                                key={workshop.id}
                                                className={`hover:bg-gray-50/50 transition-colors group cursor-pointer ${isPast ? 'opacity-60' : ''}`}
                                                onClick={(e) => handleEditWorkshop(workshop, e, 'users')}
                                            >
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-4">
                                                        <img
                                                            src={workshop.image || 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=400'}
                                                            alt={workshop.title}
                                                            className="w-12 h-12 rounded-lg object-cover shadow-sm bg-gray-100"
                                                        />
                                                        <div>
                                                            <div className="font-medium text-gray-900">{workshop.title}</div>
                                                            <div className="text-xs text-gray-500 line-clamp-1">{workshop.description || 'Açıklama yok'}</div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex flex-col">
                                                        <span className={`font-medium ${isToday ? 'text-brand-primary' : 'text-gray-900'}`}>
                                                            {workshopDate.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}
                                                        </span>
                                                        <span className="text-xs text-gray-500">{workshop.time}</span>
                                                        {isToday && (
                                                            <span className="inline-flex items-center gap-1 text-xs text-brand-primary font-medium mt-1">
                                                                <span className="w-1.5 h-1.5 rounded-full bg-brand-primary animate-pulse"></span>
                                                                Bugün
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${workshop.type === 'coffee' ? 'bg-amber-100 text-amber-700' :
                                                        workshop.type === 'art' ? 'bg-purple-100 text-purple-700' :
                                                            'bg-blue-100 text-blue-700'
                                                        }`}>
                                                        {workshop.type === 'coffee' ? 'Kahve' :
                                                            workshop.type === 'art' ? 'Sanat' : 'Standart'}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex flex-col">
                                                        <span className="font-medium text-gray-900">{workshop.enrolled || 0}/{workshop.capacity}</span>
                                                        <div className="w-16 h-1.5 bg-gray-200 rounded-full mt-1">
                                                            <div
                                                                className={`h-full rounded-full ${(workshop.enrolled || 0) >= workshop.capacity
                                                                    ? 'bg-red-500'
                                                                    : (workshop.enrolled || 0) >= workshop.capacity * 0.8
                                                                        ? 'bg-yellow-500'
                                                                        : 'bg-green-500'
                                                                    }`}
                                                                style={{ width: `${Math.min(100, ((workshop.enrolled || 0) / workshop.capacity) * 100)}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 font-medium text-gray-900">
                                                    ₺{workshop.price || 0}
                                                </td>
                                                <td className="px-6 py-4">
                                                    {(workshop.status === 'active' || workshop.status === 'available' || !workshop.status) ? (
                                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-700">
                                                            <HiOutlineCheck className="w-3 h-3" />
                                                            Aktif
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-gray-100 text-gray-500">
                                                            <HiOutlineXCircle className="w-3 h-3" />
                                                            Pasif
                                                        </span>
                                                    )}
                                                    {isPast && (
                                                        <span className="inline-flex items-center gap-1 ml-2 text-xs text-gray-400">
                                                            Geçmiş
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <button
                                                            onClick={(e) => handleEditWorkshop(workshop, e, 'users')}
                                                            className="p-1.5 text-brand-primary hover:bg-brand-primary/10 rounded-lg transition-colors"
                                                            title="Yoklama Al"
                                                        >
                                                            <HiOutlineUserGroup className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            onClick={(e) => handleEditWorkshop(workshop, e)}
                                                            className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                                            title="Düzenle"
                                                        >
                                                            <HiOutlinePencilSquare className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); handleDeleteWorkshop(workshop.id); }}
                                                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                            title="Sil"
                                                        >
                                                            <HiOutlineTrash className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    });
                                })()}
                            </tbody>
                        </table>
                    </div>

                    {/* Summary Stats */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                            <div className="text-2xl font-bold text-gray-900">{workshops.length}</div>
                            <div className="text-sm text-gray-500">Toplam Atölye</div>
                        </div>
                        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                            <div className="text-2xl font-bold text-green-600">
                                {workshops.filter(w => w.status === 'active').length}
                            </div>
                            <div className="text-sm text-gray-500">Aktif Atölye</div>
                        </div>
                        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                            <div className="text-2xl font-bold text-blue-600">
                                {workshops.filter(w => new Date(w.date) >= new Date()).length}
                            </div>
                            <div className="text-sm text-gray-500">Gelecek Atölye</div>
                        </div>
                        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                            <div className="text-2xl font-bold text-gray-400">
                                {workshops.filter(w => new Date(w.date) < new Date()).length}
                            </div>
                            <div className="text-sm text-gray-500">Geçmiş Atölye</div>
                        </div>
                        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                            <div className="text-2xl font-bold text-brand-primary">
                                ₺{workshops.reduce((acc, w) => {
                                    // Calculate estimated revenue for Monthly and Special workshops
                                    // Or simply all revenue if price and enrolled count exists
                                    if (w.price && w.enrolled) {
                                        return acc + (w.price * w.enrolled);
                                    }
                                    return acc;
                                }, 0).toLocaleString('tr-TR')}
                            </div>
                            <div className="text-sm text-gray-500">Tahmini Ciro</div>
                        </div>
                    </div>
                </div>
            )
            }

            {/* Add Item Modal */}
            {
                isAddModalOpen && (
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                        <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                            <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900">MENÜ ÖĞESİ EKLE</h3>
                                    <p className="text-sm text-gray-500">Menü için yeni bir ürün oluşturun</p>
                                </div>
                                <button onClick={() => setIsAddModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                    <HiOutlineXMark className="w-6 h-6" />
                                </button>
                            </div>

                            <form onSubmit={handleAddItem} className="p-6 space-y-4 overflow-y-auto">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">ÖĞE ADI</label>
                                    <input
                                        type="text"
                                        required
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={newItem.name}
                                        onChange={e => setNewItem({ ...newItem, name: e.target.value })}
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">KATEGORİ</label>
                                        <select
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                            value={newItem.category}
                                            onChange={e => setNewItem({ ...newItem, category: e.target.value })}
                                        >
                                            <option value="" disabled>Kategori Seçin</option>
                                            {availableCategories.map(cat => (
                                                <option key={cat} value={cat}>{cat}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">FİYAT (₺)</label>
                                        <input
                                            type="number"
                                            required
                                            step="50"
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                            value={newItem.price}
                                            onFocus={() => newItem.price === '0' && setNewItem({ ...newItem, price: '' })}
                                            onChange={e => setNewItem({ ...newItem, price: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">AÇIKLAMA</label>
                                    <textarea
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        rows={3}
                                        value={newItem.description}
                                        onChange={e => setNewItem({ ...newItem, description: e.target.value })}
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">ENVANTER BAĞLANTISI (Opsiyonel)</label>
                                    <select
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={newItem.stockId}
                                        onChange={e => setNewItem({ ...newItem, stockId: e.target.value })}
                                    >
                                        <option value="">Bağlantı Yok</option>
                                        {stocks.map(stock => (
                                            <option key={stock.id} value={stock.id}>
                                                {stock.name} ({stock.stock} {stock.unit})
                                            </option>
                                        ))}
                                    </select>
                                    <p className="text-xs text-gray-500 mt-1">
                                        Bu ürünü bir envanter kalemiyle eşleştirirseniz, satış yapıldığında stok otomatik düşer.
                                    </p>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">ÜRÜN FOTOĞRAFI</label>
                                    <label className="border-2 border-dashed border-gray-300 rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-gray-50 transition-colors group relative overflow-hidden">
                                        <input
                                            type="file"
                                            className="hidden"
                                            accept="image/*"
                                            onChange={(e) => handleImageUpload(e, 'image')}
                                        />
                                        {newItem.image && newItem.image.length > 0 ? (
                                            <img src={newItem.image} alt="Preview" className="absolute inset-0 w-full h-full object-cover opacity-50 group-hover:opacity-40 transition-opacity" />
                                        ) : null}
                                        <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mb-3 text-gray-400 group-hover:scale-110 transition-transform z-10">
                                            <HiOutlinePhoto className="w-6 h-6" />
                                        </div>
                                        <span className="text-brand-primary font-medium text-sm z-10">Fotoğraf yüklemek için tıklayın</span>
                                        <span className="text-gray-400 text-xs mt-1 z-10">JPG, PNG, GIF, WEBP (maks. 5MB)</span>
                                    </label>
                                </div>

                                <button
                                    type="submit"
                                    className="w-full py-3 bg-brand-primary text-white rounded-xl hover:bg-brand-primary/90 transition-colors font-bold shadow-lg shadow-brand-primary/20 mt-4"
                                >
                                    Oluştur
                                </button>
                            </form>
                        </div>
                    </div>
                )
            }
            {/* Add Category Modal */}
            {
                isAddCategoryModalOpen && (
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                        <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden flex flex-col">
                            <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900">KATEGORİ EKLE</h3>
                                    <p className="text-sm text-gray-500">Yeni bir kategori oluşturun</p>
                                </div>
                                <button onClick={() => setIsAddCategoryModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                    <HiOutlineXMark className="w-6 h-6" />
                                </button>
                            </div>

                            <form onSubmit={handleAddCategory} className="p-6 space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">KATEGORİ ADI</label>
                                    <input
                                        type="text"
                                        required
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={newCategoryName}
                                        onChange={e => setNewCategoryName(e.target.value)}
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">KATEGORİ TÜRÜ</label>
                                    <div className="flex gap-4">
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input
                                                type="radio"
                                                name="categoryType"
                                                value="menu"
                                                checked={newCategoryType === 'menu'}
                                                onChange={(e) => setNewCategoryType(e.target.value as 'menu' | 'urunler')}
                                                className="text-brand-primary focus:ring-brand-primary"
                                            />
                                            <span className="text-sm font-medium text-gray-700">Menü'de Göster</span>
                                        </label>
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input
                                                type="radio"
                                                name="categoryType"
                                                value="urunler"
                                                checked={newCategoryType === 'urunler'}
                                                onChange={(e) => setNewCategoryType(e.target.value as 'menu' | 'urunler')}
                                                className="text-brand-primary focus:ring-brand-primary"
                                            />
                                            <span className="text-sm font-medium text-gray-700">Sadece Ürünler'de Göster</span>
                                        </label>
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    className="w-full py-3 bg-brand-primary text-white rounded-xl hover:bg-brand-primary/90 transition-colors font-bold shadow-lg shadow-brand-primary/20 mt-2"
                                >
                                    Kaydet
                                </button>
                            </form>
                        </div>
                    </div>
                )
            }
            {
                isBulkUploadModalOpen && (
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                        <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
                            <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900">TOPLU İÇERİK YÜKLE</h3>
                                    <p className="text-sm text-gray-500">CSV dosyasından içerik yükleyin</p>
                                </div>
                                <button onClick={() => setIsBulkUploadModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                    <HiOutlineXMark className="w-6 h-6" />
                                </button>
                            </div>

                            <div className="p-6 space-y-6">
                                <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm text-blue-800 space-y-2">
                                    <p className="font-bold flex items-center gap-2">
                                        <HiOutlineInformationCircle className="w-4 h-4" />
                                        Format:
                                    </p>
                                    <p className="font-mono bg-white/50 px-2 py-1 rounded border border-blue-100 break-all">
                                        Category_Name, Item_Name, Item_Price, Item_Description, Photo_Link
                                    </p>
                                    <p className="text-xs opacity-80">
                                        Desteklenen format: CSV veya Tab ile ayrılmış değerler
                                    </p>
                                </div>

                                <div className="border-2 border-dashed border-gray-300 rounded-xl p-12 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-gray-50 transition-colors group">
                                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4 text-gray-400 group-hover:scale-110 transition-transform">
                                        <HiOutlineArrowUpTray className="w-8 h-8" />
                                    </div>
                                    <span className="text-gray-900 font-medium">Dosya seçmek için tıklayın veya buraya sürükleyin</span>
                                    <span className="text-gray-400 text-sm mt-1">.csv, .txt (maks. 10MB)</span>
                                </div>

                                <button
                                    onClick={handleBulkUpload}
                                    className="w-full py-3 bg-brand-primary text-white rounded-xl hover:bg-brand-primary/90 transition-colors font-bold shadow-lg shadow-brand-primary/20"
                                >
                                    Yüklemeyi Başlat
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }
            {
                isEditModalOpen && editingItem && (
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                        <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                            <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900">MENÜ ÖĞESİNİ DÜZENLE</h3>
                                    <p className="text-sm text-gray-500">Mevcut öğeyi güncelleyin</p>
                                </div>
                                <button onClick={() => setIsEditModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                    <HiOutlineXMark className="w-6 h-6" />
                                </button>
                            </div>

                            <form onSubmit={handleUpdateItem} className="p-6 space-y-4 overflow-y-auto">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">ÖĞE ADI</label>
                                    <input
                                        type="text"
                                        required
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={editingItem.name}
                                        onChange={e => setEditingItem({ ...editingItem, name: e.target.value })}
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">KATEGORİ</label>
                                        <select
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                            value={editingItem.category}
                                            onChange={e => setEditingItem({ ...editingItem, category: e.target.value })}
                                        >
                                            {availableCategories.map(cat => (
                                                <option key={cat} value={cat}>{cat}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">FİYAT (₺)</label>
                                        <input
                                            type="number"
                                            required
                                            step="50"
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                            value={editingItem.price}
                                            onFocus={() => editingItem.price === '0' && setEditingItem({ ...editingItem, price: '' })}
                                            onChange={e => setEditingItem({ ...editingItem, price: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">AÇIKLAMA</label>
                                    <textarea
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        rows={3}
                                        value={editingItem.description || ''}
                                        onChange={e => setEditingItem({ ...editingItem, description: e.target.value })}
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">ENVANTER BAĞLANTISI</label>
                                    <select
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={editingItem.stockId || ''}
                                        onChange={e => setEditingItem({ ...editingItem, stockId: e.target.value })}
                                    >
                                        <option value="">Bağlantı Yok</option>
                                        {stocks.map(stock => (
                                            <option key={stock.id} value={stock.id}>
                                                {stock.name} ({stock.stock} {stock.unit})
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">ÜRÜN FOTOĞRAFI</label>
                                    <label className="border-2 border-dashed border-gray-300 rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-gray-50 transition-colors group relative overflow-hidden">
                                        <input
                                            type="file"
                                            className="hidden"
                                            accept="image/*"
                                            onChange={(e) => handleImageUpload(e, 'image')}
                                        />
                                        {editingItem.image && editingItem.image.length > 0 ? (
                                            <img src={editingItem.image} alt="Preview" className="absolute inset-0 w-full h-full object-cover opacity-50 group-hover:opacity-40 transition-opacity" />
                                        ) : null}
                                        <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mb-3 text-gray-400 group-hover:scale-110 transition-transform z-10">
                                            <HiOutlinePhoto className="w-6 h-6" />
                                        </div>
                                        <span className="text-brand-primary font-medium text-sm z-10">Yeni fotoğraf yüklemek için tıklayın</span>
                                        <span className="text-gray-400 text-xs mt-1 z-10">JPG, PNG, GIF, WEBP (maks. 5MB)</span>
                                    </label>
                                </div>

                                <button
                                    type="submit"
                                    className="w-full py-3 bg-brand-primary text-white rounded-xl hover:bg-brand-primary/90 transition-colors font-bold shadow-lg shadow-brand-primary/20 mt-4"
                                >
                                    Güncelle
                                </button>
                            </form>
                        </div>
                    </div>
                )
            }
            {
                isDeleteModalOpen && itemToDelete && (
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                        <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden flex flex-col">
                            <div className="p-6 text-center">
                                <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <HiOutlineTrash className="w-8 h-8" />
                                </div>
                                <h3 className="text-xl font-bold text-gray-900 mb-2">Emin misiniz?</h3>
                                <p className="text-gray-500 mb-6">
                                    <span className="font-semibold text-gray-900">"{itemToDelete.name}"</span> adlı ürünü silmek istediğinize emin misiniz? Bu işlem geri alınamaz.
                                </p>

                                <div className="flex gap-3">
                                    <button
                                        onClick={() => setIsDeleteModalOpen(false)}
                                        className="flex-1 py-2.5 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-colors"
                                    >
                                        Vazgeç
                                    </button>
                                    <button
                                        onClick={handleConfirmDelete}
                                        className="flex-1 py-2.5 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-colors shadow-lg shadow-red-600/20"
                                    >
                                        Evet, Sil
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            }
            {/* Add Workshop Modal */}
            {
                isWorkshopModalOpen && (
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                        <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                            <div className="p-6 border-b border-gray-100 flex justify-between items-center shrink-0">
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900">{editingWorkshop ? 'ATÖLYE DÜZENLE' : 'YENİ ATÖLYE OLUŞTUR'}</h3>
                                    <p className="text-sm text-gray-500">{editingWorkshop ? 'Mevcut atölye bilgilerini güncelleyin' : 'Takvime yeni bir atölye ekleyin'}</p>
                                </div>
                                <button
                                    onClick={() => {
                                        setIsWorkshopModalOpen(false);
                                        setEditingWorkshop(null);
                                        setActiveWorkshopTab('info');
                                        setNewWorkshop({ title: '', date: '', time: '', capacity: '', price: '', description: '', image: '', type: 'standard', status: 'active', frequency: 'once' });
                                    }}
                                    className="text-gray-400 hover:text-gray-600"
                                >
                                    <HiOutlineXMark className="w-6 h-6" />
                                </button>
                            </div>

                            {/* Workshop Tabs */}
                            <div className="flex border-b border-gray-100 shrink-0">
                                <button
                                    onClick={() => setActiveWorkshopTab('info')}
                                    className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors ${activeWorkshopTab === 'info'
                                        ? 'border-brand-primary text-brand-primary'
                                        : 'border-transparent text-gray-500 hover:text-gray-700'
                                        }`}
                                >
                                    Atölye Bilgileri
                                </button>
                                <button
                                    onClick={() => setActiveWorkshopTab('users')}
                                    className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors ${activeWorkshopTab === 'users'
                                        ? 'border-brand-primary text-brand-primary'
                                        : 'border-transparent text-gray-500 hover:text-gray-700'
                                        }`}
                                >
                                    Kayıt Olan Kullanıcılar ({editingWorkshop?.registeredUserIds?.length || 0})
                                </button>
                            </div>

                            {activeWorkshopTab === 'info' ? (
                                <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
                                    <form onSubmit={handleSaveWorkshop} className="p-6 space-y-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">ATÖLYE ADI</label>
                                            <input
                                                type="text"
                                                required
                                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                                value={newWorkshop.title}
                                                onChange={e => setNewWorkshop({ ...newWorkshop, title: e.target.value })}
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">GÖRÜNÜRLÜK DURUMU</label>
                                            <div className="grid grid-cols-2 gap-3">
                                                <button
                                                    type="button"
                                                    onClick={() => setNewWorkshop({ ...newWorkshop, status: 'active' })}
                                                    className={`py-2 px-4 rounded-lg text-sm font-bold flex items-center justify-center gap-2 border-2 transition-all ${newWorkshop.status === 'active' || !newWorkshop.status
                                                        ? 'bg-green-50 border-green-500 text-green-700 shadow-sm'
                                                        : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
                                                        }`}
                                                >
                                                    <HiOutlineCheck className="w-4 h-4" />
                                                    Aktif (Görünür)
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setNewWorkshop({ ...newWorkshop, status: 'passive' })}
                                                    className={`py-2 px-4 rounded-lg text-sm font-bold flex items-center justify-center gap-2 border-2 transition-all ${newWorkshop.status === 'passive' || newWorkshop.status === 'inactive'
                                                        ? 'bg-gray-100 border-gray-500 text-gray-700 shadow-sm'
                                                        : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
                                                        }`}
                                                >
                                                    <HiOutlineXCircle className="w-4 h-4" />
                                                    Pasif (Gizli)
                                                </button>
                                            </div>
                                            <p className="text-[11px] text-gray-500 mt-2">
                                                {newWorkshop.status === 'passive' || newWorkshop.status === 'inactive'
                                                    ? '• Bu atölye müşteri panelinde GÖZÜKMEYECEK.'
                                                    : '• Bu atölye müşteri panelinde görüntülenebilir.'}
                                            </p>
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">ATÖLYE KATEGORİSİ</label>
                                            <select
                                                required
                                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50 bg-white"
                                                value={newWorkshop.type?.startsWith('monthly') || newWorkshop.type === 'workshop' ? 'monthly' : 'special'}
                                                onChange={e => setNewWorkshop({ ...newWorkshop, type: e.target.value })}
                                            >
                                                <option value="monthly">Aylık Atölye</option>
                                                <option value="special">Özel Etkinlik</option>
                                            </select>
                                        </div>

                                        {(newWorkshop.type !== 'monthly' && !newWorkshop.type?.startsWith('monthly')) && newWorkshop.type !== 'special' && !editingWorkshop && (
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">TEKRAR SIKLIĞI</label>
                                                <select
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50 bg-white"
                                                    value={newWorkshop.frequency || 'once'}
                                                    onChange={e => setNewWorkshop({ ...newWorkshop, frequency: e.target.value })}
                                                >
                                                    <option value="once">Sadece Bir Kez</option>
                                                    <option value="weekly">Her Hafta (3 Kez)</option>
                                                    <option value="biweekly">2 Haftada Bir (3 Kez)</option>
                                                    <option value="triweekly">3 Haftada Bir (3 Kez)</option>
                                                </select>
                                                <p className="text-xs text-gray-500 mt-1">
                                                    Seçilen sıklığa göre takip eden haftalarda otomatik kopyalar oluşturulur.
                                                </p>
                                            </div>
                                        )}

                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">TARİH</label>
                                                <input
                                                    type="date"
                                                    required
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                                    value={newWorkshop.date}
                                                    onChange={e => setNewWorkshop({ ...newWorkshop, date: e.target.value })}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">SAAT</label>
                                                <input
                                                    type="time"
                                                    required
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                                    value={newWorkshop.time}
                                                    onChange={e => setNewWorkshop({ ...newWorkshop, time: e.target.value })}
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">KAPASİTE</label>
                                                <input
                                                    type="number"
                                                    required
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                                    value={newWorkshop.capacity}
                                                    onChange={e => setNewWorkshop({ ...newWorkshop, capacity: e.target.value })}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">FİYAT (₺)</label>
                                                <input
                                                    type="number"
                                                    required
                                                    step="50"
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                                    value={newWorkshop.price}
                                                    onFocus={() => newWorkshop.price === '0' && setNewWorkshop({ ...newWorkshop, price: '' })}
                                                    onChange={e => setNewWorkshop({ ...newWorkshop, price: e.target.value })}
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">AÇIKLAMA</label>
                                            <textarea
                                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                                rows={3}
                                                value={newWorkshop.description}
                                                onChange={e => setNewWorkshop({ ...newWorkshop, description: e.target.value })}
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">ATÖLYE FOTOĞRAFI</label>
                                            <label className="border-2 border-dashed border-gray-300 rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-gray-50 transition-colors group relative overflow-hidden">
                                                <input
                                                    type="file"
                                                    className="hidden"
                                                    accept="image/*"
                                                    onChange={(e) => handleImageUpload(e, 'image')}
                                                />
                                                {newWorkshop.image && newWorkshop.image.startsWith('/uploads') ? (
                                                    <img src={newWorkshop.image} alt="Preview" className="absolute inset-0 w-full h-full object-cover opacity-50 group-hover:opacity-40 transition-opacity" />
                                                ) : null}
                                                <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mb-3 text-gray-400 group-hover:scale-110 transition-transform z-10">
                                                    <HiOutlinePhoto className="w-6 h-6" />
                                                </div>
                                                <span className="text-brand-primary font-medium text-sm z-10">Fotoğraf yüklemek için tıklayın</span>
                                                <span className="text-gray-400 text-xs mt-1 z-10">JPG, PNG, GIF, WEBP (maks. 5MB)</span>
                                            </label>
                                        </div>

                                        <button
                                            type="submit"
                                            className="w-full py-3 bg-brand-primary text-white rounded-xl hover:bg-brand-primary/90 transition-colors font-bold shadow-lg shadow-brand-primary/20 mt-4"
                                        >
                                            {editingWorkshop ? 'GÜNCELLE' : 'OLUŞTUR'}
                                        </button>

                                    </form>

                                    {editingWorkshop && (
                                        <div className="p-6 border-t border-gray-100 bg-gray-50 rounded-b-2xl mt-4">
                                            {confirmingDelete ? (
                                                <div className="flex flex-col gap-3">
                                                    <p className="text-sm text-center text-red-600 font-medium">Bu işlem geri alınamaz. Emin misiniz?</p>
                                                    <div className="flex gap-3">
                                                        <button
                                                            type="button"
                                                            onClick={() => setConfirmingDelete(false)}
                                                            className="flex-1 py-3 bg-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-300 transition-colors"
                                                        >
                                                            İPTAL
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteWorkshop(editingWorkshop.id, true)}
                                                            className="flex-1 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-colors shadow-lg shadow-red-600/20"
                                                        >
                                                            EVET, SİL
                                                        </button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => setConfirmingDelete(true)}
                                                    className="w-full py-3 bg-red-50 text-red-600 rounded-xl hover:bg-red-100 transition-colors font-bold"
                                                >
                                                    ATÖLYEYİ SİL
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="p-6 overflow-y-auto flex-1 min-h-0">
                                    <div className="grid grid-cols-2 gap-4 mb-4">
                                        <button
                                            onClick={() => setIsUserSelectionModalOpen(true)}
                                            className="w-full py-3 border-2 border-dashed border-gray-300 rounded-xl text-gray-500 font-medium hover:border-brand-primary hover:text-brand-primary transition-colors flex items-center justify-center gap-2"
                                        >
                                            <HiOutlinePlus className="w-5 h-5" />
                                            Katılımcı Ekle
                                        </button>
                                        <button
                                            onClick={() => setIsAddFrozenModalOpen(true)}
                                            className="w-full py-3 border-2 border-dashed border-blue-300 rounded-xl text-blue-500 font-medium hover:border-blue-600 hover:text-blue-600 transition-colors flex items-center justify-center gap-2"
                                        >
                                            <HiOutlinePause className="w-5 h-5" />
                                            Dondurulmuş Üye Ekle
                                        </button>
                                    </div>
                                    {registrations.length > 0 ? (
                                        <div className="space-y-4 pb-12">
                                            <div className="divide-y divide-gray-100 bg-white border border-gray-100 rounded-xl shadow-sm overflow-hidden">
                                                {registrations.map((reg: any) => (
                                                    <div key={reg.id} className="flex items-center justify-between p-4 hover:bg-gray-50 transition-colors">
                                                        <div className="flex items-center gap-3 flex-1 min-w-0">
                                                            <input
                                                                type="checkbox"
                                                                checked={selectedRegistrationIds.has(reg.id)}
                                                                onChange={() => toggleRegistrationSelection(reg.id)}
                                                                className="w-4 h-4 rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                                                            />
                                                            <div className="w-10 h-10 bg-brand-primary/10 text-brand-primary rounded-full flex items-center justify-center font-bold flex-shrink-0">
                                                                {(reg.userName || 'G').charAt(0)}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <div className="font-bold text-gray-900 truncate">{reg.userName || 'Misafir'}</div>
                                                                <div className="flex flex-col sm:flex-row sm:gap-4">
                                                                    <div className="text-[11px] text-gray-500 flex items-center gap-1">
                                                                        <HiOutlinePhone className="w-3 h-3" />
                                                                        {reg.phone || '-'}
                                                                    </div>

                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-6 mr-4">
                                                            {/* Attendance Checkbox */}
                                                            <label className="flex items-center gap-2 cursor-pointer group/chk shrink-0">
                                                                <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${reg.attended ? 'bg-green-500 border-green-500 text-white' : 'border-gray-300 bg-white group-hover/chk:border-green-400'}`}>
                                                                    {reg.attended && <HiOutlineCheck className="w-3.5 h-3.5" />}
                                                                </div>
                                                                <input
                                                                    type="checkbox"
                                                                    className="hidden"
                                                                    checked={!!reg.attended}
                                                                    onChange={(e) => handleMarkAttendance(reg.id, e.target.checked)}
                                                                />
                                                                <span className={`text-sm font-medium whitespace-nowrap ${reg.attended ? 'text-green-700' : 'text-gray-500'}`}>Katıldı</span>
                                                            </label>

                                                            {/* Paid Checkbox - Temporarily Hidden
                                                            <label className="flex items-center gap-2 cursor-pointer group/chk shrink-0">
                                                                <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${reg.paid ? 'bg-blue-500 border-blue-500 text-white' : 'border-gray-300 bg-white group-hover/chk:border-blue-400'}`}>
                                                                    {reg.paid && <HiOutlineCheck className="w-3.5 h-3.5" />}
                                                                </div>
                                                                <input
                                                                    type="checkbox"
                                                                    className="hidden"
                                                                    checked={!!reg.paid}
                                                                    onChange={(e) => handleRegistrationUpdate(reg.id, 'paid', e.target.checked)}
                                                                />
                                                                <span className={`text-sm font-medium whitespace-nowrap ${reg.paid ? 'text-blue-700' : 'text-gray-500'}`}>Ödedi</span>
                                                            </label>
                                                            */}
                                                        </div>

                                                        <div className="text-xs font-bold text-brand-primary bg-brand-primary/5 px-2 py-1 rounded">
                                                            {reg.guestCount} Kişi
                                                        </div>
                                                        <button
                                                            onClick={() => handleRemoveRegistration(reg.id)}
                                                            className="p-2 text-gray-400 hover:text-red-500 transition-colors"
                                                        >
                                                            <HiOutlineTrash className="w-5 h-5" />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>

                                            {selectedRegistrationIds.size > 0 && (
                                                <div className="fixed bottom-6 right-6 z-[60]">
                                                    <button
                                                        onClick={handleBulkRemoveRegistrations}
                                                        className="px-6 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-colors shadow-2xl shadow-red-600/30 flex items-center gap-2"
                                                    >
                                                        <HiOutlineTrash className="w-5 h-5" />
                                                        Seçilenleri Kaldır ({selectedRegistrationIds.size})
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="text-center py-12 text-gray-500">
                                            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4 text-gray-400">
                                                <HiOutlineUser className="w-8 h-8" />
                                            </div>
                                            <h3 className="text-lg font-medium text-gray-900 mb-1">Henüz Kayıt Yok</h3>
                                            <p className="text-sm">Bu atölyeye henüz kimse kayıt olmamış.</p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                )
            }

            {/* User Selection Modal (Existing Customers) */}
            {
                isUserSelectionModalOpen && (
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
                        <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col h-[600px]">
                            <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900">KATILIMCI EKLE</h3>
                                    <p className="text-sm text-gray-500">Kayıtlı kullanıcılar arasından seçim yapın</p>
                                </div>
                                <div className="flex items-center gap-3">
                                    <button
                                        onClick={() => {
                                            setIsUserSelectionModalOpen(false);
                                            setIsAddParticipantModalOpen(true);
                                            setMultiParticipants([{ name: '', phone: '', email: '' }]);
                                        }}
                                        className="px-4 py-2 bg-brand-primary/10 text-brand-primary rounded-lg text-sm font-bold hover:bg-brand-primary/20 transition-colors"
                                    >
                                        Yeni Katılımcı Girişi
                                    </button>
                                    <button onClick={() => setIsUserSelectionModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                        <HiOutlineXMark className="w-6 h-6" />
                                    </button>
                                </div>
                            </div>

                            <div className="p-4 border-b border-gray-50 bg-gray-50/50">
                                <div className="relative">
                                    <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                                    <input
                                        type="text"
                                        placeholder="Kullanıcı ara (isim, email, telefon)..."
                                        className="w-full pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-primary/50 text-sm"
                                        value={userSearchQuery}
                                        onChange={e => setUserSearchQuery(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="flex-1 overflow-y-auto p-2">
                                <div className="divide-y divide-gray-50">
                                    {customers
                                        .filter(c =>
                                            c.name.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
                                            c.email.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
                                            (c.phone && c.phone.includes(userSearchQuery))
                                        )
                                        .map(customer => (
                                            <div key={customer.id} className="flex items-center gap-3 p-3 hover:bg-gray-50 rounded-xl transition-colors group">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedCustomerIds.has(customer.id)}
                                                    onChange={() => toggleCustomerSelection(customer.id)}
                                                    className="w-5 h-5 rounded border-gray-300 text-brand-primary focus:ring-brand-primary cursor-pointer"
                                                />
                                                <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center font-bold text-gray-500 group-hover:bg-brand-primary/10 group-hover:text-brand-primary transition-colors">
                                                    {customer.name.charAt(0)}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="font-bold text-sm text-gray-900 truncate">{customer.name}</div>
                                                    <div className="flex flex-col sm:flex-row sm:gap-4">
                                                        <div className="text-[11px] text-gray-500 truncate">{customer.email}</div>
                                                        <div className="text-[11px] text-gray-500">{customer.phone || '-'}</div>
                                                    </div>
                                                </div>
                                            </div>
                                        ))
                                    }
                                </div>
                            </div>

                            <div className="p-6 border-t border-gray-100 flex justify-end gap-3 bg-gray-50/50">
                                <button
                                    onClick={() => setIsUserSelectionModalOpen(false)}
                                    className="px-6 py-2 text-gray-600 font-bold hover:text-gray-800 transition-colors"
                                >
                                    İPTAL
                                </button>
                                <button
                                    onClick={handleAddExistingCustomers}
                                    disabled={selectedCustomerIds.size === 0}
                                    className={`px-8 py-2 rounded-xl font-bold shadow-lg transition-all ${selectedCustomerIds.size > 0
                                        ? 'bg-brand-primary text-white shadow-brand-primary/20 hover:scale-105 active:scale-95'
                                        : 'bg-gray-200 text-gray-400 cursor-not-allowed shadow-none'
                                        }`}
                                >
                                    EKLE ({selectedCustomerIds.size})
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* New Participant Modal (Dynamic) */}
            {
                isAddParticipantModalOpen && (
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
                        <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                            <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900">YENİ KATILIMCI GİRİŞİ</h3>
                                    <p className="text-sm text-gray-500">Katılımcı bilgilerini sisteme kaydedin</p>
                                </div>
                                <button onClick={() => setIsAddParticipantModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                    <HiOutlineXMark className="w-6 h-6" />
                                </button>
                            </div>

                            <div className="p-6 border-b border-gray-50 bg-gray-50/30">
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">KİŞİ SAYISI</label>
                                <div className="flex items-center gap-4">
                                    <input
                                        type="number"
                                        min="1"
                                        required
                                        className="w-24 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50 font-bold"
                                        value={multiParticipants.length}
                                        onChange={e => {
                                            const count = parseInt(e.target.value) || 1;
                                            const newParticipants = [...multiParticipants];
                                            if (count > multiParticipants.length) {
                                                for (let i = multiParticipants.length; i < count; i++) {
                                                    newParticipants.push({ name: '', phone: '', email: '' });
                                                }
                                            } else {
                                                newParticipants.length = count;
                                            }
                                            setMultiParticipants(newParticipants);
                                        }}
                                    />
                                    <span className="text-sm text-gray-500 italic">Girilen kişi sayısına göre form alanları güncellenir.</span>
                                </div>
                            </div>

                            <form onSubmit={handleAddParticipant} className="flex-1 overflow-y-auto p-6 space-y-8">
                                {multiParticipants.map((p, index) => (
                                    <div key={index} className="space-y-4 animate-in fade-in slide-in-from-top-2">
                                        <div className="flex items-center gap-2">
                                            <div className="w-6 h-6 bg-brand-primary text-white text-xs font-bold rounded-full flex items-center justify-center">
                                                {index + 1}
                                            </div>
                                            <div className="text-sm font-bold text-gray-700 uppercase tracking-wide">
                                                {index === 0 ? 'Ana Katılımcı' : `${index + 1}. Katılımcı`}
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div className="sm:col-span-2">
                                                <label className="block text-xs font-medium text-gray-500 mb-1">AD SOYAD (Zorunlu)</label>
                                                <input
                                                    type="text"
                                                    required
                                                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50 text-sm"
                                                    value={p.name}
                                                    onChange={e => {
                                                        const updated = [...multiParticipants];
                                                        updated[index].name = e.target.value;
                                                        setMultiParticipants(updated);
                                                    }}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-medium text-gray-500 mb-1">TELEFON (Zorunlu)</label>
                                                <input
                                                    type="tel"
                                                    required
                                                    placeholder="05..."
                                                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50 text-sm"
                                                    value={p.phone}
                                                    onChange={e => {
                                                        const updated = [...multiParticipants];
                                                        updated[index].phone = e.target.value;
                                                        setMultiParticipants(updated);
                                                    }}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-medium text-gray-500 mb-1">E-POSTA (Opsiyonel)</label>
                                                <input
                                                    type="email"
                                                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50 text-sm"
                                                    value={p.email}
                                                    onChange={e => {
                                                        const updated = [...multiParticipants];
                                                        updated[index].email = e.target.value;
                                                        setMultiParticipants(updated);
                                                    }}
                                                />
                                            </div>
                                        </div>

                                        {index < multiParticipants.length - 1 && <div className="border-b border-gray-100 pt-4" />}
                                    </div>
                                ))}

                                <button
                                    type="submit"
                                    className="w-full py-4 bg-brand-primary text-white rounded-xl hover:bg-brand-primary/90 transition-all font-bold shadow-lg shadow-brand-primary/20 mt-4 active:scale-95 sticky bottom-0"
                                >
                                    KATILIMCILARI KAYDET VE EKLE
                                </button>
                            </form>
                        </div>
                    </div>
                )
            }
            {/* Define Monthly Workshop Modal */}
            {
                isDefineWorkshopModalOpen && (
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
                        <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                            <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900">AYLIK ATÖLYE TANIMLA</h3>
                                    <p className="text-sm text-gray-500">4 haftalık paket olarak satılacak atölye serisi oluşturun</p>
                                </div>
                                <button onClick={() => setIsDefineWorkshopModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                    <HiOutlineXMark className="w-6 h-6" />
                                </button>
                            </div>

                            <form onSubmit={handleSaveDefinition} className="flex-1 overflow-y-auto p-6 space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">ATÖLYE ADI</label>
                                            <input
                                                type="text"
                                                required
                                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                                value={newDefinition.name}
                                                onChange={e => setNewDefinition({ ...newDefinition, name: e.target.value })}
                                                placeholder="Örn: Seramik Başlangıç"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">AYLIK ÜCRET (₺)</label>
                                            <input
                                                type="number"
                                                required
                                                step="50"
                                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                                value={newDefinition.price}
                                                onChange={e => setNewDefinition({ ...newDefinition, price: e.target.value })}
                                                placeholder="0.00"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">GÖRSEL URL</label>
                                            <input
                                                type="text"
                                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50 text-sm"
                                                value={newDefinition.image}
                                                onChange={e => setNewDefinition({ ...newDefinition, image: e.target.value })}
                                                placeholder="https://..."
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">AÇIKLAMA</label>
                                            <textarea
                                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                                rows={3}
                                                value={newDefinition.description}
                                                onChange={e => setNewDefinition({ ...newDefinition, description: e.target.value })}
                                                placeholder="Atölye içeriği hakkında bilgi..."
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-3">HAFTALIK PROGRAM</label>
                                        <div className="space-y-3 bg-gray-50 p-4 rounded-xl border border-gray-100">
                                            {[1, 2, 3, 4, 5, 6, 7].map(day => (
                                                <div key={day} className={`p-3 rounded-lg border transition-all ${scheduleSelection[day].selected
                                                    ? 'bg-white border-brand-primary shadow-sm'
                                                    : 'bg-transparent border-transparent hover:bg-gray-100'
                                                    }`}>
                                                    <div className="flex items-center gap-3">
                                                        <input
                                                            type="checkbox"
                                                            checked={scheduleSelection[day].selected}
                                                            onChange={() => toggleScheduleDay(day)}
                                                            className="w-4 h-4 rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                                                        />
                                                        <span className={`text-sm font-medium w-10 ${scheduleSelection[day].selected ? 'text-brand-primary' : 'text-gray-500'}`}>
                                                            {WEEKDAYS[day - 1]}
                                                        </span>

                                                        {scheduleSelection[day].selected && (
                                                            <div className="flex items-center gap-2 flex-1 animate-in fade-in slide-in-from-left-2">
                                                                <input
                                                                    type="time"
                                                                    value={scheduleSelection[day].time}
                                                                    onChange={e => updateScheduleTime(day, 'time', e.target.value)}
                                                                    className="px-2 py-1 border border-gray-200 rounded text-sm w-20 focus:outline-none focus:border-brand-primary"
                                                                />
                                                                <span className="text-gray-400">-</span>
                                                                <input
                                                                    type="time"
                                                                    value={scheduleSelection[day].endTime}
                                                                    onChange={e => updateScheduleTime(day, 'endTime', e.target.value)}
                                                                    className="px-2 py-1 border border-gray-200 rounded text-sm w-20 focus:outline-none focus:border-brand-primary"
                                                                />
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                        <p className="text-xs text-gray-500 mt-2">
                                            Seçilen gün ve saatlerde önümüzdeki 6 ay için otomatik atölye oluşturulacaktır.
                                        </p>
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    className="w-full py-4 bg-brand-primary text-white rounded-xl hover:bg-brand-primary/90 transition-all font-bold shadow-lg shadow-brand-primary/20 mt-4 active:scale-95 sticky bottom-0"
                                >
                                    PAKETİ OLUŞTUR VE YAYINLA
                                </button>
                            </form>
                        </div>
                    </div>
                )
            }

            {/* Definition Registration Modal */}
            {
                isRegisterDefinitionModalOpen && selectedDefinitionForRegistration && (
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[80] flex items-center justify-center p-4">
                        <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                            <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900">PAKET SATIŞI</h3>
                                    <p className="text-sm text-gray-500">{selectedDefinitionForRegistration.name}</p>
                                </div>
                                <button onClick={() => setIsRegisterDefinitionModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                    <HiOutlineXMark className="w-6 h-6" />
                                </button>
                            </div>

                            <form onSubmit={handleConfirmDefinitionRegistration} className="p-6 space-y-4 overflow-y-auto">
                                {/* User Search */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">KULLANICI SEÇİMİ</label>
                                    <input
                                        type="text"
                                        placeholder="İsim veya telefon ile ara..."
                                        className="w-full px-3 py-2 border border-blue-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50 text-sm mb-2"
                                        value={defRegSearchQuery}
                                        onChange={e => setDefRegSearchQuery(e.target.value)}
                                    />
                                    <div className="border border-gray-200 rounded-xl max-h-40 overflow-y-auto divide-y divide-gray-50">
                                        {customers
                                            .filter(c =>
                                                c.name.toLowerCase().includes(defRegSearchQuery.toLowerCase()) ||
                                                (c.phone && c.phone.includes(defRegSearchQuery))
                                            )
                                            .slice(0, 10) // Limit to 10
                                            .map(c => (
                                                <div
                                                    key={c.id}
                                                    onClick={() => setDefRegSelectedUser(c)}
                                                    className={`p-2 text-sm cursor-pointer hover:bg-gray-50 flex items-center justify-between ${defRegSelectedUser?.id === c.id ? 'bg-blue-50 text-blue-700' : ''}`}
                                                >
                                                    <span>{c.name}</span>
                                                    {defRegSelectedUser?.id === c.id && <HiOutlineCheck className="w-4 h-4" />}
                                                </div>
                                            ))
                                        }
                                        {customers.length === 0 && <p className="p-2 text-xs text-gray-400 text-center">Kayıtlı müşteri bulunamadı.</p>}
                                    </div>
                                    {defRegSelectedUser && (
                                        <div className="mt-2 text-xs text-green-600 font-bold">
                                            Seçilen: {defRegSelectedUser.name}
                                        </div>
                                    )}
                                </div>

                                {/* Date Selection */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">BAŞLANGIÇ TARİHİ</label>
                                    <input
                                        type="date"
                                        required
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={defRegDate}
                                        onChange={e => setDefRegDate(e.target.value)}
                                    />
                                    <p className="text-xs text-gray-500 mt-1">
                                        Paket, bu tarihten sonraki ilk uygun dersten başlayarak 4 hafta (4 ders) tanımlanacaktır.
                                    </p>
                                </div>

                                <button
                                    type="submit"
                                    disabled={!defRegSelectedUser}
                                    className={`w-full py-3 rounded-xl font-bold shadow-lg transition-all mt-4 ${defRegSelectedUser
                                        ? 'bg-brand-primary text-white shadow-brand-primary/20 hover:bg-brand-primary/90'
                                        : 'bg-gray-200 text-gray-400 cursor-not-allowed shadow-none'
                                        }`}
                                >
                                    SATIŞI TAMAMLA & TOKEN OLUŞTUR
                                </button>
                            </form>
                        </div>
                    </div>
                )
            }
            {/* Frozen Customer Selection Modal */}
            {
                isAddFrozenModalOpen && (
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
                        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
                            <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col h-[600px]">
                                <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-blue-50/50">
                                    <div>
                                        <h3 className="text-xl font-bold text-blue-900 flex items-center gap-2">
                                            <HiOutlinePause className="w-6 h-6" />
                                            DONDURULMUŞ ÜYE EKLE
                                        </h3>
                                        <p className="text-sm text-blue-600">Dondurulmuş hakkı olan bir üyeyi seçin ve bu derse ekleyin.</p>
                                    </div>
                                    <button onClick={() => setIsAddFrozenModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                        <HiOutlineXMark className="w-6 h-6" />
                                    </button>
                                </div>

                                <div className="p-4 border-b border-gray-50 bg-gray-50/50">
                                    <div className="relative">
                                        <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                                        <input
                                            type="text"
                                            placeholder="Üye ara (isim, email, telefon)..."
                                            className="w-full pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 text-sm"
                                            value={userSearchQuery}
                                            onChange={e => setUserSearchQuery(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div className="flex-1 overflow-y-auto p-2">
                                    <div className="divide-y divide-gray-50">
                                        {customers
                                            .filter(c =>
                                                c.name.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
                                                c.email.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
                                                (c.phone && c.phone.includes(userSearchQuery))
                                            )
                                            .map(customer => (
                                                <div
                                                    key={customer.id}
                                                    className="flex items-center gap-3 p-3 hover:bg-blue-50 rounded-xl transition-colors group cursor-pointer"
                                                    onClick={() => {
                                                        if (window.confirm(`${customer.name} adlı üyenin dondurulmuş hakkını çözüp bu derse eklemek istiyor musunuz?`)) {
                                                            handleAddFrozenCustomer(customer.id);
                                                        }
                                                    }}
                                                >
                                                    <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center font-bold text-blue-600 group-hover:bg-blue-200 transition-colors">
                                                        {customer.name.charAt(0)}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="font-bold text-sm text-gray-900 truncate">{customer.name}</div>
                                                        <div className="flex flex-col sm:flex-row sm:gap-4">
                                                            <div className="text-[11px] text-gray-500 truncate">{customer.email}</div>
                                                            <div className="text-[11px] text-gray-500">{customer.phone || '-'}</div>
                                                        </div>
                                                    </div>
                                                    <button className="px-3 py-1 bg-white border border-blue-200 text-blue-600 text-xs font-bold rounded-lg shadow-sm group-hover:bg-blue-600 group-hover:text-white transition-all">
                                                        SEÇ & EKLE
                                                    </button>
                                                </div>
                                            ))
                                        }
                                    </div>
                                </div>

                                <div className="p-4 bg-gray-50 text-xs text-center text-gray-500">
                                    Not: Sadece ilgili atölye tanımına ait dondurulmuş hakkı olan üyeler başarıyla eklenebilir. Hakkı olmayanlar için hata mesajı gösterilir.
                                </div>
                            </div>
                        </div>
                    </div>
                )
            }
        </div >

    );
}
