
import React from 'react';
import { useCart } from '../context/CartContext';
import { HiXMark, HiOutlinePlus, HiOutlineMinus } from "react-icons/hi2";

interface ProductModalProps {
    product: {
        id: string;
        name: string;
        description: string;
        price: number;
        image: string;
        category: string;
        availableStock?: number; // Added
    } | null;
    isOpen: boolean;
    onClose: () => void;
}

export function ProductModal({ product, isOpen, onClose }: ProductModalProps) {
    const { addToCart, items, updateQuantity } = useCart();
    const [quantity, setQuantity] = React.useState(1);

    // Check if item is already in cart
    const existingItem = product ? items.find(item => item.id === product.id) : undefined;
    const isUpdate = !!existingItem;
    const currentCartQty = existingItem?.quantity || 0;

    // Sync quantity when modal opens
    React.useEffect(() => {
        if (isOpen && product) {
            if (existingItem) {
                setQuantity(existingItem.quantity);
            } else {
                setQuantity(1);
            }
        }
    }, [isOpen, product, existingItem?.quantity]);

    const increaseQuantity = () => {
        if (product?.availableStock !== undefined && quantity + 1 > product.availableStock) {
            alert(`Stokta sadece ${product.availableStock} adet var.`);
            return;
        }
        setQuantity(q => q + 1);
    };

    const decreaseQuantity = () => setQuantity(q => q > 1 ? q - 1 : 1);

    if (!isOpen || !product) return null;

    const handleAction = () => {
        if (isUpdate) {
            // Update existing quantity
            updateQuantity(product.id, quantity);
        } else {
            // Add new item with specific quantity
            addToCart(product, quantity);
        }
        onClose();
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div
                className="absolute inset-0 bg-brand-primary/20 backdrop-blur-sm transition-opacity"
                onClick={onClose}
            ></div>

            <div className="relative bg-white rounded-3xl overflow-hidden max-w-2xl w-full shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col md:flex-row max-h-[90vh] border border-brand-secondary">
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 z-10 p-2 bg-white/50 hover:bg-white text-gray-800 rounded-full backdrop-blur-md transition-colors"
                >
                    <HiXMark className="w-6 h-6" />
                </button>

                <div className="md:w-1/2 h-64 md:h-auto bg-brand-cream">
                    <img
                        src={product.image}
                        alt={product.name}
                        className="w-full h-full object-cover"
                    />
                </div>

                <div className="md:w-1/2 p-6 md:p-8 flex flex-col overflow-y-auto">
                    <div className="inline-block px-3 py-1 rounded-full bg-brand-secondary text-brand-primary text-xs font-semibold mb-4 w-fit border border-brand-primary/10">
                        {product.category}
                    </div>

                    <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
                        {product.name}
                    </h2>

                    <p className="text-gray-600 leading-relaxed mb-6">
                        {product.description}
                    </p>

                    <div className="mt-auto pt-6 border-t border-brand-secondary">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-3 bg-brand-secondary/30 rounded-xl p-1">
                                <button
                                    onClick={decreaseQuantity}
                                    className="w-8 h-8 flex items-center justify-center rounded-lg bg-white text-brand-primary hover:bg-brand-primary hover:text-white transition-colors disabled:opacity-50"
                                    disabled={quantity <= 1}
                                >
                                    <HiOutlineMinus className="w-5 h-5" />
                                </button>
                                <span className="font-bold text-lg min-w-[1.5rem] text-center">{quantity}</span>
                                <button
                                    onClick={increaseQuantity}
                                    className="w-8 h-8 flex items-center justify-center rounded-lg bg-white text-brand-primary hover:bg-brand-primary hover:text-white transition-colors"
                                >
                                    <HiOutlinePlus className="w-5 h-5" />
                                </button>
                            </div>
                            <div className="text-2xl font-bold text-brand-primary">
                                ₺{(product.price * quantity).toFixed(2)}
                            </div>
                        </div>

                        <button
                            onClick={handleAction}
                            className="w-full bg-brand-primary hover:bg-brand-primary/90 text-white px-6 py-3.5 rounded-xl font-medium shadow-lg hover:shadow-brand-primary/25 transition-all active:scale-95 flex items-center justify-center gap-2"
                        >
                            <span>{isUpdate ? 'Siparişi Güncelle' : 'Siparişe Ekle'}</span>
                            <span className="bg-white/20 px-2 py-0.5 rounded text-sm">₺{(product.price * quantity).toFixed(2)}</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
