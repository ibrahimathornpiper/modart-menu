import React from 'react';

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
    availableStock?: number;
    onOpenModal: () => void;
}

export function ProductCard({
    name,
    price,
    originalPrice,
    image,
    category,
    isOutOfStock,
    description,
    onOpenModal,
}: ProductProps) {

    return (
        <div
            onClick={onOpenModal}
            className={`cursor-pointer group bg-white rounded-xl shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden border ${isOutOfStock ? 'border-brand-secondary opacity-75' : 'border-brand-secondary'} flex min-h-[4rem] sm:min-h-[5rem]`}
        >
            {/* Image Hidden - Text Only Mode */}

            <div className="p-4 flex flex-row flex-1 min-w-0 items-center justify-between gap-4">
                <div className="min-w-0">
                    <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-sm sm:text-base text-gray-900 line-clamp-2 leading-tight">
                            {name}
                        </h3>
                        {isOutOfStock && (
                            <span className="bg-red-500 text-white px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-bold shrink-0">
                                Tükendi
                            </span>
                        )}
                    </div>
                    <div 
                        className="text-[10px] sm:text-xs text-gray-500 line-clamp-1 mt-0.5"
                        dangerouslySetInnerHTML={{ __html: description || '' }}
                    />
                </div>

                <div className="flex flex-col items-end shrink-0">
                    {originalPrice && originalPrice > price ? (
                        <>
                            <span className="font-bold text-brand-primary text-base sm:text-lg leading-tight">
                                ₺{price.toFixed(0)}
                            </span>
                            <span className="text-xs sm:text-sm text-gray-400 line-through leading-tight">
                                ₺{originalPrice.toFixed(0)}
                            </span>
                        </>
                    ) : (
                        <span className="font-bold text-brand-primary text-base sm:text-lg">
                            ₺{price.toFixed(0)}
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
}
