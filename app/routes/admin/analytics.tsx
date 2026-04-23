import React, { useState, useEffect, useMemo } from 'react';
import { HiOutlineTrash, HiOutlineCalendarDays, HiOutlineArrowPath } from 'react-icons/hi2';
import { ordersAPI, campaignsAPI, analyticsAPI, customersAPI, workshopsAPI, type Order, type Customer, type Workshop } from '../../services/api';

type PeriodType = 'today' | 'week' | 'month' | '6months' | 'year' | 'all' | 'custom';

const PERIOD_OPTIONS: { value: PeriodType; label: string }[] = [
    { value: 'today', label: 'Bugün' },
    { value: 'week', label: 'Bu Hafta' },
    { value: 'month', label: 'Bu Ay' },
    { value: '6months', label: 'Son 6 Ay' },
    { value: 'year', label: 'Bu Yıl' },
    { value: 'all', label: 'Tüm Zamanlar' },
    { value: 'custom', label: 'Özel Tarih' },
];

export default function AnalyticsPage() {
    const [orders, setOrders] = useState<Order[]>([]);
    const [campaigns, setCampaigns] = useState<any[]>([]);
    const [customers, setCustomers] = useState<any[]>([]);
    const [workshops, setWorkshops] = useState<Workshop[]>([]);
    const [loading, setLoading] = useState(true);
    const [isResetting, setIsResetting] = useState(false);
    const [selectedPeriod, setSelectedPeriod] = useState<PeriodType>('month');
    const [customStartDate, setCustomStartDate] = useState<string>('');
    const [customEndDate, setCustomEndDate] = useState<string>('');
    const [visibleProducts, setVisibleProducts] = useState(5);
    const [visibleDiscounts, setVisibleDiscounts] = useState(5);
    const [visibleIkrams, setVisibleIkrams] = useState(5);
    const [visibleWorkshops, setVisibleWorkshops] = useState(5);

    // Popup states
    const [selectedItem, setSelectedItem] = useState<{ type: 'product' | 'discount' | 'ikram' | 'workshop', title: string, id?: string } | null>(null);
    const [popupData, setPopupData] = useState<any[]>([]);
    const [isPopupLoading, setIsPopupLoading] = useState(false);

    useEffect(() => {
        loadData();
        const interval = setInterval(loadData, 10000);
        return () => clearInterval(interval);
    }, []);

    const loadData = async () => {
        try {
            const [ordersData, campaignsData, customersData, workshopsData] = await Promise.all([
                ordersAPI.getAll(),
                campaignsAPI.getAll().catch(() => []),
                customersAPI.getAll().catch(() => []),
                workshopsAPI.getAll().catch(() => [])
            ]);
            setOrders(ordersData);
            setCampaigns(campaignsData);
            setCustomers(customersData);
            setWorkshops(workshopsData);
        } catch (error) {
            console.error('Failed to load analytics:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleReset = async () => {
        if (!confirm('Tüm sipariş ve analitik verilerini silmek istediğinize emin misiniz? Bu işlem geri alınamaz.')) {
            return;
        }

        setIsResetting(true);
        try {
            await analyticsAPI.reset();
            await loadData();
            alert('Tüm veriler sıfırlandı');
        } catch (error) {
            alert('Veriler sıfırlanamadı: ' + (error as Error).message);
        } finally {
            setIsResetting(false);
        }
    };

    // Filter and Process Data
    const processedData = useMemo(() => {
        const now = new Date();
        now.setHours(0, 0, 0, 0); // Start of today (Local Time)

        let startDate: Date;
        let endDate: Date = new Date(); // Only used for custom
        switch (selectedPeriod) {
            case 'today':
                startDate = new Date(now);
                break;
            case 'week':
                startDate = new Date(now);
                startDate.setDate(now.getDate() - 7);
                break;
            case 'month':
                startDate = new Date(now);
                startDate.setMonth(now.getMonth() - 1);
                break;
            case '6months':
                startDate = new Date(now);
                startDate.setMonth(now.getMonth() - 6);
                break;
            case 'year':
                startDate = new Date(now);
                startDate.setFullYear(now.getFullYear() - 1);
                break;
            case 'custom':
                startDate = customStartDate ? new Date(customStartDate) : new Date(0);
                startDate.setHours(0, 0, 0, 0);
                endDate = customEndDate ? new Date(customEndDate) : new Date();
                endDate.setHours(23, 59, 59, 999);
                break;
            case 'all':
            default:
                startDate = new Date(0); // Beginning of time
                break;
        }

        // 1. Broadly identify orders that might have activity in this range
        const safeStartDate = new Date(startDate);
        safeStartDate.setDate(safeStartDate.getDate() - 60); // Check orders from up to 2 months ago for late payments

        const relevantOrders = orders.filter(order => {
            const orderDate = new Date(order.createdAt);
            if (selectedPeriod === 'all') return true;
            return orderDate >= safeStartDate;
        });

        // 2. Process Stats based on Payments
        let totalRevenue = 0;
        const paymentMethods = { cash: 0, credit: 0, debit: 0 };
        const dailyMap: Record<string, { orders: number; revenue: number }> = {};
        const activeOrdersInPeriod = new Set<number>();

        relevantOrders.forEach(order => {
            let orderRevenueInPeriod = 0;
            try {
                const payments = JSON.parse(order.payments || '[]');
                if (Array.isArray(payments) && payments.length > 0) {
                    payments.forEach((p: any) => {
                        const pDate = new Date(p.timestamp || p.date);
                        if (pDate >= startDate && (selectedPeriod !== 'custom' || pDate <= endDate)) {
                            const amount = p.amount || 0;
                            orderRevenueInPeriod += amount;
                            totalRevenue += amount;

                            // Payment Method
                            const method = (p.method || 'Nakit').toLowerCase();
                            if (method === 'nakit' || method === 'cash') paymentMethods.cash += amount;
                            else if (method === 'kredi kartı' || method === 'credit') paymentMethods.credit += amount;
                            else if (method === 'banka kartı' || method === 'debit') paymentMethods.debit += amount;

                            // Daily grouping
                            const dateKey = pDate.toLocaleDateString('tr-TR', { year: 'numeric', month: '2-digit', day: '2-digit' }).split('.').reverse().join('-');
                            if (!dailyMap[dateKey]) dailyMap[dateKey] = { orders: 0, revenue: 0 };
                            dailyMap[dateKey].revenue += amount;
                        }
                    });
                } else {
                    // Fallback for orders without explicit payment records (Legacy)
                    const orderDate = new Date(order.createdAt);
                    if (orderDate >= startDate && (selectedPeriod !== 'custom' || orderDate <= endDate)) {
                        const amount = order.paidTotal || 0;
                        if (amount > 0) {
                            orderRevenueInPeriod += amount;
                            totalRevenue += amount;
                            paymentMethods.cash += amount; // Assume cash for legacy

                            const dateKey = orderDate.toLocaleDateString('tr-TR', { year: 'numeric', month: '2-digit', day: '2-digit' }).split('.').reverse().join('-');
                            if (!dailyMap[dateKey]) dailyMap[dateKey] = { orders: 0, revenue: 0 };
                            dailyMap[dateKey].revenue += amount;
                        }
                    }
                }
            } catch (e) {
                // If parsing fails, use creation date as fallback
                const orderDate = new Date(order.createdAt);
                if (orderDate >= startDate && (selectedPeriod !== 'custom' || orderDate <= endDate)) {
                    const amount = order.paidTotal || 0;
                    if (amount > 0) {
                        orderRevenueInPeriod += amount;
                        totalRevenue += amount;
                        paymentMethods.cash += amount;
                    }
                }
            }

            if (orderRevenueInPeriod > 0 || (new Date(order.createdAt) >= startDate && (selectedPeriod !== 'custom' || new Date(order.createdAt) <= endDate))) {
                activeOrdersInPeriod.add(order.id as number);
                // Also count the order toward daily count if created in period
                const createDate = new Date(order.createdAt);
                if (createDate >= startDate && (selectedPeriod !== 'custom' || createDate <= endDate)) {
                    const dateKey = createDate.toLocaleDateString('tr-TR', { year: 'numeric', month: '2-digit', day: '2-digit' }).split('.').reverse().join('-');
                    if (!dailyMap[dateKey]) dailyMap[dateKey] = { orders: 0, revenue: 0 };
                    dailyMap[dateKey].orders++;
                }
            }
        });

        const filteredOrders = relevantOrders.filter(o => activeOrdersInPeriod.has(o.id as number));
        const totalOrders = filteredOrders.filter(o => {
            const d = new Date(o.createdAt);
            return d >= startDate && (selectedPeriod !== 'custom' || d <= endDate);
        }).length;
        const averageOrder = totalOrders > 0 ? totalRevenue / totalOrders : totalRevenue;

        const dailyStats = Object.entries(dailyMap)
            .map(([date, data]) => ({ date, ...data }))
            .sort((a, b) => a.date.localeCompare(b.date));

        // 4. Calculate Top Products
        const productCounts: Record<string, { count: number; revenue: number }> = {};
        const discountMap: Record<string, { count: number; totalDiscount: number }> = {};
        const ikramMap: Record<string, { count: number }> = {};

        filteredOrders.forEach(order => {
            try {
                const itemsStr = order.paidItems && order.paidItems !== '[]' ? order.paidItems : (order.items || '[]');
                const items = JSON.parse(itemsStr);

                items.forEach((item: any) => {
                    const name = item.name || 'Unknown';
                    const originalPrice = item.originalPrice !== undefined ? item.originalPrice : item.price;

                    if (!productCounts[name]) {
                        productCounts[name] = { count: 0, revenue: 0 };
                    }
                    productCounts[name].count += (item.quantity || 0);
                    productCounts[name].revenue += (item.price || 0) * (item.quantity || 0);

                    let isIkram = item.price === 0 && originalPrice > 0;
                    if (item.name && item.name.includes('(İkram)')) isIkram = true;

                    const cleanName = name.replace(' (İkram)', '').trim();

                    if (isIkram) {
                        if (!ikramMap[cleanName]) ikramMap[cleanName] = { count: 0 };
                        ikramMap[cleanName].count += (item.quantity || 1);
                    } else if (originalPrice > item.price) {
                        const discountAmount = (originalPrice - item.price) * (item.quantity || 1);
                        if (discountAmount > 0) {
                            if (!discountMap[cleanName]) {
                                discountMap[cleanName] = { count: 0, totalDiscount: 0 };
                            }
                            discountMap[cleanName].count += (item.quantity || 1);
                            discountMap[cleanName].totalDiscount += discountAmount;
                        }
                    }
                });
            } catch (e) { }
        });

        const topProducts = Object.entries(productCounts)
            .map(([name, data]) => ({
                name: name.replace(' (İkram)', '').trim(),
                quantity: data.count,
                revenue: `₺${data.revenue.toLocaleString('tr-TR', { maximumFractionDigits: 0 })}`,
                rawRevenue: data.revenue
            }))
            .sort((a, b) => b.quantity - a.quantity)
            .map((p, i) => ({ ...p, rank: i + 1, category: 'Genel' }));

        const topDiscountedProducts = Object.entries(discountMap)
            .map(([name, data]) => ({
                name,
                count: data.count,
                totalDiscountRaw: data.totalDiscount,
                totalDiscount: `₺${data.totalDiscount.toLocaleString('tr-TR', { maximumFractionDigits: 0 })}`
            }))
            .sort((a, b) => b.totalDiscountRaw - a.totalDiscountRaw)
            .map((p, i) => ({ ...p, rank: i + 1 }));

        const topIkramProducts = Object.entries(ikramMap)
            .map(([name, data]) => ({
                name,
                count: data.count,
            }))
            .sort((a, b) => b.count - a.count)
            .map((p, i) => ({ ...p, rank: i + 1 }));

        // 5. Calculate Takeaway Stats
        const takeawayOrders = filteredOrders.filter(o => !o.tableNumber || Number(o.tableNumber) === 0);
        const completedTakeaway = takeawayOrders.filter(o => o.status === 'tamamlandı' || o.deliveryStatus === 'completed');
        const takeawayRevenue = completedTakeaway.reduce((sum, o) => sum + (o.total || 0), 0);
        const takeawayCount = completedTakeaway.length;
        // 7. Calculate Complimentary Items
        let complimentaryCount = 0;
        filteredOrders.forEach(order => {
            try {
                const itemsStr = order.paidItems && order.paidItems !== '[]' ? order.paidItems : (order.items || '[]');
                const items = JSON.parse(itemsStr);
                if (Array.isArray(items)) {
                    items.forEach((item: any) => {
                        if (item.price === 0) {
                            complimentaryCount += (item.quantity || 1);
                        }
                    });
                }
            } catch (e) { }
        });

        // 8. Calculate Acquisition Source Stats
        const sourceCounts: Record<string, number> = {};
        customers.forEach(c => {
            const source = c.source || 'Manual';
            sourceCounts[source] = (sourceCounts[source] || 0) + 1;
        });
        const acquisitionStats = Object.entries(sourceCounts)
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count);

        // 9. Calculate Top Workshops
        let workshopStartDate = startDate;
        let workshopEndDate = endDate;
        if (selectedPeriod === 'all') {
            workshopStartDate = new Date(0);
            workshopEndDate = new Date('2099-01-01');
        } else if (selectedPeriod !== 'custom') {
            workshopEndDate = new Date();
            workshopEndDate.setHours(23, 59, 59, 999);
        }

        const filteredWorkshops = workshops.filter(w => {
            if (!w.date) return false;
            const wDate = new Date(w.date);
            return wDate >= workshopStartDate && wDate <= workshopEndDate;
        });

        const topWorkshops = [...filteredWorkshops]
            .sort((a, b) => b.enrolled - a.enrolled)
            .map((w, i) => ({ ...w, rank: i + 1 }));

        return {
            filteredOrders,
            dailyStats,
            totalOrders,
            totalRevenue,
            averageOrder,
            topProducts,
            takeawayCount,
            takeawayRevenue,
            paymentMethods,
            complimentaryCount,
            acquisitionStats,
            topDiscountedProducts,
            topIkramProducts,
            topWorkshops
        };
    }, [orders, selectedPeriod, customStartDate, customEndDate, customers, workshops]);

    const handleItemClick = async (type: 'product' | 'discount' | 'ikram' | 'workshop', item: any) => {
        const title = item.name || item.title;
        setSelectedItem({ type, title, id: item.id });
        setIsPopupLoading(true);
        setPopupData([]);

        try {
            if (type === 'workshop') {
                const regs = await workshopsAPI.getRegistrations(item.id);
                setPopupData(regs);
            } else {
                const results: any[] = [];
                processedData.filteredOrders.forEach(order => {
                    try {
                        const itemsStr = order.paidItems && order.paidItems !== '[]' ? order.paidItems : (order.items || '[]');
                        const orderItems = JSON.parse(itemsStr);

                        orderItems.forEach((oi: any) => {
                            const name = oi.name || 'Unknown';
                            const cleanName = name.replace(' (İkram)', '').trim();
                            const originalPrice = oi.originalPrice !== undefined ? oi.originalPrice : oi.price;

                            let match = false;
                            if (type === 'product' && cleanName === item.name) {
                                match = true;
                            } else if (type === 'discount' && cleanName === item.name && originalPrice > oi.price) {
                                match = true;
                            } else if (type === 'ikram' && cleanName === item.name && (oi.price === 0 || name.includes('(İkram)'))) {
                                match = true;
                            }

                            if (match) {
                                results.push({
                                    id: order.id + '-' + Math.random(),
                                    date: order.createdAt,
                                    customerName: order.customerName || 'Bilinmiyor',
                                    quantity: oi.quantity || 1,
                                    price: oi.price,
                                    originalPrice
                                });
                            }
                        });
                    } catch (e) { }
                });
                setPopupData(results.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
            }
        } catch (e) {
            console.error(e);
        } finally {
            setIsPopupLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary"></div>
            </div>
        );
    }

    const stats = [
        {
            label: 'TOPLAM GELİR',
            value: `₺${(processedData.totalRevenue || 0).toLocaleString('tr-TR', { maximumFractionDigits: 0 })}`,
            change: '',
            trend: 'neutral'
        },
        {
            label: 'ORT. SİPARİŞ',
            value: `₺${(processedData.averageOrder || 0).toLocaleString('tr-TR', { maximumFractionDigits: 0 })}`,
            change: '',
            trend: 'neutral'
        },
        {
            label: 'TOPLAM SİPARİŞ',
            value: (processedData.totalOrders || 0).toString(),
            change: '',
            trend: 'neutral'
        },
        {
            label: 'İKRAM (ADET)',
            value: (processedData.complimentaryCount || 0).toString(),
            change: '',
            trend: 'neutral'
        },
    ];

    const secondaryStats = [
        { label: 'AKTİF KAMPANYA', value: campaigns.filter(c => c.isActive).length.toString() },
        { label: 'TOPLAM KAMPANYA', value: campaigns.length.toString() },
        { label: 'VIP HEDEFLİ', value: campaigns.filter(c => c.targetSegment === 'vip').length.toString() },
        { label: 'YENİ MÜŞTERİ', value: campaigns.filter(c => c.targetSegment === 'new').length.toString() },
    ];

    // Create display data from processed daily stats
    const displayData = processedData.dailyStats;

    // Group data based on period for chart display
    const chartData = (() => {
        if (displayData.length === 0) return [];

        if (selectedPeriod === 'today' || selectedPeriod === 'week' || selectedPeriod === 'month' || (selectedPeriod === 'custom' && displayData.length <= 31)) {
            // Show daily
            return displayData.map(stat => {
                // Ensure date is parsed correctly from YYYY-MM-DD
                const parts = stat.date.split('-');
                const date = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
                return {
                    label: date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }),
                    value: stat.revenue
                };
            });
        } else {
            // Show monthly
            const monthlyMap: Record<string, number> = {};
            displayData.forEach(stat => {
                const parts = stat.date.split('-');
                const date = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
                const key = date.toLocaleDateString('tr-TR', { month: 'short', year: '2-digit' }).toUpperCase();
                monthlyMap[key] = (monthlyMap[key] || 0) + stat.revenue;
            });
            return Object.entries(monthlyMap).map(([label, value]) => ({ label, value }));
        }
    })();

    // Normalize chart values for display
    const maxValue = Math.max(...chartData.map(d => d.value), 1);
    const normalizedChartData = chartData.map(d => ({
        ...d,
        displayValue: (d.value / maxValue) * 100
    }));

    return (
        <div className="space-y-8">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800">ANALİTİK</h2>
                    <p className="text-gray-500 text-sm">Gerçek zamanlı iş zekası ve performans metrikleri</p>
                </div>
                <div className="flex items-center gap-3">
                    {/* Period Filter */}
                    <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2 shadow-sm">
                        <HiOutlineCalendarDays className="w-4 h-4 text-gray-400" />
                        <select
                            value={selectedPeriod}
                            onChange={(e) => setSelectedPeriod(e.target.value as PeriodType)}
                            className="text-sm font-medium text-gray-700 bg-transparent border-none focus:outline-none focus:ring-0 cursor-pointer pr-6"
                        >
                            {PERIOD_OPTIONS.map(option => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    {selectedPeriod === 'custom' && (
                        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-1.5 shadow-sm">
                            <input
                                type="date"
                                value={customStartDate}
                                onChange={(e) => setCustomStartDate(e.target.value)}
                                className="text-sm font-medium text-gray-700 bg-transparent border-none focus:outline-none focus:ring-0"
                            />
                            <span className="text-gray-400">-</span>
                            <input
                                type="date"
                                value={customEndDate}
                                onChange={(e) => setCustomEndDate(e.target.value)}
                                className="text-sm font-medium text-gray-700 bg-transparent border-none focus:outline-none focus:ring-0"
                            />
                        </div>
                    )}

                    {/* Refresh Button */}
                    <button
                        onClick={loadData}
                        className="p-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors shadow-sm"
                        title="Yenile"
                    >
                        <HiOutlineArrowPath className="w-4 h-4 text-gray-600" />
                    </button>

                    {/* Reset Button */}
                    <button
                        onClick={handleReset}
                        disabled={isResetting}
                        className="flex items-center gap-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors disabled:opacity-50"
                    >
                        <HiOutlineTrash className="w-4 h-4" />
                        {isResetting ? 'Sıfırlanıyor...' : 'Verileri Sıfırla'}
                    </button>
                </div>
            </div>

            {/* Period Label */}
            <div className="flex items-center gap-2 text-sm text-gray-500">
                <span className="font-medium">Gösterilen dönem:</span>
                <span className="px-2 py-1 bg-brand-primary/10 text-brand-primary rounded-md font-bold">
                    {selectedPeriod === 'custom' && customStartDate && customEndDate
                        ? `${new Date(customStartDate).toLocaleDateString('tr-TR')} - ${new Date(customEndDate).toLocaleDateString('tr-TR')}`
                        : PERIOD_OPTIONS.find(p => p.value === selectedPeriod)?.label}
                </span>
                {selectedPeriod !== 'all' && (
                    <span className="text-gray-400">
                        ({processedData.dailyStats.length} gün verisi)
                    </span>
                )}
            </div>

            {/* Stats Overview */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                {/* Main Stats */}
                <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {stats.map((stat, index) => (
                        <div key={index} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between h-32">
                            <div>
                                <div className="text-xs font-semibold text-gray-400 tracking-wider mb-1 uppercase">{stat.label}</div>
                                <div className="text-2xl font-bold text-gray-900">{stat.value}</div>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Secondary Stats */}
                <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {secondaryStats.map((stat, index) => (
                        <div key={index} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col justify-center items-center text-center">
                            <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wide mb-1 opacity-80">{stat.label}</div>
                            <div className="text-xl font-bold text-gray-800">{stat.value}</div>
                        </div>
                    ))}
                </div>

                {/* Takeaway Stats Card */}
                <div className="lg:col-span-2">
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 h-full">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center">
                                <span className="text-xl">🛍️</span>
                            </div>
                            <div>
                                <h3 className="font-bold text-lg text-gray-800 uppercase">TAKEAWAY SİPARİŞLER</h3>
                                <p className="text-gray-500 text-xs">
                                    {selectedPeriod === 'custom' && customStartDate && customEndDate
                                        ? `${new Date(customStartDate).toLocaleDateString('tr-TR')} - ${new Date(customEndDate).toLocaleDateString('tr-TR')}`
                                        : PERIOD_OPTIONS.find(p => p.value === selectedPeriod)?.label}
                                    {' '}dönemi
                                </p>
                            </div>
                        </div>
                        <div className="grid grid-cols-3 gap-4">
                            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 font-bold">
                                <div className="text-[10px] text-gray-400 uppercase tracking-wider mb-1">Sipariş</div>
                                <div className="text-lg text-gray-800">{processedData.takeawayCount || 0}</div>
                            </div>
                            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 font-bold">
                                <div className="text-[10px] text-gray-400 uppercase tracking-wider mb-1">Gelir</div>
                                <div className="text-lg text-gray-800">₺{(processedData.takeawayRevenue || 0).toLocaleString('tr-TR', { maximumFractionDigits: 0 })}</div>
                            </div>
                            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 font-bold">
                                <div className="text-[10px] text-gray-400 uppercase tracking-wider mb-1">Ortalama</div>
                                <div className="text-lg text-gray-800">
                                    ₺{processedData.takeawayCount > 0 ? ((processedData.takeawayRevenue || 0) / processedData.takeawayCount).toLocaleString('tr-TR', { maximumFractionDigits: 0 }) : '0'}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Payment Breakdown Card */}
                <div className="lg:col-span-2">
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 h-full">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="w-10 h-10 bg-green-50 rounded-xl flex items-center justify-center">
                                <span className="text-xl">💳</span>
                            </div>
                            <div>
                                <h3 className="font-bold text-lg text-gray-800 uppercase">ÖDEME DAĞILIMI</h3>
                                <p className="text-gray-500 text-xs">Yöntem bazlı gelir kırılımı</p>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 font-bold">
                                <div className="text-[10px] text-gray-400 uppercase mb-1">NAKİT</div>
                                <div className="text-lg text-gray-800">₺{processedData.paymentMethods.cash.toLocaleString('tr-TR', { maximumFractionDigits: 0 })}</div>
                            </div>
                            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 font-bold">
                                <div className="text-[10px] text-gray-400 uppercase mb-1">BANKA K.</div>
                                <div className="text-lg text-gray-800">₺{processedData.paymentMethods.debit.toLocaleString('tr-TR', { maximumFractionDigits: 0 })}</div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Acquisition Source Card */}
                <div className="lg:col-span-4">
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center">
                                <span className="text-xl">📢</span>
                            </div>
                            <div>
                                <h3 className="font-bold text-lg text-gray-800 uppercase">EDİNİM KAYNAKLARI</h3>
                                <p className="text-gray-500 text-xs">Müşterilerin sizi bulduğu kanallar</p>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                            {processedData.acquisitionStats.map((stat, idx) => (
                                <div key={idx} className="p-4 bg-gray-50 rounded-xl border border-gray-100 text-center">
                                    <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">{stat.name}</div>
                                    <div className="text-xl font-bold text-gray-900">{stat.count}</div>
                                    <div className="text-[10px] text-gray-500 mt-1">Müşteri</div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Revenue Chart */}
                <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex justify-between items-center mb-8">
                        <div>
                            <h3 className="text-lg font-bold text-gray-800">GELİR EĞRİSİ</h3>
                            <p className="text-xs text-gray-500 font-medium">
                                {selectedPeriod === 'today' || selectedPeriod === 'week' || selectedPeriod === 'month' || (selectedPeriod === 'custom' && processedData.dailyStats.length <= 31)
                                    ? 'Günlük performans'
                                    : 'Aylık performans'}
                            </p>
                        </div>
                    </div>

                    {normalizedChartData.length > 0 ? (
                        <div className="h-64 flex items-end justify-between gap-1 px-2">
                            {normalizedChartData.map((item, index) => (
                                <div key={index} className="flex flex-col items-center gap-2 group w-full">
                                    <div className="w-full bg-gray-50 rounded-t-lg relative h-48 flex items-end">
                                        <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-gray-800 text-white text-xs py-1 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10 pointer-events-none">
                                            ₺{item.value.toLocaleString('tr-TR', { maximumFractionDigits: 0 })}
                                        </div>
                                        <div
                                            className="w-full bg-brand-primary/80 group-hover:bg-brand-primary transition-all duration-500 rounded-t-sm"
                                            style={{ height: `${item.displayValue}%` }}
                                        ></div>
                                    </div>
                                    <span className="text-[10px] font-bold text-gray-400">{item.label}</span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="h-64 flex items-center justify-center text-gray-400">
                            Bu dönem için veri yok
                        </div>
                    )}
                </div>

                {/* Category Summary */}
                <div className="bg-brand-primary text-white p-6 rounded-2xl shadow-lg shadow-brand-primary/20 flex flex-col justify-between">
                    <div>
                        <h3 className="text-lg font-bold text-white/90 mb-1">DÖNEM PERFORMANSI</h3>
                        <p className="text-sm text-white/60">
                            {selectedPeriod === 'custom' && customStartDate && customEndDate
                                ? `${new Date(customStartDate).toLocaleDateString('tr-TR')} - ${new Date(customEndDate).toLocaleDateString('tr-TR')}`
                                : PERIOD_OPTIONS.find(p => p.value === selectedPeriod)?.label}
                        </p>
                    </div>

                    <div className="space-y-6 my-auto">
                        <div>
                            <div className="text-sm text-white/60 mb-1 uppercase tracking-wider font-medium">TOPLAM SATIŞ</div>
                            <div className="text-4xl font-bold tracking-tight">
                                ₺{(processedData.totalRevenue || 0).toLocaleString('tr-TR', { maximumFractionDigits: 0 })}
                            </div>
                        </div>

                        <div className="space-y-3">
                            <div className="flex items-center justify-between text-sm">
                                <span className="flex items-center gap-2">
                                    <span className="w-3 h-3 rounded-full bg-white"></span>
                                    <span className="font-medium">Sipariş Sayısı</span>
                                </span>
                                <span className="font-bold">{processedData.totalOrders || 0}</span>
                            </div>
                            <div className="flex items-center justify-between text-sm">
                                <span className="flex items-center gap-2">
                                    <span className="w-3 h-3 rounded-full bg-white/60"></span>
                                    <span className="font-medium">Ortalama</span>
                                </span>
                                <span className="font-bold">
                                    ₺{(processedData.averageOrder || 0).toLocaleString('tr-TR', { maximumFractionDigits: 0 })}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Top Lists Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {/* Top Products */}
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden flex flex-col">
                    <div className="p-5 border-b border-gray-100 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-lg">
                            🔥
                        </div>
                        <h3 className="font-bold text-gray-800">En Çok Satılanlar</h3>
                    </div>
                    <div className="p-2 flex-grow flex flex-col gap-1">
                        {processedData.topProducts.length > 0 ? (
                            <>
                                {processedData.topProducts.slice(0, visibleProducts).map((product) => (
                                    <div key={product.rank} onClick={() => handleItemClick('product', product)} className="cursor-pointer flex items-center gap-3 p-3 hover:bg-gray-50 rounded-xl transition-colors">
                                        <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold leading-none shrink-0">
                                            {product.rank}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="font-bold text-gray-900 truncate">{product.name}</div>
                                            <div className="text-xs text-gray-500">{product.quantity} Adet</div>
                                        </div>
                                        <div className="text-right whitespace-nowrap pl-2">
                                            <div className="font-bold text-gray-900">{product.revenue}</div>
                                        </div>
                                    </div>
                                ))}
                                {processedData.topProducts.length > visibleProducts && (
                                    <button
                                        onClick={() => setVisibleProducts(prev => prev + 5)}
                                        className="mt-2 w-full py-2 text-sm font-semibold text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
                                    >
                                        Daha Fazla Göster
                                    </button>
                                )}
                            </>
                        ) : (
                            <div className="flex-grow flex flex-col items-center justify-center p-6 text-gray-400">
                                <span className="text-3xl mb-2 opacity-50">📊</span>
                                <span className="text-sm">Veri bulunamadı</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Top Discounted */}
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden flex flex-col">
                    <div className="p-5 border-b border-gray-100 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center text-lg">
                            🏷️
                        </div>
                        <h3 className="font-bold text-gray-800">En Çok İndirim Uygulananlar</h3>
                    </div>
                    <div className="p-2 flex-grow flex flex-col gap-1">
                        {processedData.topDiscountedProducts.length > 0 ? (
                            <>
                                {processedData.topDiscountedProducts.slice(0, visibleDiscounts).map((product) => (
                                    <div key={product.rank} onClick={() => handleItemClick('discount', product)} className="cursor-pointer flex items-center gap-3 p-3 hover:bg-gray-50 rounded-xl transition-colors">
                                        <div className="w-6 h-6 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center text-xs font-bold leading-none shrink-0">
                                            {product.rank}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="font-bold text-gray-900 truncate">{product.name}</div>
                                            <div className="text-xs text-gray-500">{product.count} İşlem</div>
                                        </div>
                                        <div className="text-right whitespace-nowrap pl-2">
                                            <div className="text-[10px] text-gray-400 uppercase tracking-wider mb-0.5">İndirim</div>
                                            <div className="font-bold text-orange-600 leading-none">{product.totalDiscount}</div>
                                        </div>
                                    </div>
                                ))}
                                {processedData.topDiscountedProducts.length > visibleDiscounts && (
                                    <button
                                        onClick={() => setVisibleDiscounts(prev => prev + 5)}
                                        className="mt-2 w-full py-2 text-sm font-semibold text-orange-600 bg-orange-50 rounded-lg hover:bg-orange-100 transition-colors"
                                    >
                                        Daha Fazla Göster
                                    </button>
                                )}
                            </>
                        ) : (
                            <div className="flex-grow flex flex-col items-center justify-center p-6 text-gray-400">
                                <span className="text-3xl mb-2 opacity-50">🏷️</span>
                                <span className="text-sm">İndirim verisi yok</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Top Ikram */}
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden flex flex-col">
                    <div className="p-5 border-b border-gray-100 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-pink-50 text-pink-600 flex items-center justify-center text-lg">
                            🎁
                        </div>
                        <h3 className="font-bold text-gray-800">En Çok İkram Edilenler</h3>
                    </div>
                    <div className="p-2 flex-grow flex flex-col gap-1">
                        {processedData.topIkramProducts.length > 0 ? (
                            <>
                                {processedData.topIkramProducts.slice(0, visibleIkrams).map((product) => (
                                    <div key={product.rank} onClick={() => handleItemClick('ikram', product)} className="cursor-pointer flex items-center gap-3 p-3 hover:bg-gray-50 rounded-xl transition-colors">
                                        <div className="w-6 h-6 rounded-full bg-pink-100 text-pink-600 flex items-center justify-center text-xs font-bold leading-none shrink-0">
                                            {product.rank}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="font-bold text-gray-900 truncate">{product.name}</div>
                                            <div className="text-[10px] text-pink-500 font-bold uppercase tracking-wider mt-0.5">İkram</div>
                                        </div>
                                        <div className="border border-gray-100 shadow-sm rounded-lg px-2 py-1 bg-white text-center min-w-[2.5rem] ml-2">
                                            <div className="font-bold text-gray-800 leading-tight">{product.count}</div>
                                            <div className="text-[9px] text-gray-400 uppercase tracking-widest">Adet</div>
                                        </div>
                                    </div>
                                ))}
                                {processedData.topIkramProducts.length > visibleIkrams && (
                                    <button
                                        onClick={() => setVisibleIkrams(prev => prev + 5)}
                                        className="mt-2 w-full py-2 text-sm font-semibold text-pink-600 bg-pink-50 rounded-lg hover:bg-pink-100 transition-colors"
                                    >
                                        Daha Fazla Göster
                                    </button>
                                )}
                            </>
                        ) : (
                            <div className="flex-grow flex flex-col items-center justify-center p-6 text-gray-400">
                                <span className="text-3xl mb-2 opacity-50">🎁</span>
                                <span className="text-sm">İkram verisi yok</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Top Workshops */}
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden flex flex-col">
                    <div className="p-5 border-b border-gray-100 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center text-lg">
                            🎨
                        </div>
                        <h3 className="font-bold text-gray-800">En Çok Kayıt Olunan Workshoplar</h3>
                    </div>
                    <div className="p-2 flex-grow flex flex-col gap-1">
                        {processedData.topWorkshops && processedData.topWorkshops.length > 0 ? (
                            <>
                                {processedData.topWorkshops.slice(0, visibleWorkshops).map((workshop) => (
                                    <div key={workshop.rank} onClick={() => handleItemClick('workshop', workshop)} className="cursor-pointer flex items-center gap-3 p-3 hover:bg-gray-50 rounded-xl transition-colors">
                                        <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center text-xs font-bold leading-none shrink-0">
                                            {workshop.rank}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="font-bold text-gray-900 truncate">{workshop.title}</div>
                                            <div className="text-[10px] text-gray-500 font-bold uppercase tracking-wider mt-0.5">
                                                {new Date(workshop.date).toLocaleDateString('tr-TR')}
                                            </div>
                                        </div>
                                        <div className="border border-gray-100 shadow-sm rounded-lg px-2 py-1 bg-white text-center min-w-[2.5rem] ml-2">
                                            <div className="font-bold text-gray-800 leading-tight">{workshop.enrolled}</div>
                                            <div className="text-[9px] text-gray-400 uppercase tracking-widest">Kişi</div>
                                        </div>
                                    </div>
                                ))}
                                {processedData.topWorkshops.length > visibleWorkshops && (
                                    <button
                                        onClick={() => setVisibleWorkshops(prev => prev + 5)}
                                        className="mt-2 w-full py-2 text-sm font-semibold text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-colors"
                                    >
                                        Daha Fazla Göster
                                    </button>
                                )}
                            </>
                        ) : (
                            <div className="flex-grow flex flex-col items-center justify-center p-6 text-gray-400">
                                <span className="text-3xl mb-2 opacity-50">🎨</span>
                                <span className="text-sm">Workshop verisi yok</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Popup Modal */}
            {selectedItem && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-lg max-h-[80vh] flex flex-col shadow-2xl overflow-hidden">
                        <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
                            <div>
                                <h3 className="font-bold text-gray-900">{selectedItem.title}</h3>
                                <p className="text-xs text-gray-500 uppercase tracking-wider">
                                    {selectedItem.type === 'workshop' ? 'KAYIT BİLGİLERİ' : 'SİPARİŞ DETAYLARI'}
                                </p>
                            </div>
                            <button
                                onClick={() => setSelectedItem(null)}
                                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-200 text-gray-500 transition-colors"
                            >
                                ✕
                            </button>
                        </div>
                        <div className="p-4 flex-1 overflow-y-auto">
                            {isPopupLoading ? (
                                <div className="flex justify-center items-center py-10 text-gray-400">
                                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-brand-primary"></div>
                                </div>
                            ) : popupData.length > 0 ? (
                                <div className="space-y-3">
                                    {popupData.map((data, idx) => (
                                        <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 border border-gray-100 rounded-xl">
                                            <div>
                                                <div className="font-bold text-gray-800 text-sm">
                                                    {selectedItem.type === 'workshop' ? (data.userName || data.guestNames?.[0]) : data.customerName}
                                                </div>
                                                <div className="text-xs text-gray-500">
                                                    {new Date(data.createdAt || data.date).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })}
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className="font-bold text-brand-primary text-sm">
                                                    {selectedItem.type === 'workshop' ? `${data.guestCount} Kişi` : `${data.quantity} Adet`}
                                                </div>
                                                {selectedItem.type === 'discount' && data.originalPrice && data.price !== undefined && (
                                                    <div className="text-[10px] text-orange-500 font-bold uppercase mt-0.5">
                                                        İndirim: ₺{(data.originalPrice - data.price) * data.quantity}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="flex flex-col justify-center items-center py-10 text-gray-400">
                                    <span className="text-2xl mb-2 opacity-50">📭</span>
                                    <span className="text-sm">Kayıt/Sipariş bulunamadı</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div >
    );
}
