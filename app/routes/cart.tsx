
import React, { useState } from 'react';
import { HiOutlineShoppingCart, HiOutlineTrash, HiOutlineCheckCircle } from "react-icons/hi2";
import { Link, useNavigate } from 'react-router';
import { Layout } from '../components/Layout';
import { useCart } from '../context/CartContext';
import { useTable } from '../context/TableContext';
import { useAuth } from '../context/AuthContext';
import { requestsAPI } from '../services/api';

export default function Cart() {
    const { items, updateQuantity, removeFromCart, cartTotal, clearCart } = useCart();
    const { tableId, sessionId } = useTable();
    const { user } = useAuth();
    const navigate = useNavigate();

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showSuccess, setShowSuccess] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmitOrder = async () => {
        console.log('handleSubmitOrder called. Items:', items.length, 'TableId:', tableId);
        if (items.length === 0) return;

        if (!tableId) {
            console.error('No tableId');
            setError('Lütfen bir masa seçin. URL\'ye tableId ekleyin (örn: /?tableId=1)');
            return;
        }

        setIsSubmitting(true);
        setError(null);

        try {
            const payload = {
                tableNumber: tableId,
                items: items.map(item => ({
                    id: item.id,
                    name: item.name,
                    price: item.price,
                    quantity: item.quantity
                })),
                total: Math.round(cartTotal * 100) / 100,
                discountAmount: 0,
                status: 'pending',
                sessionId: sessionId,
                customerId: user?.email || user?.username,
                customerName: user?.name || user?.username || `Misafir`
            };
            console.log('Sending order payload:', payload);

            await requestsAPI.create(payload);
            console.log('Order sent successfully');

            setShowSuccess(true);
            clearCart();

            // Hide success after 3 seconds
            setTimeout(() => {
                setShowSuccess(false);
            }, 3000);
        } catch (err) {
            console.error('Order submission error:', err);
            setError('Sipariş gönderilemedi: ' + (err as Error).message);
        } finally {
            setIsSubmitting(false);
        }
    };

    if (showSuccess) {
        return (
            <Layout>
                <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-6 animate-in fade-in zoom-in duration-300">
                    <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center">
                        <HiOutlineCheckCircle className="w-16 h-16 text-green-500" />
                    </div>
                    <div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-2">Siparişiniz Alındı!</h2>
                        <p className="text-gray-500">Siparişiniz mutfağa iletildi. Kısa sürede hazırlanacak.</p>
                        {tableId && <p className="text-sm text-brand-primary mt-2">Masa {tableId}</p>}
                    </div>
                    <Link
                        to="/"
                        className="px-8 py-3 bg-brand-primary text-white rounded-xl font-medium hover:bg-brand-primary/90 transition-all shadow-lg hover:shadow-brand-primary/25"
                    >
                        Menüye Dön
                    </Link>
                </div>
            </Layout>
        );
    }

    if (items.length === 0) {
        return (
            <Layout>
                <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-6">
                    <div className="w-24 h-24 bg-brand-secondary rounded-full flex items-center justify-center">
                        <HiOutlineShoppingCart className="w-10 h-10 text-brand-primary" />
                    </div>
                    <div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-2">Siparişiniz boş</h2>
                        <p className="text-gray-500">Henüz siparişinize bir şey eklemediniz.</p>
                    </div>
                    <Link
                        to="/"
                        className="px-8 py-3 bg-brand-primary text-white rounded-xl font-medium hover:bg-brand-primary/90 transition-all shadow-lg hover:shadow-brand-primary/25"
                    >
                        Alışverişe Başla
                    </Link>
                </div>
            </Layout>
        );
    }

    return (
        <Layout>
            <div className="max-w-4xl mx-auto">
                <h1 className="text-3xl font-bold text-gray-900 mb-8">Siparişim</h1>

                {tableId && (
                    <div className="mb-6 p-3 bg-brand-primary/10 border border-brand-primary/20 rounded-xl text-center">
                        <span className="font-medium text-brand-primary">Masa {tableId}</span>
                    </div>
                )}

                {error && (
                    <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
                        {error}
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-2 space-y-4">
                        {items.map((item) => (
                            <div
                                key={item.id}
                                className="flex flex-col sm:flex-row items-center gap-4 p-4 bg-white rounded-2xl shadow-sm border border-brand-secondary"
                            >
                                <div className="w-24 h-24 bg-brand-cream rounded-xl overflow-hidden shrink-0">
                                    <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                                </div>

                                <div className="flex-1 text-center sm:text-left">
                                    <h3 className="font-semibold text-lg text-gray-900">{item.name}</h3>
                                    <p className="text-brand-primary font-bold">₺{item.price.toFixed(0)}</p>
                                </div>

                                <div className="flex items-center gap-4">
                                    <div className="flex items-center bg-brand-secondary rounded-lg p-1">
                                        <button
                                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                            className="w-8 h-8 flex items-center justify-center rounded-md bg-white text-brand-primary shadow-sm hover:scale-105 active:scale-95 transition-all"
                                        >
                                            -
                                        </button>
                                        <span className="w-10 text-center font-medium text-gray-900">{item.quantity}</span>
                                        <button
                                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                            className="w-8 h-8 flex items-center justify-center rounded-md bg-white text-brand-primary shadow-sm hover:scale-105 active:scale-95 transition-all"
                                        >
                                            +
                                        </button>
                                    </div>

                                    <button
                                        onClick={() => removeFromCart(item.id)}
                                        className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                    >
                                        <HiOutlineTrash className="w-5 h-5" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="lg:col-span-1">
                        <div className="bg-white rounded-2xl shadow-sm border border-brand-secondary p-6 sticky top-24">
                            <h2 className="text-xl font-bold text-gray-900 mb-6">Sipariş Özeti</h2>

                            <div className="space-y-3 mb-6">
                                <div className="flex justify-between text-gray-600">
                                    <span>Ara Toplam</span>
                                    <span>₺{cartTotal.toFixed(0)}</span>
                                </div>
                                <div className="border-t border-brand-secondary pt-3 flex justify-between font-bold text-lg text-gray-900">
                                    <span>Toplam</span>
                                    <span>₺{cartTotal.toFixed(0)}</span>
                                </div>
                            </div>

                            <button
                                onClick={handleSubmitOrder}
                                disabled={isSubmitting || !tableId}
                                className="w-full bg-brand-primary text-white font-semibold py-3.5 px-4 rounded-xl hover:bg-brand-primary/90 shadow-lg shadow-brand-primary/25 hover:shadow-brand-primary/40 active:scale-[0.98] transition-all mb-3 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isSubmitting ? 'Gönderiliyor...' : 'Siparişi Onayla'}
                            </button>

                            {!tableId && (
                                <p className="text-xs text-center text-amber-600 mb-3">
                                    Sipariş vermek için masa seçin
                                </p>
                            )}

                            <button
                                onClick={clearCart}
                                className="w-full bg-transparent border border-brand-secondary text-gray-600 font-medium py-3 px-4 rounded-xl hover:bg-brand-secondary/20 transition-all"
                            >
                                Siparişi Temizle
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </Layout>
    );
}
