import React, { useState, useEffect } from 'react';
import { useCart } from '../context/CartContext';
import { PRODUCTS } from '../data';
import { HiXMark, HiOutlineTrash, HiOutlineShoppingCart, HiOutlinePlus, HiOutlineMinus, HiCheckCircle, HiExclamationCircle } from "react-icons/hi2";
import { useNavigate } from 'react-router';
import { useTable } from '../context/TableContext';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../context/ConfirmContext';
import { requestsAPI, analyticsAPI } from '../services/api';

export function CartDrawer() {
    const { items, isCartOpen, closeCart, updateQuantity, removeFromCart, cartTotal, addToCart, clearCart } = useCart();
    const { tableId, sessionId } = useTable();
    const { user } = useAuth();
    const navigate = useNavigate();

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showSuccess, setShowSuccess] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [recommendations, setRecommendations] = useState<any[]>([]); // Moved state declaration

    // Handle escape key to close
    useEffect(() => {
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') closeCart();
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [closeCart]);

    useEffect(() => {
        if (items.length > 0) {
            const itemIds = items.map(i => i.id);

            // Fetch from API
            analyticsAPI.getRecommendations(itemIds).then(recs => {
                setRecommendations(recs);
            }).catch(err => {
                console.error("Failed to get recs", err);
                setRecommendations(getRecommendedProducts(items)); // Fallback to random if API fails
            });
        } else {
            setRecommendations([]);
        }
    }, [items.length]); // Optimize: only when item count changes? Or implies cart content change.

    const { showConfirm } = useConfirm();

    const handleSubmitOrder = async () => {
        if (items.length === 0) return;

        if (!user) {
            showConfirm('Sipariş vermek için giriş yapmalısınız. Giriş sayfasına yönlendirilsin mi?', () => {
                navigate('/login');
                closeCart();
            });
            return;
        }

        if (!tableId) {
            setError('Lütfen bir masa seçin (QR kodu okutun veya URL\'ye ?tableId=1 ekleyin)');
            return;
        }

        setIsSubmitting(true);
        setError(null);

        try {
            const finalTotal = cartTotal; // No tax added

            const payload = {
                tableNumber: tableId,
                items: JSON.stringify(items.map(item => ({
                    headerId: item.id, // Store ProductID
                    id: item.uniqueId, // Use UniqueID as key
                    name: item.name,
                    price: item.price,
                    quantity: item.quantity
                }))),
                total: finalTotal,
                discountAmount: 0,
                status: 'pending',
                sessionId: sessionId,
                customerId: user?.email || user?.username,
                customerName: user?.name || user?.username || `Misafir`
            };

            await requestsAPI.create(payload);

            setShowSuccess(true);
            setTimeout(() => {
                clearCart();
                setShowSuccess(false);
                closeCart();
            }, 2000);
        } catch (err) {
            console.error('[CartDrawer] Order error:', err);
            setError('Sipariş gönderilemedi: ' + (err as Error).message);
        } finally {
            setIsSubmitting(false);
        }
    };

    if (showSuccess) {
        return (
            <div className={`fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm transition-opacity ${showSuccess ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
                <div className="bg-white p-8 rounded-2xl shadow-2xl flex flex-col items-center animate-in zoom-in duration-300">
                    <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-4">
                        <HiCheckCircle className="w-12 h-12 text-green-600" />
                    </div>
                    <h2 className="text-2xl font-bold text-gray-900">Siparişiniz Alındı!</h2>
                    <p className="text-gray-500 mt-2 text-center">Mutfağa iletildi.</p>
                </div>
            </div>
        );
    }

    return (
        <>
            {/* Backdrop */}
            <div
                className={`fixed inset-0 bg-brand-primary/20 backdrop-blur-sm z-[60] transition-opacity duration-300 ${isCartOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
                    }`}
                onClick={closeCart}
            />

            {/* Drawer */}
            <div
                className={`fixed top-0 right-0 bottom-0 w-full sm:w-[400px] bg-white shadow-2xl z-[70] transform transition-transform duration-300 ease-in-out flex flex-col ${isCartOpen ? 'translate-x-0' : 'translate-x-full'
                    }`}
            >
                <div className="p-4 border-b border-brand-secondary flex items-center justify-between bg-brand-cream/50">
                    <div>
                        {user && (
                            <div className="text-[10px] font-semibold text-brand-primary uppercase tracking-wider mb-0.5">
                                Hoşgeldiniz, {(user.name || user.username).split('@')[0]}
                            </div>
                        )}
                        <h2 className="text-xl font-bold text-gray-900">Siparişiniz ({items.reduce((a, b) => a + b.quantity, 0)})</h2>
                    </div>
                    <button
                        onClick={closeCart}
                        className="p-2 hover:bg-black/5 rounded-full transition-colors"
                    >
                        <HiXMark className="w-6 h-6" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto">
                    <div className="p-4 space-y-4">
                        {items.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-60 min-h-[50vh]">
                                <HiOutlineShoppingCart className="w-12 h-12" />
                                <p>Siparişiniz boş</p>
                                <button onClick={closeCart} className="text-brand-primary font-medium hover:underline">Alışverişe Başla</button>
                            </div>
                        ) : (
                            items.map((item) => (
                                <div key={item.uniqueId} className="flex gap-4 p-3 bg-white rounded-xl border border-brand-secondary shadow-sm">
                                    <div className="w-20 h-20 bg-brand-cream rounded-lg overflow-hidden shrink-0">
                                        <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                                    </div>
                                    <div className="flex-1 flex flex-col justify-between">
                                        <div>
                                            <h3 className="font-semibold text-gray-900 line-clamp-1">{item.name}</h3>
                                            <div className="text-brand-primary font-bold text-sm">₺{item.price.toFixed(2)}</div>
                                        </div>
                                        <div className="flex items-center justify-between mt-2">
                                            <div className="flex items-center bg-brand-secondary rounded-lg">
                                                <button
                                                    onClick={() => updateQuantity(item.uniqueId, item.quantity - 1)}
                                                    className="w-7 h-7 flex items-center justify-center rounded-l-lg hover:bg-black/5 active:bg-black/10 transition-colors"
                                                >
                                                    <HiOutlineMinus className="w-4 h-4" />
                                                </button>
                                                <span className="w-8 text-center text-sm font-medium">{item.quantity}</span>
                                                <button
                                                    onClick={() => updateQuantity(item.uniqueId, item.quantity + 1)}
                                                    className="w-7 h-7 flex items-center justify-center rounded-r-lg hover:bg-black/5 active:bg-black/10 transition-colors"
                                                >
                                                    <HiOutlinePlus className="w-4 h-4" />
                                                </button>
                                            </div>
                                            <button
                                                onClick={() => removeFromCart(item.uniqueId)}
                                                className="text-gray-400 hover:text-red-500 p-1"
                                            >
                                                <HiOutlineTrash className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    {/* Recommendations (Inside Scroll) */}
                    {items.length > 0 && recommendations.length > 0 && (
                        <div className="p-4 bg-brand-cream/30 border-t border-brand-secondary mb-2">
                            <h3 className="font-bold text-gray-800 text-sm mb-3">Şununla iyi gider ✨</h3>
                            <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
                                {recommendations.map(product => (
                                    <div key={product.id} className="flex-shrink-0 w-32 bg-white rounded-xl shadow-sm border border-brand-secondary p-2 flex flex-col gap-2">
                                        <div className="aspect-square rounded-lg bg-gray-100 overflow-hidden relative group">
                                            <img src={product.image} alt={product.name} className="w-full h-full object-cover" />
                                            <button
                                                onClick={() => addToCart({ ...product, id: product.id.toString() })}
                                                className="absolute bottom-1 right-1 w-7 h-7 bg-white rounded-full text-brand-primary shadow-md flex items-center justify-center hover:bg-brand-primary hover:text-white transition-colors"
                                            >
                                                <HiOutlinePlus className="w-4 h-4" />
                                            </button>
                                        </div>
                                        <div>
                                            <div className="text-xs font-semibold text-gray-800 line-clamp-1">{product.name}</div>
                                            <div className="text-xs text-brand-primary font-bold">₺{product.price}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {items.length > 0 && (
                    <div className="p-4 bg-white border-t border-brand-secondary space-y-4 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] z-10">
                        {error && (
                            <div className="p-3 bg-red-50 border border-red-100 rounded-lg flex items-center gap-2 text-red-600 text-sm">
                                <HiExclamationCircle size={16} className="shrink-0" />
                                {error}
                            </div>
                        )}
                        {!tableId && !error && (
                            <div className="p-3 bg-amber-50 border border-amber-100 rounded-lg flex items-center gap-2 text-amber-600 text-sm">
                                <HiExclamationCircle size={16} className="shrink-0" />
                                Masa seçili değil. Lütfen QR okutun.
                            </div>
                        )}

                        <div className="space-y-2 text-sm">
                            <div className="flex justify-between text-gray-600">
                                <span>Ara Toplam</span>
                                <span>₺{cartTotal.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between font-bold text-lg text-gray-900 pt-2 border-t border-dashed border-gray-200">
                                <span>Toplam</span>
                                <span>₺{cartTotal.toFixed(2)}</span>
                            </div>
                        </div>

                        <button
                            onClick={handleSubmitOrder}
                            disabled={isSubmitting || !tableId}
                            className="w-full bg-brand-primary text-white font-bold py-3.5 rounded-xl shadow-lg shadow-brand-primary/25 hover:shadow-brand-primary/40 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center gap-2"
                        >
                            {isSubmitting ? (
                                <>
                                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    <span>İşleniyor...</span>
                                </>
                            ) : (
                                'Siparişi Onayla'
                            )}
                        </button>
                        <button
                            onClick={closeCart}
                            className="w-full py-2 text-gray-500 font-medium hover:text-gray-900 transition-colors"
                        >
                            Alışverişe Devam Et
                        </button>
                    </div>
                )}
            </div >
        </>
    );
}

function getRecommendedProducts(cartItems: any[]) {
    // Fallback recommendation logic
    const hasFood = cartItems.some((item: any) => ['Tatlı', 'Pastane', 'Sandviç'].includes(item.category));
    const hasDrink = cartItems.some((item: any) => ['Kahve', 'Soğuk İçecekler'].includes(item.category));

    let recommendedCategories: string[] = [];

    if (hasFood && !hasDrink) {
        recommendedCategories = ['Kahve', 'Soğuk İçecekler'];
    } else if (hasDrink && !hasFood) {
        recommendedCategories = ['Tatlı', 'Pastane'];
    } else {
        recommendedCategories = ['Tatlı', 'Kahve'];
    }

    // Filter products from those categories that are NOT in cart
    return PRODUCTS.filter(p =>
        recommendedCategories.includes(p.category) &&
        !cartItems.find((i: any) => i.id === p.id)
    ).sort(() => 0.5 - Math.random()).slice(0, 5);
}
