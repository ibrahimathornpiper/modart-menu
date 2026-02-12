
import React from 'react';
import { NavLink } from 'react-router';

export function MobileNav() {
    return (
        <div className="md:hidden flex gap-4 px-4 mb-6 sticky top-20 z-40 bg-brand-cream/95 backdrop-blur-sm py-2 -mx-4 w-[calc(100%+2rem)] border-b border-brand-primary/10">
            <NavLink
                to="/"
                end
                className={({ isActive }) => `
                flex-1 py-3.5 rounded-2xl font-bold text-center shadow-lg transition-all active:scale-95 border-2 
                ${isActive
                        ? 'bg-brand-primary text-white border-brand-primary shadow-brand-primary/25'
                        : 'bg-white text-gray-600 border-white hover:border-brand-primary/20'
                    }
             `}
            >
                Menü
            </NavLink>

            <NavLink
                to="/workshops"
                className={({ isActive }) => `
                flex-1 relative overflow-hidden py-3.5 rounded-2xl font-bold text-center shadow-lg transition-all active:scale-95 border-2 group
                ${isActive
                        ? 'bg-brand-primary text-white border-brand-primary shadow-brand-primary/25'
                        : 'bg-white text-brand-primary border-brand-primary'
                    }
             `}
            >
                {({ isActive }) => (
                    <>
                        {/* Pulsing background - Only if NOT active to draw attention to click it, OR always? 
                        User said "Atölye butonu tatlı bir şekilde renk değiştirerek yanıp sönsün". 
                        I'll make it pulse when NOT active to draw attention, or maybe always. 
                        Let's try pulsing the whole button as requested "butonun tamamı yanıp sönmeli".
                    */}
                        {!isActive && (
                            <div className="absolute inset-0 bg-brand-primary/10 animate-pulse"></div>
                        )}

                        <span className="relative z-10 flex items-center justify-center gap-2">
                            Atölye
                        </span>
                    </>
                )}
            </NavLink>
        </div>
    );
}
