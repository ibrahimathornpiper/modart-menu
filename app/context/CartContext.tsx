
import React, { createContext, useContext, useState, type ReactNode } from 'react';
import { useToast } from './ToastContext';

export interface CartItem {
    id: string; // Product ID
    uniqueId: string; // Unique instance ID
    name: string;
    price: number;
    image: string;
    quantity: number;
}

interface CartContextType {
    items: CartItem[];
    addToCart: (item: Omit<CartItem, 'quantity' | 'uniqueId'>, quantity?: number) => void;
    removeFromCart: (uniqueId: string) => void;
    updateQuantity: (uniqueId: string, quantity: number) => void;
    clearCart: () => void;
    cartCount: number;
    cartTotal: number;
    isCartOpen: boolean;
    openCart: () => void;
    closeCart: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
    const [items, setItems] = useState<CartItem[]>([]);
    const [isCartOpen, setIsCartOpen] = useState(false);
    const { showToast } = useToast();

    const openCart = () => setIsCartOpen(true);
    const closeCart = () => setIsCartOpen(false);

    const addToCart = (product: Omit<CartItem, 'quantity' | 'uniqueId'>, quantity: number = 1) => {
        const newItem = {
            ...product,
            quantity,
            uniqueId: `${product.id}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
        };
        setItems(currentItems => [...currentItems, newItem]);
        showToast(`${product.name} siparişe eklendi`, 'success');
    };

    const removeFromCart = (uniqueId: string) => {
        setItems(currentItems => currentItems.filter(item => item.uniqueId !== uniqueId));
    };

    const updateQuantity = (uniqueId: string, quantity: number) => {
        if (quantity < 1) {
            removeFromCart(uniqueId);
            return;
        }
        setItems(currentItems =>
            currentItems.map(item =>
                item.uniqueId === uniqueId ? { ...item, quantity } : item
            )
        );
    };

    const clearCart = () => {
        setItems([]);
    };

    const cartCount = items.reduce((sum, item) => sum + item.quantity, 0);
    const cartTotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    return (
        <CartContext.Provider value={{ items, addToCart, removeFromCart, updateQuantity, clearCart, cartCount, cartTotal, isCartOpen, openCart, closeCart }}>
            {children}
        </CartContext.Provider>
    );
}

export function useCart() {
    const context = useContext(CartContext);
    if (context === undefined) {
        throw new Error('useCart must be used within a CartProvider');
    }
    return context;
}
