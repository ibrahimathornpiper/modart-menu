
import React, { useState } from 'react';
import { Link, NavLink } from 'react-router';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { CartDrawer } from './CartDrawer';
import { LoginModal } from './LoginModal';
import { HiOutlineShoppingCart } from "react-icons/hi2";

export function Layout({ children }: { children: React.ReactNode }) {
    const { cartCount, openCart } = useCart();
    const { user, logout } = useAuth();
    const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

    return (
        <div className="min-h-screen flex flex-col bg-brand-cream font-sans text-text-main">
            <header className="fixed top-0 left-0 right-0 z-50 bg-brand-secondary/90 backdrop-blur-md border-b border-brand-primary/10 shadow-sm transition-all duration-300">
                <div className="container mx-auto px-2 md:px-4 h-16 flex items-center justify-between gap-2">
                    {/* Logo */}
                    <Link to="/" className="flex-shrink-0 flex items-center gap-2 group">
                        <img
                            src="/modart-black.png"
                            alt="Modart Logo"
                            className="h-10 md:h-14 w-auto object-contain transition-transform group-hover:scale-105"
                        />
                    </Link>

                    {/* Mobile Navigation (Center) - Visible only on mobile */}
                    <nav className="flex md:hidden items-center gap-2 flex-1 justify-center max-w-[200px]">
                        <NavLink
                            to="/"
                            className={({ isActive }) => `
                                flex-1 px-2 py-1.5 rounded-lg font-bold text-[10px] sm:text-xs text-center shadow-sm transition-all border whitespace-nowrap
                                ${isActive
                                    ? 'bg-brand-primary text-white border-brand-primary'
                                    : 'bg-white/80 text-gray-600 border-white hover:bg-white'
                                }
                            `}
                        >
                            Menü
                        </NavLink>

                        <NavLink
                            to="/workshops"
                            className={({ isActive }) => `
                                flex-1 relative overflow-hidden px-2 py-1.5 rounded-lg font-bold text-[10px] sm:text-xs text-center shadow-sm transition-all border whitespace-nowrap group
                                ${isActive
                                    ? 'bg-brand-primary text-white border-brand-primary'
                                    : 'bg-white/80 text-brand-primary border-brand-primary/30'
                                }
                            `}
                        >
                            {({ isActive }) => (
                                <>
                                    {!isActive && (
                                        <div className="absolute inset-0 bg-brand-primary/10 animate-[pulse_1.5s_ease-in-out_infinite]"></div>
                                    )}
                                    <span className="relative z-10 flex items-center justify-center gap-1.5">
                                        Atölye
                                        {!isActive && (
                                            <span className="relative flex h-1.5 w-1.5">
                                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-primary opacity-75"></span>
                                                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-brand-primary"></span>
                                            </span>
                                        )}
                                    </span>
                                </>
                            )}
                        </NavLink>
                    </nav>

                    {/* Desktop Navigation */}
                    <nav className="hidden md:flex items-center gap-8">
                        <NavLink
                            to="/"
                            className={({ isActive }) =>
                                `text-sm font-medium transition-colors hover:text-brand-primary ${isActive ? 'text-brand-primary' : 'text-gray-600'}`
                            }
                        >
                            Menü
                        </NavLink>
                        <NavLink
                            to="/workshops"
                            className={({ isActive }) =>
                                `text-sm font-medium transition-colors hover:text-brand-primary ${isActive ? 'text-brand-primary' : 'text-gray-600'}`
                            }
                        >
                            Atölye
                        </NavLink>
                        {/* User/Login Section Hidden */}
                        {/* 
                        <div className="h-4 w-px bg-brand-primary/20"></div>
                        {user ? (
                            <div className="flex items-center gap-4">
                                <span className="text-sm font-semibold text-brand-primary">
                                    Hoşgeldiniz {(user.name || user.username).split('@')[0]}
                                </span>
                                <button
                                    onClick={logout}
                                    className="text-sm font-medium text-gray-600 hover:text-brand-primary transition-colors"
                                >
                                    Çıkış Yap
                                </button>
                            </div>
                        ) : (
                            <button
                                onClick={() => setIsLoginModalOpen(true)}
                                className="text-sm font-medium text-gray-600 hover:text-brand-primary transition-colors"
                            >
                                Giriş Yap
                            </button>
                        )}
                        */}
                    </nav>

                    {/* Cart Button Hidden - Catalog Mode */}
                    {/* 
                    <div className="flex-shrink-0 flex items-center gap-4">
                        <button
                            onClick={openCart}
                            className="relative p-2.5 rounded-full bg-orange-100 hover:bg-orange-200 transition-colors group cursor-pointer"
                        >
                            <HiOutlineShoppingCart className="w-7 h-7 text-brand-primary group-hover:text-brand-primary/80 transition-colors" />
                            {cartCount > 0 && (
                                <span className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-[11px] font-bold text-white shadow-md border-2 border-brand-cream animate-in zoom-in duration-200">
                                    {cartCount}
                                </span>
                            )}
                        </button>
                    </div>
                    */}
                </div>
            </header>

            <CartDrawer />
            <LoginModal isOpen={isLoginModalOpen} onClose={() => setIsLoginModalOpen(false)} onSuccess={() => setIsLoginModalOpen(false)} />

            <main className="flex-1 pt-20 px-4 container mx-auto pb-12">
                {children}
            </main>

            <footer className="bg-brand-secondary/30 border-t border-brand-primary/10 py-8">
                <div className="container mx-auto px-4 text-center text-sm text-gray-600">
                    <p>&copy; {new Date().getFullYear()} Modart Cafe. Tüm hakları saklıdır.</p>
                </div>
            </footer>
        </div>
    );
}
