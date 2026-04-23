
import React, { useState, useEffect } from 'react';
import {
    HiOutlineMagnifyingGlass,
    HiOutlinePlus,
    HiOutlineArrowUpTray,
    HiOutlinePencilSquare,
    HiOutlineTrash,
    HiOutlineXMark,
    HiOutlinePhoto,
    HiOutlineInformationCircle,
    HiOutlineCube,
    HiOutlineSquares2X2,
    HiOutlineStar,
    HiStar
} from "react-icons/hi2";
import {
    productsAPI,
    customersAPI,
    stocksAPI,
    categoriesAPI,
    workshopDefinitionsAPI,
    workshopsAPI,
    type Product,
    type Customer,
    type Stock,
    type Category,
    type WorkshopDefinition,
    type Workshop
} from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';

export default function ContentPage() {
    const { showToast } = useToast();
    const { showConfirm, showAlert } = useConfirm();
    const [activeSection, setActiveSection] = useState<'menu' | 'workshops' | 'urunler'>('menu');
    const [selectedCategory, setSelectedCategory] = useState('Tümü');
    const [searchQuery, setSearchQuery] = useState('');
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isAddCategoryModalOpen, setIsAddCategoryModalOpen] = useState(false);
    const [isBulkUploadModalOpen, setIsBulkUploadModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<any>(null);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState<any>(null);
    const [isDeleteCategoryModalOpen, setIsDeleteCategoryModalOpen] = useState(false);
    const [categoryToDelete, setCategoryToDelete] = useState<any>(null);
    const [newCategoryName, setNewCategoryName] = useState('');
    const [newCategoryType, setNewCategoryType] = useState<'menu' | 'urunler'>('urunler');
    const [loading, setLoading] = useState(true);
    const [menuItems, setMenuItems] = useState<Product[]>([]);
    const [prioritizedProducts, setPrioritizedProducts] = useState<Product[]>([]);
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [stocks, setStocks] = useState<Stock[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [workshopDefinitions, setWorkshopDefinitions] = useState<WorkshopDefinition[]>([]);
    const [workshops, setWorkshops] = useState<Workshop[]>([]);
    const [isEditingFavorites, setIsEditingFavorites] = useState(false);

    const [newItem, setNewItem] = useState({
        name: '',
        category: '',
        price: '',
        description: '',
        image: '',
        stockId: ''
    });
    const [newItemType, setNewItemType] = useState<'menu' | 'urunler'>('menu');

    // Load data on mount
    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const [productsData, customersData, stocksData, categoriesData, posSortedData, defsData, workshopsData] = await Promise.all([
                productsAPI.getAll(),
                customersAPI.getAll(),
                stocksAPI.getAll(),
                categoriesAPI.getAll().catch(() => []),
                productsAPI.getPosSorted().catch(() => ({ prioritized: [], alphabetical: [] })),
                workshopDefinitionsAPI.getAll().catch(() => []),
                workshopsAPI.getAll().catch(() => [])
            ]);
            setMenuItems(productsData);
            setPrioritizedProducts(posSortedData.prioritized || []);
            setCategories(categoriesData);
            setCustomers(customersData);
            setStocks(stocksData);
            setWorkshopDefinitions(defsData);
            setWorkshops(workshopsData);
        } catch (error) {
            console.error('Failed to load data:', error);
            showAlert('Veriler yüklenemedi.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleToggleShortcut = async (product: any) => {
        const isCurrentlyShortcut = prioritizedProducts.some(p => p.id === product.id);
        const newVal = !isCurrentlyShortcut;
        try {
            await productsAPI.setShortcut(product.id, newVal);
            showToast(newVal ? `"${product.name}" Sık Kullanılanlara eklendi` : `"${product.name}" kaldırıldı`, newVal ? 'success' : 'info');
            loadData();
        } catch (e) {
            showAlert('Hata oluştu.', 'error');
        }
    };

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
            setNewItem({ name: '', category: '', price: '', description: '', image: '', stockId: '' });
            showToast('Ürün başarıyla eklendi', 'success');
        } catch (error) {
            showAlert('Ürün eklenemedi: ' + (error as Error).message, 'error');
        }
    };

    const handleAddCategory = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await categoriesAPI.create(newCategoryName, newCategoryType);
            await loadData();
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
                description: editingItem.description,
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

    const handleDeleteCategoryClick = (categoryName?: string) => {
        const targetName = typeof categoryName === 'string' ? categoryName : selectedCategory;
        const cat = categories.find(c => c.name === targetName);
        if (cat) {
            setCategoryToDelete(cat);
            setIsDeleteCategoryModalOpen(true);
        }
    };

    const handleConfirmDeleteCategory = async () => {
        try {
            await categoriesAPI.delete(categoryToDelete.id);
            await loadData();
            setIsDeleteCategoryModalOpen(false);
            setCategoryToDelete(null);
            setSelectedCategory('Tümü');
            showToast('Kategori silindi', 'success');
        } catch (error) {
            showAlert('Kategori silinemedi: ' + (error as Error).message, 'error');
        }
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

            if (isEditModalOpen && editingItem) {
                setEditingItem((prev: any) => ({ ...prev, [fieldName]: data.url }));
            } else if (isAddModalOpen) {
                setNewItem((prev: any) => ({ ...prev, [fieldName]: data.url }));
            }
        } catch (error) {
            console.error('Upload error:', error);
            showAlert('Fotoğraf yüklenemedi: ' + (error as Error).message, 'error');
        }
    };

    // Filters and Logic
    const menuCategories = categories.filter(c => c.type === 'menu').map(c => (c.name || '').trim().toLocaleLowerCase('tr-TR'));
    const urunlerCategories = categories.filter(c => c.type === 'urunler').map(c => (c.name || '').trim().toLocaleLowerCase('tr-TR'));

    const isMenuProduct = (p: Product) => {
        const pCat = (p.category || '').trim().toLocaleLowerCase('tr-TR');
        if (menuCategories.includes(pCat)) return true;
        if (urunlerCategories.includes(pCat)) return false;
        return true; // Default to menu for unknown categories
    };

    const activeProducts = menuItems.filter(item => {
        return activeSection === 'urunler' ? !isMenuProduct(item) : isMenuProduct(item);
    });

    const categoriesInTab = categories.filter(c => activeSection === 'urunler' ? c.type !== 'menu' : c.type === 'menu').map(c => c.name);
    const actualProductCategories = Array.from(new Set(activeProducts.map(p => (p.category || '').trim())));

    // Include all categories in the tab, plus any ghost categories that exist in products but not DB
    const availableCategories: string[] = Array.from(new Set([
        ...categoriesInTab,
        ...actualProductCategories.filter(pc => pc !== '')
    ]));

    const modalAddCategories = categories.filter(c => newItemType === 'urunler' ? c.type !== 'menu' : c.type === 'menu').map(c => c.name);

    const filteredItems = activeProducts.filter(item => {
        const itemCat = (item.category || '').trim().toLocaleLowerCase('tr-TR');
        const selCat = (selectedCategory || '').trim().toLocaleLowerCase('tr-TR');
        const matchesCategory = selectedCategory === 'Tümü' || itemCat === selCat;
        const matchesSearch = item.name.toLocaleLowerCase('tr-TR').includes(searchQuery.toLocaleLowerCase('tr-TR'));
        return matchesCategory && matchesSearch;
    });

    // Workshop Grouping
    const groupedWorkshops = workshopDefinitions.filter(def => def.active).map(def => {
        const relatedWorkshops = workshops.filter(w => w.definitionId === def.id || w.title === def.name);
        const upcomingWorkshops = relatedWorkshops
            .filter(w => new Date(`${w.date}T${w.time}`) > new Date())
            .sort((a, b) => new Date(`${a.date}T${a.time}`).getTime() - new Date(`${b.date}T${b.time}`).getTime());

        return {
            ...def,
            upcoming: upcomingWorkshops[0] || null
        };
    }).filter(def => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Hide if it has past sessions but NO upcoming sessions
        const related = workshops.filter(w => w.definitionId === def.id || w.title === def.name);
        if (related.length > 0 && def.upcoming === null) return false;

        // Also hide if it has explicitly scheduled dates and ALL are in the past
        if (def.schedules && def.schedules.length > 0) {
            const hasDates = def.schedules.some((s: any) => !!s.date);
            if (hasDates) {
                const hasUpcomingDate = def.schedules.some((s: any) => s.date && new Date(s.date) >= today);
                if (!hasUpcomingDate) return false;
            }
        }

        return true;
    });

    const scrollToSection = (id: string, section: 'menu' | 'workshops' | 'urunler') => {
        setActiveSection(section);
        setTimeout(() => {
            const el = document.getElementById(id);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800">İÇERİK YÖNETİM MERKEZİ</h2>
                    <p className="text-gray-500 text-sm">Menü ve ürünlerinizi yönetin</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <button
                        onClick={() => {
                            const initialType = activeSection === 'urunler' ? 'urunler' : 'menu';
                            setNewItemType(initialType);
                            const cats = categories.filter(c => initialType === 'urunler' ? c.type !== 'menu' : c.type === 'menu').map(c => c.name);
                            setNewItem({ name: '', category: cats.length > 0 ? cats[0] : '', price: '', description: '', image: '', stockId: '' });
                            setIsAddModalOpen(true);
                        }}
                        className="px-4 py-2 bg-brand-primary text-white rounded-lg text-sm font-medium hover:bg-brand-primary/90 flex items-center gap-2"
                    >
                        <HiOutlinePlus className="w-4 h-4" /> Öge Ekle
                    </button>
                    <button onClick={() => setIsAddCategoryModalOpen(true)} className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 flex items-center gap-2">
                        <HiOutlinePlus className="w-4 h-4" /> Kategori Ekle
                    </button>
                    <button onClick={() => setIsBulkUploadModalOpen(true)} className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 flex items-center gap-2">
                        <HiOutlineArrowUpTray className="w-4 h-4" /> Toplu Yükle
                    </button>
                </div>
            </div>

            {/* Top-level Persistent Navigation */}
            <div className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-gray-200 -mx-6 px-6 py-4 mb-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-4 max-w-7xl mx-auto">
                    <div className="flex gap-1 bg-gray-100 p-1 rounded-xl">
                        <button
                            onClick={() => scrollToSection('section-menu', 'menu')}
                            className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all ${activeSection === 'menu' ? 'bg-white text-brand-primary shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            MENÜ
                        </button>
                        <button
                            onClick={() => scrollToSection('section-workshops', 'workshops')}
                            className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all ${activeSection === 'workshops' ? 'bg-white text-brand-primary shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            ATÖLYELER
                        </button>
                        <button
                            onClick={() => scrollToSection('section-products', 'urunler')}
                            className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all ${activeSection === 'urunler' ? 'bg-white text-brand-primary shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            ÜRÜNLER
                        </button>
                    </div>

                    <div className="flex gap-2">
                        <button
                            onClick={() => {
                                const initialType = activeSection === 'urunler' ? 'urunler' : 'menu';
                                setNewItemType(initialType);
                                const cats = categories.filter(c => initialType === 'urunler' ? c.type !== 'menu' : c.type === 'menu').map(c => c.name);
                                setNewItem({ name: '', category: cats.length > 0 ? cats[0] : '', price: '', description: '', image: '', stockId: '' });
                                setIsAddModalOpen(true);
                            }}
                            className="bg-brand-primary text-white p-2.5 rounded-xl shadow-lg shadow-brand-primary/20 hover:scale-105 active:scale-95 transition-all"
                        >
                            <HiOutlinePlus className="w-5 h-5" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Sık Kullanılanlar (Frequently Used) - Persistent at top */}
            <div className="bg-gradient-to-r from-brand-primary/10 to-transparent p-4 rounded-2xl border border-brand-primary/10">
                <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-black text-brand-primary uppercase tracking-widest flex items-center gap-2">
                        <HiOutlineSquares2X2 className="w-4 h-4" /> Sık Kullanılanlar
                    </h3>
                    <button
                        onClick={() => setIsEditingFavorites(v => !v)}
                        className={`text-[10px] font-black px-3 py-1.5 rounded-lg transition-all ${isEditingFavorites
                            ? 'bg-brand-primary text-white'
                            : 'bg-white border border-gray-200 text-gray-500 hover:border-brand-primary hover:text-brand-primary'
                            }`}
                    >
                        {isEditingFavorites ? 'Bitti' : 'Düzenle'}
                    </button>
                </div>
                <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none">
                    {prioritizedProducts.map(product => (
                        <div key={`fav-${product.id}`} className="relative min-w-[140px] shrink-0">
                            <div className="w-full p-3 bg-white border border-gray-100 rounded-xl shadow-sm text-left flex flex-col gap-2">
                                <div className="w-full h-20 rounded-lg overflow-hidden bg-gray-50">
                                    <img src={product.image} className="w-full h-full object-cover" alt="" />
                                </div>
                                <div className="font-bold text-gray-800 text-xs line-clamp-1">{product.name}</div>
                                <div className="text-brand-primary font-black text-xs">₺{product.price}</div>
                            </div>
                            {isEditingFavorites && (
                                <button
                                    onClick={() => handleToggleShortcut(product)}
                                    className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center shadow-md hover:scale-110 transition-all z-10"
                                >
                                    <HiOutlineXMark className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>
                    ))}
                    {prioritizedProducts.length === 0 && (
                        <div className="py-6 text-center text-xs text-gray-400 font-bold w-full italic">
                            Henüz ürün eklenmedi. Düzenle'ye tıklayarak ekleyin.
                        </div>
                    )}
                </div>
            </div>

            {/* Search and Filter */}
            <div className="flex flex-col md:flex-row gap-4">
                <div className="relative flex-1">
                    <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                    <input
                        type="text"
                        placeholder="Ürün veya kategori ara..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                    />
                </div>
                <div className="flex gap-2">
                    <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        className="px-4 py-2 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                    >
                        <option value="Tümü">Tüm Kategoriler</option>
                        {availableCategories.map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                        ))}
                    </select>
                    {selectedCategory !== 'Tümü' && (
                        <button
                            onClick={handleDeleteCategoryClick}
                            className="p-2 text-red-600 bg-white border border-gray-200 hover:bg-red-50 hover:border-red-200 rounded-lg transition-colors"
                            title="Kategoriyi Sil"
                        >
                            <HiOutlineTrash className="w-5 h-5" />
                        </button>
                    )}
                </div>
            </div>

            {/* Dynamic Content Sections */}
            <div className="space-y-12">
                {/* MENU SECTION */}
                <section id="section-menu" className="scroll-mt-32 space-y-6">
                    <div className="flex items-center justify-between border-b-2 border-gray-100 pb-2">
                        <h2 className="text-xl font-black text-gray-800 tracking-tight">MENÜ YÖNETİMİ</h2>
                        <div className="flex gap-2">
                            {['Tümü', ...categories.filter(c => c.type === 'menu').map(c => c.name)].map(cat => (
                                <div key={cat} className="flex items-center">
                                    <button
                                        onClick={() => { setSelectedCategory(cat); setActiveSection('menu'); }}
                                        className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 ${selectedCategory === cat && activeSection === 'menu' ? 'bg-brand-primary text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                                    >
                                        {cat}
                                        {selectedCategory === cat && cat !== 'Tümü' && (
                                            <div 
                                                onClick={(e) => { e.stopPropagation(); handleDeleteCategoryClick(cat); }}
                                                className="hover:text-red-200 bg-white/20 rounded-full p-0.5"
                                                title="Kategoriyi Sil"
                                            >
                                                <HiOutlineXMark className="w-3 h-3" />
                                            </div>
                                        )}
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                    {activeSection === 'menu' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {filteredItems.map(item => {
                                const isFav = prioritizedProducts.some(p => p.id === item.id);
                                return (
                                    <div key={item.id} className={`bg-white rounded-2xl border shadow-sm overflow-hidden hover:shadow-md transition-all group p-4 flex gap-4 ${isFav ? 'border-brand-primary/30' : 'border-gray-100'}`}>
                                        <div className="w-24 h-24 rounded-xl overflow-hidden bg-gray-100 shrink-0">
                                            <img src={item.image} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" alt="" />
                                        </div>
                                        <div className="flex-1 flex flex-col justify-between py-1">
                                            <div>
                                                <div className="flex justify-between items-start">
                                                    <div className="text-xs font-black text-brand-primary uppercase tracking-widest">{item.category}</div>
                                                    <div className="flex gap-1 items-center">
                                                        <button
                                                            onClick={() => handleToggleShortcut(item)}
                                                            title={isFav ? 'Sık Kullanılanlardan Çıkar' : 'Sık Kullanılanlara Ekle'}
                                                            className={`p-1.5 rounded-lg transition-colors ${isFav ? 'text-amber-400 bg-amber-50 hover:bg-amber-100' : 'text-gray-300 hover:text-amber-400 hover:bg-amber-50'}`}
                                                        >
                                                            {isFav ? <HiStar className="w-4 h-4" /> : <HiOutlineStar className="w-4 h-4" />}
                                                        </button>
                                                        <button onClick={() => handleEditClick(item)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"><HiOutlinePencilSquare className="w-4 h-4" /></button>
                                                        <button onClick={() => handleDeleteClick(item)} className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"><HiOutlineTrash className="w-4 h-4" /></button>
                                                    </div>
                                                </div>
                                                <div className="font-bold text-gray-900 mt-1 line-clamp-1">{item.name}</div>
                                            </div>
                                            <div className="text-lg font-black text-gray-800">₺{item.price}</div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* WORKSHOPS SECTION */}
                <section id="section-workshops" className="scroll-mt-32 space-y-6">
                    <div className="flex items-center justify-between border-b-2 border-gray-100 pb-2">
                        <h2 className="text-xl font-black text-gray-800 tracking-tight">ATÖLYELER</h2>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {groupedWorkshops.map(def => (
                            <div key={def.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md transition-all group p-4 flex flex-col gap-4">
                                <div className="flex gap-4">
                                    <div className="w-24 h-24 rounded-xl overflow-hidden bg-gray-100 shrink-0">
                                        <img src={def.image || 'https://images.unsplash.com/photo-1452860606245-08befc0ff44b?w=400'} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" alt="" />
                                    </div>
                                    <div className="flex-1 py-1">
                                        <div className="text-xs font-black text-brand-primary uppercase tracking-widest">{def.type === 'monthly' ? 'Aylık Atölye' : 'Özel Atölye'}</div>
                                        <div className="font-extrabold text-gray-900 mt-1 line-clamp-2 leading-tight">{def.name}</div>
                                        <div className="text-lg font-black text-gray-800 mt-2">₺{def.price}</div>
                                    </div>
                                </div>
                                <div className="mt-auto pt-4 border-t border-gray-50 flex items-center justify-between">
                                    <div className="flex flex-col">
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Sıradaki Oturum</span>
                                        <span className="text-xs font-bold text-gray-700">
                                            {def.upcoming ? `${new Date(def.upcoming.date).toLocaleDateString('tr-TR')} - ${def.upcoming.time}` : 'Planlanmış oturum yok'}
                                        </span>
                                    </div>
                                    <div className="flex gap-2">
                                        <button onClick={() => window.location.href = '/admin/workshop-definitions'} className="p-2 bg-brand-primary/5 text-brand-primary rounded-xl hover:bg-brand-primary/10 transition-all">
                                            <HiOutlineSquares2X2 className="w-5 h-5" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* PRODUCTS SECTION */}
                <section id="section-products" className="scroll-mt-32 space-y-6">
                    <div className="flex items-center justify-between border-b-2 border-gray-100 pb-2">
                        <h2 className="text-xl font-black text-gray-800 tracking-tight">ÜRÜN YÖNETİMİ</h2>
                        <div className="flex gap-2">
                            {['Tümü', ...categories.filter(c => c.type !== 'menu').map(c => c.name)].map(cat => (
                                <div key={cat} className="flex items-center">
                                    <button
                                        onClick={() => { setSelectedCategory(cat); setActiveSection('urunler'); }}
                                        className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 ${selectedCategory === cat && activeSection === 'urunler' ? 'bg-brand-primary text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                                    >
                                        {cat}
                                        {selectedCategory === cat && cat !== 'Tümü' && (
                                            <div 
                                                onClick={(e) => { e.stopPropagation(); handleDeleteCategoryClick(cat); }}
                                                className="hover:text-red-200 bg-white/20 rounded-full p-0.5"
                                                title="Kategoriyi Sil"
                                            >
                                                <HiOutlineXMark className="w-3 h-3" />
                                            </div>
                                        )}
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                    {activeSection === 'urunler' && (
                        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                            <table className="w-full text-sm text-left">
                                <thead className="text-[10px] text-gray-400 uppercase bg-gray-50/50 border-b border-gray-100 font-black tracking-widest">
                                    <tr>
                                        <th className="px-6 py-4">Ürün</th>
                                        <th className="px-6 py-4">Kategori</th>
                                        <th className="px-6 py-4">Fiyat</th>
                                        <th className="px-6 py-4 text-right">İşlem</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {filteredItems.map(item => (
                                        <tr key={item.id} className="hover:bg-gray-50/30 transition-colors group">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-lg bg-gray-100 overflow-hidden shrink-0 border border-gray-100">
                                                        <img src={item.image} className="w-full h-full object-cover" alt="" />
                                                    </div>
                                                    <span className="font-bold text-gray-700">{item.name}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="px-2 py-1 bg-gray-50 text-gray-500 rounded-md text-[10px] font-black border border-gray-100">{item.category}</span>
                                            </td>
                                            <td className="px-6 py-4 font-black text-gray-900">₺{item.price}</td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <button onClick={() => handleEditClick(item)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"><HiOutlinePencilSquare className="w-5 h-5" /></button>
                                                    <button onClick={() => handleDeleteClick(item)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"><HiOutlineTrash className="w-5 h-5" /></button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </div>

            {/* Modals - Same as before but cleaned up */}
            {isAddModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                            <h3 className="text-xl font-bold text-gray-900">ÖGE EKLE</h3>
                            <button onClick={() => setIsAddModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                <HiOutlineXMark className="w-6 h-6" />
                            </button>
                        </div>
                        <form onSubmit={handleAddItem} className="p-6 space-y-4 overflow-y-auto">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">EKLENECEK YER</label>
                                <div className="flex gap-4 mb-4">
                                    <label className="flex items-center gap-2">
                                        <input
                                            type="radio"
                                            value="menu"
                                            checked={newItemType === 'menu'}
                                            onChange={() => {
                                                setNewItemType('menu');
                                                const cats = categories.filter(c => c.type === 'menu').map(c => c.name);
                                                setNewItem(prev => ({ ...prev, category: cats.length > 0 ? cats[0] : '' }));
                                            }}
                                        /> Menü
                                    </label>
                                    <label className="flex items-center gap-2">
                                        <input
                                            type="radio"
                                            value="urunler"
                                            checked={newItemType === 'urunler'}
                                            onChange={() => {
                                                setNewItemType('urunler');
                                                const cats = categories.filter(c => c.type !== 'menu').map(c => c.name);
                                                setNewItem(prev => ({ ...prev, category: cats.length > 0 ? cats[0] : '' }));
                                            }}
                                        /> Ürünler
                                    </label>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">ÖĞE ADI</label>
                                <input type="text" required value={newItem.name} onChange={e => setNewItem({ ...newItem, name: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">KATEGORİ</label>
                                    <select required value={newItem.category} onChange={e => setNewItem({ ...newItem, category: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                                        <option value="">Seçin</option>
                                        {modalAddCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">FİYAT (₺)</label>
                                    <input type="number" required step="50" value={newItem.price} onChange={e => setNewItem({ ...newItem, price: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">AÇIKLAMA</label>
                                <textarea rows={3} value={newItem.description} onChange={e => setNewItem({ ...newItem, description: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">ENVANTER BAĞLANTISI</label>
                                <select value={newItem.stockId} onChange={e => setNewItem({ ...newItem, stockId: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                                    <option value="">Bağlantı Yok</option>
                                    {stocks.map(s => <option key={s.id} value={s.id}>{s.name} ({s.stock} {s.unit})</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">FOTOĞRAF</label>
                                <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e)} className="w-full text-sm" />
                                {newItem.image && <img src={newItem.image} alt="Preview" className="mt-2 w-20 h-20 object-cover rounded" />}
                            </div>
                            <button type="submit" className="w-full py-3 bg-brand-primary text-white rounded-xl font-bold">Oluştur</button>
                        </form>
                    </div>
                </div>
            )}

            {isEditModalOpen && editingItem && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                            <h3 className="text-xl font-bold text-gray-900">ÖGEYİ DÜZENLE</h3>
                            <button onClick={() => setIsEditModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                <HiOutlineXMark className="w-6 h-6" />
                            </button>
                        </div>
                        <form onSubmit={handleUpdateItem} className="p-6 space-y-4 overflow-y-auto">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">ÖĞE ADI</label>
                                <input type="text" required value={editingItem.name} onChange={e => setEditingItem({ ...editingItem, name: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">KATEGORİ</label>
                                    <select required value={editingItem.category} onChange={e => setEditingItem({ ...editingItem, category: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                                        {availableCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">FİYAT (₺)</label>
                                    <input type="number" required step="50" value={editingItem.price} onChange={e => setEditingItem({ ...editingItem, price: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">AÇIKLAMA</label>
                                <textarea rows={3} value={editingItem.description || ''} onChange={e => setEditingItem({ ...editingItem, description: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">ENVANTER BAĞLANTISI</label>
                                <select value={editingItem.stockId || ''} onChange={e => setEditingItem({ ...editingItem, stockId: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                                    <option value="">Bağlantı Yok</option>
                                    {stocks.map(s => <option key={s.id} value={s.id}>{s.name} ({s.stock} {s.unit})</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">FOTOĞRAF</label>
                                <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e)} className="w-full text-sm" />
                                {editingItem.image && <img src={editingItem.image} alt="Preview" className="mt-2 w-20 h-20 object-cover rounded" />}
                            </div>
                            <button type="submit" className="w-full py-3 bg-brand-primary text-white rounded-xl font-bold">Güncelle</button>
                        </form>
                    </div>
                </div>
            )}

            {isAddCategoryModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden flex flex-col p-6">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-xl font-bold text-gray-900">KATEGORİ EKLE</h3>
                            <button onClick={() => setIsAddCategoryModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                <HiOutlineXMark className="w-6 h-6" />
                            </button>
                        </div>
                        <form onSubmit={handleAddCategory} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">KATEGORİ ADI</label>
                                <input type="text" required value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">TÜR</label>
                                <div className="flex gap-4">
                                    <label className="flex items-center gap-2"><input type="radio" value="menu" checked={newCategoryType === 'menu'} onChange={e => setNewCategoryType(e.target.value as any)} /> Menü</label>
                                    <label className="flex items-center gap-2"><input type="radio" value="urunler" checked={newCategoryType === 'urunler'} onChange={e => setNewCategoryType(e.target.value as any)} /> Ürünler</label>
                                </div>
                            </div>
                            <button type="submit" className="w-full py-3 bg-brand-primary text-white rounded-xl font-bold">Kaydet</button>
                        </form>
                    </div>
                </div>
            )}

            {isDeleteModalOpen && itemToDelete && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl p-6 max-w-sm w-full text-center">
                        <HiOutlineTrash className="w-12 h-12 text-red-600 mx-auto mb-4" />
                        <h3 className="text-xl font-bold mb-2">Emin misiniz?</h3>
                        <p className="text-gray-500 mb-6 font-medium">"{itemToDelete.name}" silinecek.</p>
                        <div className="flex gap-3">
                            <button onClick={() => setIsDeleteModalOpen(false)} className="flex-1 py-2.5 bg-gray-100 rounded-lg">Vazgeç</button>
                            <button onClick={handleConfirmDelete} className="flex-1 py-2.5 bg-red-600 text-white rounded-lg font-bold">Sil</button>
                        </div>
                    </div>
                </div>
            )}

            {isDeleteCategoryModalOpen && categoryToDelete && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 z-[60]">
                    <div className="bg-white rounded-2xl p-6 max-w-sm w-full text-center">
                        <HiOutlineTrash className="w-12 h-12 text-red-600 mx-auto mb-4" />
                        <h3 className="text-xl font-bold mb-2">Kategoriyi Sil</h3>
                        <p className="text-gray-500 mb-6 font-medium">"{categoryToDelete.name}" kategorisi kalıcı olarak silinecek.</p>
                        <div className="flex gap-3">
                            <button onClick={() => setIsDeleteCategoryModalOpen(false)} className="flex-1 py-2.5 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors">Vazgeç</button>
                            <button onClick={handleConfirmDeleteCategory} className="flex-1 py-2.5 bg-red-600 text-white rounded-lg font-bold hover:bg-red-700 transition-colors">Sil</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
