import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';
import {
    HiOutlineMagnifyingGlass,
    HiOutlinePlus,
    HiOutlineShoppingBag,
    HiOutlineAdjustmentsHorizontal,
    HiEllipsisHorizontal,
    HiOutlineXMark,
    HiOutlinePencilSquare,
    HiOutlineTrash
} from "react-icons/hi2";
import { stocksAPI, type Stock } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';

export default function InventoryPage() {
    const { showToast } = useToast();
    const { showConfirm } = useConfirm();
    const [searchParams] = useSearchParams();
    const [activeTab, setActiveTab] = useState('Tümü');
    const [searchQuery, setSearchQuery] = useState('');
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [stocks, setStocks] = useState<Stock[]>([]);
    const [loading, setLoading] = useState(true);
    const [editingStock, setEditingStock] = useState<Stock | null>(null);

    const [isUploading, setIsUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [newItem, setNewItem] = useState({
        name: '',
        group: '',
        section: 'Kafe',
        unit: 'Adet',
        stock: '',
        minStock: '',
        price: '',
        subType: 'Katı',
        buyingPrice: '',
        buyingDate: new Date().toISOString().split('T')[0]
    });

    const handleBulkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploading(true);
        try {
            const result = await stocksAPI.uploadBulk(file);
            showToast(`${result.count} ürün başarıyla içe aktarıldı.`, 'success');
            await loadStocks();
        } catch (error) {
            showToast(`Yükleme hatası: ${(error as Error).message}`, 'error');
        } finally {
            setIsUploading(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    };

    useEffect(() => {
        loadStocks();
    }, []);

    const loadStocks = async () => {
        try {
            const data = await stocksAPI.getAll();
            setStocks(data);
        } catch (error) {
            console.error('Failed to load stocks:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleAddItem = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await stocksAPI.create({
                name: newItem.name,
                group: newItem.group,
                section: newItem.section,
                unit: newItem.unit,
                stock: parseInt(newItem.stock) || 0,
                minStock: parseInt(newItem.minStock) || 0,
                price: parseFloat(newItem.price) || 0,
                lastRestocked: new Date().toISOString(),
                autoDeduct: true,
                subType: newItem.section === 'Kafe' ? newItem.subType : null,
                buyingPrice: parseFloat(newItem.buyingPrice) || 0,
                buyingDate: newItem.buyingDate
            });
            await loadStocks();
            setIsAddModalOpen(false);
            setNewItem({
                name: '',
                group: '',
                section: activeTab === 'Tümü' ? 'Kafe' : activeTab,
                unit: 'Adet',
                stock: '',
                minStock: '',
                price: '',
                subType: 'Katı',
                buyingPrice: '',
                buyingDate: new Date().toISOString().split('T')[0]
            });
            showToast('Ürün başarıyla eklendi', 'success');
        } catch (error) {
            showToast('Ürün eklenemedi: ' + (error as Error).message, 'error');
        }
    };

    const handleUpdateStock = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingStock) return;

        try {
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            const { id, ...updateData } = editingStock;
            await stocksAPI.update(id, {
                ...updateData,
                stock: typeof updateData.stock === 'string' ? parseFloat(updateData.stock) || 0 : updateData.stock,
                minStock: typeof updateData.minStock === 'string' ? parseFloat(updateData.minStock) || 0 : updateData.minStock,
            });
            await loadStocks();
            setEditingStock(null);
            showToast(`Ürün başarıyla güncellendi (Bölüm: ${editingStock.section})`, 'success');
        } catch (error) {
            showToast('Ürün güncellenemedi: ' + (error as Error).message, 'error');
        }
    };

    const handleDelete = async (id: string) => {
        showConfirm(
            'Bu envanter ürününü silmek istediğinize emin misiniz?',
            async () => {
                try {
                    await stocksAPI.delete(id);
                    await loadStocks();
                    showToast('Envanter ürünü silindi', 'success');
                } catch (error) {
                    showToast('Silme işlemi başarısız: ' + (error as Error).message, 'error');
                }
            }
        );
    };

    const handleMoveItem = async (item: Stock, targetSection: string) => {
        try {
            await stocksAPI.update(item.id, {
                section: targetSection
            });
            await loadStocks();
            showToast(`Ürün '${targetSection}' bölümüne taşındı`, 'success');
        } catch (error) {
            showToast('Taşıma işlemi başarısız: ' + (error as Error).message, 'error');
        }
    };

    const tabs = ['Tümü', 'Kafe', 'Atölye', 'Urunler'];
    const sections = ['Kafe', 'Atölye', 'Urunler'];

    const filteredItems = stocks.filter(item => {
        const matchesTab = activeTab === 'Tümü' || item.section === activeTab;
        const searchLower = searchQuery.toLowerCase();
        const matchesSearch =
            item.name.toLowerCase().includes(searchLower) ||
            item.group.toLowerCase().includes(searchLower) ||
            item.section.toLowerCase().includes(searchLower) ||
            (item.subType?.toLowerCase().includes(searchLower));
        return matchesTab && matchesSearch;
    });

    // Stats
    const totalProducts = stocks.length;
    const lowStockAlerts = stocks.filter(s => s.stock <= s.minStock).length;
    const totalValue = stocks.reduce((sum, s) => sum + (s.stock * 100), 0); // Estimated value

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary"></div>
            </div>
        );
    }

    const stats = [
        { label: 'TOPLAM ÜRÜN', value: totalProducts.toString(), trend: 'up' },
        { label: 'DÜŞÜK STOK UYARILARI', value: lowStockAlerts.toString(), trend: 'down', alert: lowStockAlerts > 0 },
        { label: 'ENVANTER DEĞERİ', value: `₺${totalValue.toLocaleString()}`, trend: 'up' },
        { label: 'BÖLÜMLER', value: sections.length.toString(), trend: 'neutral' },
    ];

    const getTimeDiff = (dateStr: string) => {
        const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 3600000);
        if (diff < 24) return `${diff} saat önce`;
        return `${Math.floor(diff / 24)} gün önce`;
    };

    return (
        <div className="space-y-8">
            {/* Header */}
            <div>
                <h2 className="text-2xl font-bold text-gray-800">KAYNAK VE STOK YÖNETİM MERKEZİ</h2>
                <p className="text-gray-500 text-sm">Teslimat entegrasyonu ile otomatik stok yönetimi</p>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {stats.map((stat, index) => (
                    <div key={index} className={`bg-white p-6 rounded-2xl shadow-sm border border-gray-100 ${stat.alert ? 'ring-2 ring-red-100' : ''}`}>
                        <div className="text-xs font-semibold text-gray-500 tracking-wider mb-2">{stat.label}</div>
                        <div className={`text-3xl font-bold ${stat.alert ? 'text-red-600' : 'text-gray-900'}`}>{stat.value}</div>
                    </div>
                ))}
            </div>

            {/* Controls */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                {/* Tabs */}
                <div className="flex gap-2 overflow-x-auto pb-2 lg:pb-0 no-scrollbar w-full lg:w-auto">
                    {tabs.map(tab => (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab)}
                            className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${activeTab === tab
                                ? 'bg-gray-900 text-white shadow-lg shadow-gray-900/20'
                                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                                }`}
                        >
                            {tab}
                        </button>
                    ))}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-3 w-full lg:w-auto">
                    <div className="relative flex-1 lg:flex-none">
                        <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                        <input
                            type="text"
                            placeholder="SKU veya ürün ara..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-9 pr-4 py-2 w-full lg:w-64 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary"
                        />
                    </div>

                    <button
                        onClick={() => {
                            setNewItem(prev => ({ ...prev, section: activeTab === 'Tümü' ? 'Kafe' : activeTab }));
                            setIsAddModalOpen(true);
                        }}
                        className="px-4 py-2 bg-brand-primary text-white rounded-lg text-sm font-bold hover:bg-brand-primary/90 transition-colors shadow-lg shadow-brand-primary/20 flex items-center gap-2 whitespace-nowrap"
                    >
                        <HiOutlinePlus className="w-4.5 h-4.5" />
                        <span>Ürün Ekle</span>
                    </button>

                    <input
                        type="file"
                        accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
                        className="hidden"
                        ref={fileInputRef}
                        onChange={handleBulkUpload}
                    />
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploading}
                        className={`px-4 py-2 border border-brand-primary text-brand-primary rounded-lg text-sm font-bold hover:bg-brand-primary/10 transition-colors shadow-sm flex items-center gap-2 whitespace-nowrap ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                        {isUploading ? (
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-brand-primary"></div>
                        ) : (
                            <svg className="w-4.5 h-4.5" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" stroke="currentColor">
                                <path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"></path>
                            </svg>
                        )}
                        <span>{isUploading ? 'Yükleniyor...' : 'Toplu Yükle (Excel/CSV)'}</span>
                    </button>
                </div>
            </div>

            {/* Inventory Table */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <table className="w-full text-sm text-left">
                    <thead className="text-xs text-gray-500 uppercase bg-gray-50 border-b border-gray-100">
                        <tr>
                            <th className="px-6 py-4 font-semibold">ÜRÜN ADI</th>
                            <th className="px-6 py-4 font-semibold">GRUP</th>
                            <th className="px-6 py-4 font-semibold">MEVCUT STOK</th>
                            <th className="px-6 py-4 font-semibold">MİN. STOK</th>
                            <th className="px-6 py-4 font-semibold">ALIŞ / SATIŞ FİYATI</th>
                            <th className="px-6 py-4 font-semibold">TARİH</th>
                            <th className="px-6 py-4 font-semibold">SON GÜNCELLEME</th>
                            <th className="px-6 py-4 font-semibold text-right">İŞLEMLER</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {filteredItems.length > 0 ? filteredItems.map(item => (
                            <tr key={item.id} className="hover:bg-gray-50/50 transition-colors group">
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                                            <HiOutlineShoppingBag className="w-5 h-5 text-gray-400" />
                                        </div>
                                        <div>
                                            <div className="font-bold text-gray-900">{item.name}</div>
                                            <div className="text-xs text-gray-500 font-mono">{item.unit}</div>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex flex-col">
                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-brand-primary/10 text-brand-primary mb-1 w-fit">
                                            {item.section} {item.section === 'Kafe' && item.subType && `• ${item.subType}`}
                                        </span>
                                        <div className="text-gray-600 text-xs font-semibold">{item.group}</div>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-3">
                                        <div className={`font-semibold ${item.stock <= item.minStock ? 'text-red-600' : 'text-gray-900'}`}>{item.stock} {item.unit}</div>
                                        <div className="w-16 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                            <div
                                                className={`h-full rounded-full ${item.stock <= item.minStock ? 'bg-red-500' : 'bg-green-500'}`}
                                                style={{ width: `${Math.min(100, (item.stock / (item.minStock * 2)) * 100)}%` }}
                                            ></div>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-gray-500 font-medium">
                                    {item.minStock} {item.unit}
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex flex-col">
                                        <div className="text-gray-900 font-bold">₺{(item.price || 0).toFixed(2)}</div>
                                        <div className="text-xs text-gray-500">Alış: ₺{(item.buyingPrice || 0).toFixed(2)}</div>
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-gray-500 font-medium">
                                    {item.buyingDate || '-'}
                                </td>
                                <td className="px-6 py-4 text-gray-500">
                                    {getTimeDiff(item.lastRestocked)}
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <div className="flex items-center justify-end gap-2">
                                        <div className="relative group/move inline-block">
                                            <button className="p-1 hover:bg-gray-100 rounded text-gray-500 hover:text-brand-primary" title="Taşı">
                                                <HiOutlineAdjustmentsHorizontal className="w-4 h-4" />
                                            </button>
                                            <div className="absolute right-0 top-full hidden group-hover/move:block z-20 pt-2 animate-in fade-in slide-in-from-top-1">
                                                <div className="bg-white border border-gray-100 shadow-xl rounded-lg min-w-[120px] overflow-hidden">
                                                    {sections.filter(s => s !== item.section).map(targetSection => (
                                                        <button
                                                            key={targetSection}
                                                            onClick={() => handleMoveItem(item, targetSection)}
                                                            className="w-full text-left px-4 py-2 text-xs font-semibold hover:bg-gray-50 text-gray-700 transition-colors"
                                                        >
                                                            {targetSection}'ye Taşı
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => setEditingStock(item)}
                                            className="p-1 hover:bg-gray-100 rounded text-gray-500 hover:text-blue-600"
                                        >
                                            <HiOutlinePencilSquare className="w-4 h-4" />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(item.id)}
                                            className="p-1 hover:bg-red-50 rounded text-gray-500 hover:text-red-600"
                                        >
                                            <HiOutlineTrash className="w-4 h-4" />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        )) : (
                            <tr>
                                <td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                                    {stocks.length === 0 ? 'Henüz envanter ürünü yok' : 'Arama kriterlerinize uygun ürün bulunamadı'}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Add Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                            <div>
                                <h3 className="text-xl font-bold text-gray-900">ENVANTER ÜRÜNÜ EKLE</h3>
                                <p className="text-sm text-gray-500">Yeni bir envanter ürünü oluşturun</p>
                            </div>
                            <button onClick={() => setIsAddModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                <HiOutlineXMark className="w-6 h-6" />
                            </button>
                        </div>

                        <form onSubmit={handleAddItem} className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">ÜRÜN ADI</label>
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
                                    <label className="block text-sm font-medium text-gray-700 mb-1">BÖLÜM</label>
                                    <select
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={newItem.section}
                                        onChange={e => setNewItem({ ...newItem, section: e.target.value })}
                                    >
                                        <option value="Kafe">Kafe</option>
                                        <option value="Atölye">Atölye</option>
                                        <option value="Urunler">Urunler</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">GRUP (CSV)</label>
                                    <input
                                        type="text"
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={newItem.group}
                                        onChange={e => setNewItem({ ...newItem, group: e.target.value })}
                                        placeholder="Örn: Kahveler"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <label className="block text-sm font-medium text-gray-700 mb-1">BİRİM</label>
                                <select
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                    value={newItem.unit}
                                    onChange={e => setNewItem({ ...newItem, unit: e.target.value })}
                                >
                                    <option value="Adet">Adet</option>
                                    <option value="Kg">Kg</option>
                                    <option value="Gr">Gr</option>
                                    <option value="Lt">Lt</option>
                                    <option value="Paket">Paket</option>
                                </select>
                            </div>
                            {newItem.section === 'Kafe' && (
                                <div className="grid grid-cols-2 gap-4">
                                    <label className="block text-sm font-medium text-gray-700 mb-1">ÜRÜN TİPİ</label>
                                    <div className="flex gap-4 items-center h-10">
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input
                                                type="radio"
                                                name="subType"
                                                value="Katı"
                                                checked={newItem.subType === 'Katı'}
                                                onChange={e => setNewItem({ ...newItem, subType: e.target.value })}
                                                className="w-4 h-4 text-brand-primary border-gray-300 focus:ring-brand-primary"
                                            />
                                            <span className="text-sm font-semibold text-gray-700">Katı</span>
                                        </label>
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input
                                                type="radio"
                                                name="subType"
                                                value="Sıvı"
                                                checked={newItem.subType === 'Sıvı'}
                                                onChange={e => setNewItem({ ...newItem, subType: e.target.value })}
                                                className="w-4 h-4 text-brand-primary border-gray-300 focus:ring-brand-primary"
                                            />
                                            <span className="text-sm font-semibold text-gray-700">Sıvı</span>
                                        </label>
                                    </div>
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">MEVCUT STOK</label>
                                    <input
                                        type="number"
                                        required
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={newItem.stock}
                                        onChange={e => setNewItem({ ...newItem, stock: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">MİN. STOK</label>
                                    <input
                                        type="number"
                                        required
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={newItem.minStock}
                                        onChange={e => setNewItem({ ...newItem, minStock: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">ALIŞ FİYATI (₺)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={newItem.buyingPrice}
                                        onChange={e => setNewItem({ ...newItem, buyingPrice: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">SATIŞ FİYATI (₺)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        required
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={newItem.price}
                                        onChange={e => setNewItem({ ...newItem, price: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">ALIM TARİHİ</label>
                                <input
                                    type="date"
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                    value={newItem.buyingDate}
                                    onChange={e => setNewItem({ ...newItem, buyingDate: e.target.value })}
                                />
                            </div>

                            <button
                                type="submit"
                                className="w-full py-3 bg-brand-primary text-white rounded-xl hover:bg-brand-primary/90 transition-colors font-bold shadow-lg shadow-brand-primary/20 mt-4"
                            >
                                Ürün Oluştur
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Modal */}
            {editingStock && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                            <div>
                                <h3 className="text-xl font-bold text-gray-900">ENVANTER ÜRÜNÜ DÜZENLE</h3>
                                <p className="text-sm text-gray-500">Mevcut ürünü güncelleyin</p>
                            </div>
                            <button onClick={() => setEditingStock(null)} className="text-gray-400 hover:text-gray-600">
                                <HiOutlineXMark className="w-6 h-6" />
                            </button>
                        </div>

                        <form onSubmit={handleUpdateStock} className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">ÜRÜN ADI</label>
                                <input
                                    type="text"
                                    required
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                    value={editingStock.name}
                                    onChange={e => setEditingStock({ ...editingStock, name: e.target.value })}
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">BÖLÜM</label>
                                    <select
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={editingStock.section}
                                        onChange={e => setEditingStock({ ...editingStock, section: e.target.value, subType: e.target.value === 'Kafe' ? (editingStock.subType || 'Katı') : null })}
                                    >
                                        <option value="Kafe">Kafe</option>
                                        <option value="Atölye">Atölye</option>
                                        <option value="Urunler">Urunler</option>
                                    </select>
                                </div>
                                {editingStock.section === 'Kafe' && (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">ÜRÜN TİPİ</label>
                                        <div className="flex gap-4 items-center h-10">
                                            <label className="flex items-center gap-2 cursor-pointer">
                                                <input
                                                    type="radio"
                                                    name="editSubType"
                                                    value="Katı"
                                                    checked={editingStock.subType === 'Katı'}
                                                    onChange={e => setEditingStock({ ...editingStock, subType: e.target.value })}
                                                    className="w-4 h-4 text-brand-primary border-gray-300 focus:ring-brand-primary"
                                                />
                                                <span className="text-sm font-semibold text-gray-700">Katı</span>
                                            </label>
                                            <label className="flex items-center gap-2 cursor-pointer">
                                                <input
                                                    type="radio"
                                                    name="editSubType"
                                                    value="Sıvı"
                                                    checked={editingStock.subType === 'Sıvı'}
                                                    onChange={e => setEditingStock({ ...editingStock, subType: e.target.value })}
                                                    className="w-4 h-4 text-brand-primary border-gray-300 focus:ring-brand-primary"
                                                />
                                                <span className="text-sm font-semibold text-gray-700">Sıvı</span>
                                            </label>
                                        </div>
                                    </div>
                                )}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">GRUP (CSV)</label>
                                    <input
                                        type="text"
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={editingStock.group}
                                        onChange={e => setEditingStock({ ...editingStock, group: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">MEVCUT STOK</label>
                                    <input
                                        type="number"
                                        required
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={editingStock.stock}
                                        onChange={e => setEditingStock({ ...editingStock, stock: parseInt(e.target.value) })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">MİN. STOK</label>
                                    <input
                                        type="number"
                                        required
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={editingStock.minStock}
                                        onChange={e => setEditingStock({ ...editingStock, minStock: parseInt(e.target.value) })}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">ALIŞ FİYATI (₺)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={editingStock.buyingPrice || 0}
                                        onChange={e => setEditingStock({ ...editingStock, buyingPrice: parseFloat(e.target.value) })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">SATIŞ FİYATI (₺)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        required
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={editingStock.price || 0}
                                        onChange={e => setEditingStock({ ...editingStock, price: parseFloat(e.target.value) })}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">ALIM TARİHİ</label>
                                <input
                                    type="date"
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                    value={editingStock.buyingDate || ''}
                                    onChange={e => setEditingStock({ ...editingStock, buyingDate: e.target.value })}
                                />
                            </div>

                            <div className="flex gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setEditingStock(null)}
                                    className="flex-1 py-2.5 bg-gray-100 text-gray-700 font-semibold rounded-lg hover:bg-gray-200 transition-colors"
                                >
                                    İptal
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 py-2.5 bg-brand-primary text-white font-semibold rounded-lg hover:bg-brand-primary/90 transition-colors"
                                >
                                    Güncelle
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
