import React, { useState, useEffect } from 'react';
import { ordersAPI, productsAPI, tablesAPI, type Order, type Product, type Table } from '../../services/api';

export default function AdminDashboard() {
    const [orders, setOrders] = useState<Order[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [tables, setTables] = useState<Table[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const [ordersData, productsData, tablesData] = await Promise.all([
                ordersAPI.getAll(),
                productsAPI.getAll(),
                tablesAPI.getAll(),
            ]);
            setOrders(ordersData);
            setProducts(productsData);
            setTables(tablesData);
        } catch (error) {
            console.error('Failed to load dashboard data:', error);
        } finally {
            setLoading(false);
        }
    };

    // Calculate real stats (Using Turkey Time UTC+3)
    const turkeyOffset = 3 * 60 * 60 * 1000;
    const now = new Date();
    const turkeyNow = new Date(now.getTime() + turkeyOffset);
    const turkeyTodayStr = turkeyNow.toISOString().split('T')[0];

    const todayOrders = orders.filter(o => {
        const orderTurkeyDate = new Date(new Date(o.createdAt).getTime() + turkeyOffset).toISOString().split('T')[0];
        return orderTurkeyDate === turkeyTodayStr;
    });

    const dailyRevenue = todayOrders.reduce((sum, o) => sum + (o.paidTotal || 0), 0);
    const activeTables = tables.filter(t => t.status === 'active').length;
    const totalOrders = orders.length;
    const totalProducts = products.length;

    // Calculate Payment Methods for Today
    const todayPaymentMethods = { cash: 0, credit: 0, debit: 0 };
    todayOrders.forEach(order => {
        try {
            const payments = JSON.parse(order.payments || '[]');
            if (Array.isArray(payments) && payments.length > 0) {
                payments.forEach((p: any) => {
                    const method = (p.method || 'Nakit').toLowerCase();
                    if (method === 'nakit' || method === 'cash') todayPaymentMethods.cash += p.amount;
                    else if (method === 'kredi kartı' || method === 'credit') todayPaymentMethods.credit += p.amount;
                    else if (method === 'banka kartı' || method === 'debit') todayPaymentMethods.debit += p.amount;
                });
            } else if (order.paidTotal > 0) {
                todayPaymentMethods.cash += order.paidTotal;
            }
        } catch (e) {
            if (order.paidTotal > 0) todayPaymentMethods.cash += order.paidTotal;
        }
    });

    // Get recent orders (last 5)
    const recentOrders = orders.slice(0, 5);

    // Calculate popular products from orders
    const productCounts: Record<string, number> = {};
    orders.forEach(order => {
        try {
            const items = JSON.parse(order.items);
            items.forEach((item: any) => {
                productCounts[item.name] = (productCounts[item.name] || 0) + item.quantity;
            });
        } catch (e) { }
    });

    const popularProducts = Object.entries(productCounts)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 4)
        .map(([name, count]) => ({
            name,
            count,
            percent: Math.min(100, (count / Math.max(...Object.values(productCounts))) * 100) || 0
        }));

    const stats = [
        { label: 'Toplam Sipariş', value: totalOrders.toLocaleString(), change: '+12%', color: 'blue' },
        { label: 'Günlük Ciro', value: `₺${dailyRevenue.toLocaleString()}`, change: '+23%', color: 'green' },
        { label: 'Aktif Masa', value: activeTables.toString(), change: `/${tables.length}`, color: 'orange' },
        { label: 'Toplam Ürün', value: totalProducts.toString(), change: '+5%', color: 'purple' },
    ];

    const getTimeDiff = (dateStr: string) => {
        const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
        if (diff < 60) return `${diff} dk önce`;
        if (diff < 1440) return `${Math.floor(diff / 60)} saat önce`;
        return `${Math.floor(diff / 1440)} gün önce`;
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'bekliyor': return 'text-yellow-600';
            case 'hazırlanıyor': return 'text-blue-600';
            case 'tamamlandı': return 'text-green-600';
            default: return 'text-gray-600';
        }
    };

    const getStatusText = (status: string) => {
        switch (status) {
            case 'bekliyor': return 'Bekliyor';
            case 'hazırlanıyor': return 'Hazırlanıyor';
            case 'tamamlandı': return 'Tamamlandı';
            default: return status;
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
        <div className="space-y-8">
            <h2 className="text-2xl font-bold text-gray-800">Genel Bakış</h2>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {stats.map((stat, index) => (
                    <div key={index} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
                        <div className="flex items-center justify-between mb-4">
                            <span className="text-gray-500 font-medium text-sm">{stat.label}</span>
                            <span className={`text-xs font-bold px-2 py-1 rounded-full bg-${stat.color}-100 text-${stat.color}-600`}>
                                {stat.change}
                            </span>
                        </div>
                        <div className="text-3xl font-bold text-gray-900">{stat.value}</div>
                    </div>
                ))}
            </div>

            {/* Payment Breakdown Card (Full Width for visibility) */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-bold text-gray-800 uppercase tracking-tight">GÜNLÜK ÖDEME DAĞILIMI</h3>
                    <div className="flex items-center gap-2 text-xs font-bold text-gray-400">
                        <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                        Bugün (TR Saati)
                    </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                    <div className="p-5 bg-blue-50/50 rounded-2xl border border-blue-100 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-2 opacity-10 group-hover:opacity-20 transition-opacity">💵</div>
                        <span className="text-[11px] font-bold text-blue-500 uppercase tracking-widest mb-2 block">NAKİT</span>
                        <span className="text-3xl font-bold text-gray-900">₺{todayPaymentMethods.cash.toLocaleString()}</span>
                    </div>
                    <div className="p-5 bg-purple-50/50 rounded-2xl border border-purple-100 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-2 opacity-10 group-hover:opacity-20 transition-opacity">💳</div>
                        <span className="text-[11px] font-bold text-purple-500 uppercase tracking-widest mb-2 block">KREDİ KARTI</span>
                        <span className="text-3xl font-bold text-gray-900">₺{todayPaymentMethods.credit.toLocaleString()}</span>
                    </div>
                    <div className="p-5 bg-orange-50/50 rounded-2xl border border-orange-100 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-2 opacity-10 group-hover:opacity-20 transition-opacity">🏦</div>
                        <span className="text-[11px] font-bold text-orange-500 uppercase tracking-widest mb-2 block">BANKA KARTI</span>
                        <span className="text-3xl font-bold text-gray-900">₺{todayPaymentMethods.debit.toLocaleString()}</span>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Recent Orders */}
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-800">Son Siparişler</h3>
                        <button className="text-sm text-brand-primary font-medium hover:underline">Tümünü Gör</button>
                    </div>
                    <div className="space-y-4">
                        {recentOrders.length > 0 ? recentOrders.map((order) => (
                            <div key={order.id} className="flex items-center justify-between p-4 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors">
                                <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center font-bold text-gray-500">#{order.id}</div>
                                    <div>
                                        <div className="font-semibold text-gray-900">Masa {order.tableNumber || '-'}</div>
                                        <div className="text-xs text-gray-500">{getTimeDiff(order.createdAt)}</div>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="font-bold text-gray-900">₺{order.total}</div>
                                    <div className={`text-xs font-medium ${getStatusColor(order.status)}`}>{getStatusText(order.status)}</div>
                                </div>
                            </div>
                        )) : (
                            <div className="text-center text-gray-500 py-8">Henüz sipariş yok</div>
                        )}
                    </div>
                </div>

                {/* Popular Products */}
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-800">Popüler Ürünler</h3>
                        <button className="text-sm text-brand-primary font-medium hover:underline">Raporu Gör</button>
                    </div>
                    <div className="space-y-4">
                        {popularProducts.length > 0 ? popularProducts.map((item, i) => (
                            <div key={i} className="space-y-2">
                                <div className="flex items-center justify-between text-sm">
                                    <span className="font-medium text-gray-700">{item.name}</span>
                                    <span className="text-gray-500">{item.count} Adet</span>
                                </div>
                                <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
                                    <div className="h-full bg-brand-primary opacity-80 rounded-full" style={{ width: `${item.percent}%` }}></div>
                                </div>
                            </div>
                        )) : (
                            <div className="text-center text-gray-500 py-8">Henüz satış verisi yok</div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
