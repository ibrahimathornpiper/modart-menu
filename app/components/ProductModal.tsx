
import React from 'react';
import { HiXMark } from "react-icons/hi2";

interface ProductModalProps {
    product: {
        id: string;
        name: string;
        description?: string;
        price: number;
        image: string;
        category: string;
        availableStock?: number; // Added
    } | null;
    isOpen: boolean;
    onClose: () => void;
}

export function ProductModal({ product, isOpen, onClose }: ProductModalProps) {
    if (!isOpen || !product) return null;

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

                    <div className="text-xl font-bold text-brand-primary mb-6">
                        ₺{product.price.toFixed(2)}
                    </div>

                    <div 
                        className="text-gray-600 leading-relaxed max-w-none prose prose-sm prose-p:my-1 prose-h1:text-lg prose-h2:text-md prose-ul:list-disc prose-ol:list-decimal prose-ul:pl-4 prose-ol:pl-4"
                        dangerouslySetInnerHTML={{ __html: product.description || '' }} 
                    />
                </div>
            </div>
        </div>
    );
}
