
import React from 'react';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { HiOutlinePlus, HiOutlineMinus } from "react-icons/hi2";

interface ProductProps {
    id: string;
    name: string;
    price: number;
    originalPrice?: number;
    description: string;
    image: string;
    category: string;
    rating?: number;
    reviews?: number;
    calories?: number;
    prepTime?: string;
    isOutOfStock?: boolean;
    availableStock?: number; // Added availableStock
    onOpenModal: () => void;
}

export function ProductCard({
    id,
    name,
    price,
    originalPrice,
    image,
    category,
    isOutOfStock,
    availableStock, // Added
    onOpenModal
}: ProductProps) {
    const { addToCart, items, updateQuantity } = useCart();
    const { showToast } = useToast();

    // Find if item is in cart
    const cartItem = items.find(item => item.id === id);
    const quantity = cartItem?.quantity || 0;

    const handleAddToCart = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (isOutOfStock) return;

        // Check stock limit
        if (availableStock !== undefined && quantity + 1 > availableStock) {
            showToast(`Stokta sadece ${availableStock} adet var.`, 'error');
            return;
        }

        addToCart({ id, name, price, image });
    };

    const handleIncrease = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (isOutOfStock) return;

        // Check stock limit
        if (availableStock !== undefined && quantity + 1 > availableStock) {
            showToast(`Stokta sadece ${availableStock} adet var.`, 'error');
            return;
        }

        updateQuantity(id, quantity + 1);
    }

    const handleDecrease = (e: React.MouseEvent) => {
        e.stopPropagation();
        updateQuantity(id, quantity - 1);
    }

    return (
        <div
            onClick={onOpenModal}
            className={`group bg-white rounded-xl shadow-sm hover:shadow-xl hover:shadow-brand-primary/10 transition-all duration-300 overflow-hidden border ${quantity > 0 ? 'border-brand-primary ring-1 ring-brand-primary/20' : 'border-brand-secondary'} cursor-pointer flex flex-col h-full ${isOutOfStock ? 'opacity-75' : ''}`}
        >
            <div className="relative aspect-[4/3] overflow-hidden bg-brand-cream">
                <img
                    src={image}
                    alt={name}
                    className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ${isOutOfStock ? 'grayscale' : ''}`}
                />

                {/* Out of Stock Badge */}
                {isOutOfStock && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                        <span className="bg-red-500 text-white px-3 py-1 rounded-full text-sm font-bold shadow-lg">
                            Tükendi
                        </span>
                    </div>
                )}

                {!isOutOfStock && (
                    quantity > 0 ? (
                        <div className="absolute bottom-2 right-2 flex items-center bg-brand-primary rounded-full shadow-lg z-10 overflow-hidden animate-in zoom-in duration-200">
                            <button
                                onClick={handleDecrease}
                                className="h-8 w-8 flex items-center justify-center text-white hover:bg-black/10 active:bg-black/20 transition-colors"
                            >
                                <HiOutlineMinus className="w-4 h-4" />
                            </button>
                            <span className="w-6 text-center text-white font-bold text-sm">{quantity}</span>
                            <button
                                onClick={handleIncrease}
                                className="h-8 w-8 flex items-center justify-center text-white hover:bg-black/10 active:bg-black/20 transition-colors"
                            >
                                <HiOutlinePlus className="w-4 h-4" />
                            </button>
                        </div>
                    ) : (
                        <button
                            onClick={handleAddToCart}
                            className="absolute bottom-2 right-2 h-8 w-8 bg-brand-primary text-white rounded-full flex items-center justify-center shadow-md hover:bg-brand-primary/90 hover:scale-105 active:scale-95 transition-all z-10"
                            aria-label="Add to cart"
                        >
                            <HiOutlinePlus className="w-4 h-4" />
                        </button>
                    )
                )}
            </div>

            <div className="p-3 flex flex-col flex-1">
                <h3 className="font-semibold text-sm md:text-lg text-gray-900 mb-0.5 group-hover:text-brand-primary transition-colors line-clamp-2 leading-tight">
                    {name}
                </h3>
                <p className="text-xs text-gray-500 mb-2 truncate">
                    {category}
                </p>
                <div className="mt-auto pt-1 flex items-center justify-between gap-2">
                    {originalPrice && originalPrice > price ? (
                        <>
                            <span className="font-bold text-brand-primary text-base md:text-lg">
                                ₺{price.toFixed(0)}
                            </span>
                            <span className="text-sm text-gray-400 line-through">
                                ₺{originalPrice.toFixed(0)}
                            </span>
                        </>
                    ) : (
                        <span className="font-bold text-brand-primary text-base md:text-lg">
                            ₺{price.toFixed(0)}
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
}
