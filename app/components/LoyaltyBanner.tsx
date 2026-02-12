
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { HiOutlineShoppingBag } from "react-icons/hi2";
import { FiCoffee } from "react-icons/fi";
import { LoginModal } from './LoginModal';

export function LoyaltyBanner() {
    const { isAuthenticated, user } = useAuth();
    const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

    return (
        <>
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-brand-secondary text-center relative overflow-hidden">
                {/* Decorative background element */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-brand-secondary/20 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none"></div>

                {isAuthenticated ? (
                    <div>
                        <div className="flex flex-col items-center justify-center gap-1 mb-4">
                            <span className="text-brand-primary font-medium text-sm">Hoşgeldiniz, {(user?.name || user?.username || '').split('@')[0]}</span>
                            <div className="flex items-center gap-2">
                                <HiOutlineShoppingBag className="w-6 h-6 text-brand-primary" />
                                <h2 className="text-xl font-bold text-gray-900">Mevcut Mody'niz</h2>
                            </div>
                        </div>

                        <div className="flex justify-center gap-2 md:gap-4">
                            {[...Array(7)].map((_, index) => (
                                <div key={index} className="flex flex-col items-center">
                                    <div
                                        className={`w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center transition-all ${index < 4
                                            ? 'bg-brand-primary text-white shadow-lg shadow-brand-primary/20 scale-105'
                                            : 'bg-gray-100 text-gray-300'
                                            }`}
                                    >
                                        <FiCoffee className={index < 4 ? "w-5 h-5" : "w-4.5 h-4.5"} />
                                    </div>
                                </div>
                            ))}
                        </div>
                        <p className="mt-4 text-sm text-gray-500">
                            7 kahve alımında 1 kahve hediye! <span className="text-brand-primary font-semibold">3 kahve kaldı.</span>
                        </p>
                    </div>
                ) : (
                    <div className="py-2">
                        <h2 className="text-xl font-bold text-gray-900 mb-2">Giriş yaparak ücretsiz kahve kazanabilirsiniz!</h2>
                        <p className="text-gray-500 mb-4">Her 7 siparişinizde 1 kahve bizden hediye.</p>
                        <button
                            onClick={() => setIsLoginModalOpen(true)}
                            className="inline-block bg-brand-primary text-white px-6 py-2.5 rounded-xl font-medium shadow-lg shadow-brand-primary/20 hover:bg-brand-primary/90 transition-all"
                        >
                            Giriş Yap
                        </button>
                    </div>
                )}
            </div>

            <LoginModal
                isOpen={isLoginModalOpen}
                onClose={() => setIsLoginModalOpen(false)}
                onSuccess={() => {
                    setIsLoginModalOpen(false);
                    window.location.reload();
                }}
            />
        </>
    );
}
