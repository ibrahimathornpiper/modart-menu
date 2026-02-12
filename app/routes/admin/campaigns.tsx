import React, { useState, useEffect } from 'react';
import { HiOutlinePlus, HiOutlineTag, HiOutlinePencilSquare, HiOutlineTrash, HiOutlineXMark, HiOutlineUserGroup, HiOutlineMagnifyingGlass } from "react-icons/hi2";
import { campaignsAPI, customersAPI, categoriesAPI as productCategoriesAPI, customerCategoriesAPI, type Campaign, type Customer, type Category, type CustomerCategory } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';

export default function CampaignsPage() {
    const { showToast } = useToast();
    const { showConfirm } = useConfirm();
    const [campaigns, setCampaigns] = useState<Campaign[]>([]);
    const [loading, setLoading] = useState(true);
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [crmCategories, setCrmCategories] = useState<CustomerCategory[]>([]);
    const [userSearchQuery, setUserSearchQuery] = useState('');
    const [showUserResults, setShowUserResults] = useState(false);

    // Form Initial State
    const initialFormState = {
        name: '',
        description: '',
        discountType: 'percentage' as 'percentage' | 'fixed',
        discountValue: '',
        targetSegment: 'all',
        targetCategory: 'all',
        targetEmails: '',
        minPurchase: '0',
        validFrom: new Date().toISOString().split('T')[0],
        validUntil: '',
        isActive: true
    };

    const [formData, setFormData] = useState(initialFormState);

    useEffect(() => {
        loadCampaigns();
    }, []);

    const loadCampaigns = async () => {
        try {
            const [campaignsData, customersData, categoriesData, crmCategoriesData] = await Promise.all([
                campaignsAPI.getAll(),
                customersAPI.getAll(),
                productCategoriesAPI.getAll(),
                customerCategoriesAPI.getAll()
            ]);
            setCampaigns(campaignsData);
            setCustomers(customersData);
            setCategories(categoriesData);
            setCrmCategories(crmCategoriesData);
        } catch (error) {
            console.error('Failed to load campaigns:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleOpenCreateModal = () => {
        setEditingCampaign(null);
        setFormData(initialFormState);
        setIsCreateModalOpen(true);
    };

    const handleEditCampaign = (campaign: Campaign) => {
        setEditingCampaign(campaign);
        setFormData({
            name: campaign.name,
            description: campaign.description || '',
            discountType: campaign.discountType as 'percentage' | 'fixed',
            discountValue: campaign.discountValue.toString(),
            targetSegment: campaign.targetSegment || 'all',
            targetCategory: campaign.targetCategory || 'all',
            targetEmails: campaign.targetEmails || '',
            minPurchase: campaign.minPurchase.toString(),
            validFrom: campaign.validFrom.split('T')[0],
            validUntil: campaign.validUntil ? campaign.validUntil.split('T')[0] : '',
            isActive: campaign.isActive
        });
        setIsCreateModalOpen(true);
    };

    const handleDeleteCampaign = async (id: string) => {
        showConfirm(
            'Bu kampanyayı silmek istediğinize emin misiniz?',
            async () => {
                try {
                    await campaignsAPI.delete(id);
                    await loadCampaigns();
                } catch (error) {
                    showToast('Kampanya silinemedi: ' + (error as Error).message, 'error');
                }
            }
        );
    };

    const toggleCampaignStatus = async (campaign: Campaign) => {
        try {
            await campaignsAPI.update(campaign.id, { isActive: !campaign.isActive });
            await loadCampaigns();
        } catch (error) {
            showToast('Kampanya durumu güncellenemedi', 'error');
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        const campaignData = {
            name: formData.name,
            description: formData.description,
            discountType: formData.discountType,
            discountValue: parseFloat(formData.discountValue),
            targetSegment: formData.targetSegment,
            targetCategory: formData.targetCategory,
            targetEmails: formData.targetEmails,
            minPurchase: parseFloat(formData.minPurchase) || 0,
            validFrom: new Date(formData.validFrom).toISOString(),
            validUntil: formData.validUntil ? new Date(formData.validUntil).toISOString() : undefined,
            isActive: formData.isActive
        };

        try {
            if (editingCampaign) {
                await campaignsAPI.update(editingCampaign.id, campaignData);
            } else {
                await campaignsAPI.create(campaignData);
            }
            await loadCampaigns();
            setIsCreateModalOpen(false);
            setFormData(initialFormState);
            setEditingCampaign(null);
        } catch (error) {
            showToast('Kampanya kaydedilemedi: ' + (error as Error).message, 'error');
        }
    };

    const getSegmentLabel = (segment: string | undefined) => {
        switch (segment) {
            case 'vip': return 'VIP Müşteriler';
            case 'regular': return 'Düzenli Müşteriler';
            case 'new': return 'Yeni Müşteriler';
            case 'specific': return 'Kişiye Özel';
            case 'all': return 'Tüm Müşteriler';
            default: return segment || 'Tümü';
        }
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
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800">KAMPANYALAR & İNDİRİMLER</h2>
                    <p className="text-gray-500 text-sm">Müşteri segmentlerine özel kampanyalar oluşturun</p>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={handleOpenCreateModal}
                        className="px-4 py-2 bg-brand-primary text-white rounded-lg text-sm font-medium hover:bg-brand-primary/90 transition-colors shadow-sm flex items-center gap-2"
                    >
                        <HiOutlinePlus className="w-4 h-4" />
                        Yeni Kampanya
                    </button>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                    <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-1">Aktif Kampanya</div>
                    <div className="text-2xl font-bold text-gray-900">{campaigns.filter(c => c.isActive).length}</div>
                    <div className="text-xs text-green-600 font-medium mt-1">Yayında</div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                    <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-1">Toplam Kampanya</div>
                    <div className="text-2xl font-bold text-gray-900">{campaigns.length}</div>
                    <div className="text-xs text-gray-400 font-medium mt-1">Tüm zamanlar</div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                    <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-1">VIP Hedefli</div>
                    <div className="text-2xl font-bold text-gray-900">{campaigns.filter(c => c.targetSegment === 'vip').length}</div>
                    <div className="text-xs text-purple-600 font-medium mt-1">Özel teklif</div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                    <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-1">Yeni Müşteri</div>
                    <div className="text-2xl font-bold text-gray-900">{campaigns.filter(c => c.targetSegment === 'new').length}</div>
                    <div className="text-xs text-blue-600 font-medium mt-1">Hoşgeldin</div>
                </div>
            </div>

            {/* Content Area */}
            {campaigns.length === 0 ? (
                <div className="bg-white rounded-xl border border-dashed border-gray-300 p-12 flex flex-col items-center justify-center text-center text-gray-500">
                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4 text-gray-400">
                        <HiOutlineTag className="w-8 h-8" />
                    </div>
                    <h3 className="text-lg font-medium text-gray-900 mb-1">Henüz kampanya oluşturulmamış</h3>
                    <p className="max-w-xs mx-auto mb-6">Müşterilerinizi özel tekliflerle mutlu etmek için ilk kampanyanızı oluşturun.</p>
                    <button
                        onClick={handleOpenCreateModal}
                        className="text-brand-primary font-medium hover:underline"
                    >
                        İlk Kampanyayı Oluştur
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {campaigns.map(campaign => (
                        <div key={campaign.id} className={`bg-white rounded-xl border shadow-sm overflow-hidden ${campaign.isActive ? 'border-brand-secondary' : 'border-gray-200 opacity-75'}`}>
                            <div className="p-4 border-b border-gray-100 flex justify-between items-start">
                                <div>
                                    <h3 className="font-bold text-gray-900">{campaign.name}</h3>
                                    <p className="text-xs text-gray-500 mt-1">{campaign.description}</p>
                                </div>
                                <button
                                    onClick={() => toggleCampaignStatus(campaign)}
                                    className={`px-2 py-1 rounded-lg text-xs font-bold transition-all hover:scale-105 active:scale-95 cursor-pointer select-none ${campaign.isActive ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                                    title={campaign.isActive ? "Pasif yap" : "Aktif yap"}
                                >
                                    {campaign.isActive ? 'Aktif' : 'Pasif'}
                                </button>
                            </div>
                            <div className="p-4 space-y-3">
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-gray-500">İndirim</span>
                                    <span className="font-bold text-brand-primary">
                                        {campaign.discountType === 'percentage' ? `% ${campaign.discountValue} ` : `₺${campaign.discountValue} `}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-gray-500">Hedef</span>
                                    <div className="flex items-center gap-1 text-gray-700 font-medium">
                                        <HiOutlineUserGroup className="w-4 h-4" />
                                        <span>{getSegmentLabel(campaign.targetSegment)}</span>
                                    </div>
                                </div>
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-gray-500">Hedef Kategori</span>
                                    <span className="font-medium text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full text-xs">
                                        {campaign.targetCategory || 'Tümü'}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-gray-500">Min. Tutar</span>
                                    <span className="font-medium text-gray-700">₺{campaign.minPurchase}</span>
                                </div>
                            </div>
                            <div className="bg-gray-50 p-3 flex items-center justify-between border-t border-gray-100">
                                <span className="text-xs text-gray-500">
                                    {new Date(campaign.validFrom).toLocaleDateString('tr-TR')}
                                    {campaign.validUntil ? ` - ${new Date(campaign.validUntil).toLocaleDateString('tr-TR')} ` : ' - Süresiz'}
                                </span>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => handleEditCampaign(campaign)}
                                        className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                        title="Düzenle"
                                    >
                                        <HiOutlinePencilSquare className="w-4 h-4" />
                                    </button>
                                    <button
                                        onClick={() => handleDeleteCampaign(campaign.id)}
                                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                        title="Sil"
                                    >
                                        <HiOutlineTrash className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Create Campaign Modal */}
            {isCreateModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                            <h3 className="text-xl font-bold text-gray-900">{editingCampaign ? 'Kampanyayı Düzenle' : 'Yeni Kampanya'}</h3>
                            <button onClick={() => setIsCreateModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                <HiOutlineXMark className="w-6 h-6" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Kampanya Adı</label>
                                <input
                                    type="text"
                                    required
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                    placeholder="Örn: Yaz İndirimi"
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Açıklama</label>
                                <textarea
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                    placeholder="Kampanya detayları..."
                                    rows={2}
                                    value={formData.description}
                                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">İndirim Tipi</label>
                                    <select
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={formData.discountType}
                                        onChange={e => setFormData({ ...formData, discountType: e.target.value as any })}
                                    >
                                        <option value="percentage">Yüzde (%)</option>
                                        <option value="fixed">Sabit Tutar (₺)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">İndirim Miktarı</label>
                                    <input
                                        type="number"
                                        required
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        placeholder="0"
                                        value={formData.discountValue}
                                        onChange={e => setFormData({ ...formData, discountValue: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Hedef Segment</label>
                                    <select
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={formData.targetSegment}
                                        onChange={e => setFormData({ ...formData, targetSegment: e.target.value })}
                                    >
                                        <option value="all">Tüm Müşteriler</option>
                                        <option value="vip">VIP Müşteriler</option>
                                        <option value="regular">Düzenli Müşteriler</option>
                                        <option value="new">Yeni Müşteriler</option>
                                        <option value="specific">Kişiye Özel</option>
                                        {crmCategories.map((cat: CustomerCategory) => (
                                            <option key={cat.id} value={cat.name}>{cat.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Hedef Kategori</label>
                                    <select
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={formData.targetCategory}
                                        onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFormData({ ...formData, targetCategory: e.target.value })}
                                    >
                                        <option value="all">Tüm Kategoriler</option>
                                        {categories.map((cat: Category) => (
                                            <option key={cat.id} value={cat.name}>{cat.name}</option>
                                        ))}
                                    </select>
                                </div>
                                {formData.targetSegment === 'specific' && (
                                    <div className="col-span-2">
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Hedef E-postalar</label>
                                        <div className="relative">
                                            <div className="flex flex-wrap gap-2 p-2 border border-gray-300 rounded-lg min-h-[42px] focus-within:ring-2 focus-within:ring-brand-primary/50 focus-within:border-brand-primary">
                                                {formData.targetEmails.split(',').map(email => email.trim()).filter(Boolean).map(email => (
                                                    <span key={email} className="inline-flex items-center gap-1 px-2 py-1 bg-brand-primary/10 text-brand-primary text-xs font-medium rounded-md">
                                                        {email}
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                const currentEmails = formData.targetEmails.split(',').map(e => e.trim()).filter(Boolean);
                                                                const newEmails = currentEmails.filter(e => e !== email).join(',');
                                                                setFormData({ ...formData, targetEmails: newEmails });
                                                            }}
                                                            className="hover:text-red-500"
                                                        >
                                                            <HiOutlineXMark className="w-3 h-3" />
                                                        </button>
                                                    </span>
                                                ))}
                                                <input
                                                    type="text"
                                                    className="flex-1 min-w-[150px] outline-none text-sm bg-transparent border-none p-0 focus:ring-0"
                                                    placeholder={formData.targetEmails ? "" : "E-posta veya isim ara..."}
                                                    value={userSearchQuery}
                                                    onFocus={() => setShowUserResults(true)}
                                                    onChange={e => {
                                                        setUserSearchQuery(e.target.value);
                                                        setShowUserResults(true);
                                                    }}
                                                />
                                            </div>

                                            {showUserResults && userSearchQuery && (
                                                <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                                                    {customers
                                                        .filter(c =>
                                                            c.email.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
                                                            c.name.toLowerCase().includes(userSearchQuery.toLowerCase())
                                                        )
                                                        .slice(0, 5) // Limit results
                                                        .map(customer => (
                                                            <button
                                                                key={customer.id}
                                                                type="button"
                                                                className="w-full text-left px-4 py-2 hover:bg-gray-50 flex flex-col"
                                                                onClick={() => {
                                                                    const currentEmails = formData.targetEmails.split(',').map(e => e.trim()).filter(Boolean);
                                                                    if (!currentEmails.includes(customer.email)) {
                                                                        const newEmails = [...currentEmails, customer.email].join(',');
                                                                        setFormData({ ...formData, targetEmails: newEmails });
                                                                    }
                                                                    setUserSearchQuery('');
                                                                    setShowUserResults(false);
                                                                }}
                                                            >
                                                                <span className="font-medium text-gray-900 text-sm">{customer.name}</span>
                                                                <span className="text-xs text-gray-500">{customer.email}</span>
                                                            </button>
                                                        ))
                                                    }
                                                    {customers.filter(c => c.email.toLowerCase().includes(userSearchQuery.toLowerCase()) || c.name.toLowerCase().includes(userSearchQuery.toLowerCase())).length === 0 && (
                                                        <div className="px-4 py-2 text-sm text-gray-500">Kullanıcı bulunamadı</div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Min. Tutar (₺)</label>
                                    <input
                                        type="number"
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        placeholder="0"
                                        value={formData.minPurchase}
                                        onChange={e => setFormData({ ...formData, minPurchase: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Başlangıç</label>
                                    <input
                                        type="date"
                                        required
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={formData.validFrom}
                                        onChange={e => setFormData({ ...formData, validFrom: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Bitiş (Opsiyonel)</label>
                                    <input
                                        type="date"
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                        value={formData.validUntil}
                                        onChange={e => setFormData({ ...formData, validUntil: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="flex items-center gap-2 pt-2">
                                <input
                                    type="checkbox"
                                    id="active"
                                    checked={formData.isActive}
                                    onChange={e => setFormData({ ...formData, isActive: e.target.checked })}
                                    className="w-4 h-4 text-brand-primary rounded focus:ring-brand-primary border-gray-300"
                                />
                                <label htmlFor="active" className="text-sm text-gray-700 font-medium">Kampanya Aktif</label>
                            </div>

                            <div className="pt-4 flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsCreateModalOpen(false)}
                                    className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors font-medium"
                                >
                                    İptal
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 px-4 py-2 bg-brand-primary text-white rounded-xl hover:bg-brand-primary/90 transition-colors font-bold shadow-lg shadow-brand-primary/20"
                                >
                                    {editingCampaign ? 'Güncelle' : 'Oluştur'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
