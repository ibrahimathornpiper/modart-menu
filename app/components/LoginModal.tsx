
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { HiXMark } from "react-icons/hi2";
import { FcGoogle } from "react-icons/fc";
import { FaFacebook, FaInstagram } from "react-icons/fa";

interface LoginModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

export function LoginModal({ isOpen, onClose, onSuccess }: LoginModalProps) {
    const { login, register } = useAuth();
    const [mode, setMode] = useState<'login' | 'register'>('login');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    if (!isOpen) return null;

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            const success = await login(email, password);
            if (success) {
                onSuccess();
            } else {
                setError('Giriş başarısız. Lütfen bilgilerinizi kontrol edin.');
            }
        } catch (err) {
            setError('Bir hata oluştu.');
        } finally {
            setLoading(false);
        }
    };

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            const success = await register(email, password, name, phone);
            if (success) {
                onSuccess();
            } else {
                setError('Kayıt başarısız. Lütfen bilgilerinizi kontrol edin.');
            }
        } catch (err) {
            setError('Bir hata oluştu.', err);
            console.log(err)
        } finally {
            setLoading(false);
        }
    };

    const handleSocialLogin = (provider: string) => {
        window.location.href = `/api/auth/${provider.toLowerCase()}`;
    };

    const switchMode = (newMode: 'login' | 'register') => {
        setMode(newMode);
        setError(null);
        setEmail('');
        setPassword('');
        setName('');
        setPhone('');
    };

    return (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
            <div
                className="absolute inset-0 bg-brand-primary/20 backdrop-blur-sm transition-opacity"
                onClick={onClose}
            ></div>

            <div className="relative bg-white rounded-3xl overflow-hidden max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-200 border border-brand-secondary p-8">
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-600 rounded-full transition-colors"
                >
                    <HiXMark className="w-6 h-6" />
                </button>

                <div className="text-center space-y-2 mb-6">
                    <img
                        src="/modart-black.png"
                        alt="Modart"
                        className="h-14 w-auto mx-auto mb-3 mix-blend-multiply"
                    />
                    <h2 className="text-2xl font-bold text-gray-900">
                        {mode === 'login' ? 'Rezervasyon için Giriş Yapın' : 'Yeni Hesap Oluşturun'}
                    </h2>
                    <p className="text-gray-500">
                        {mode === 'login'
                            ? 'Atölye kaydınızı oluşturmak için lütfen devam edin.'
                            : 'Atölye rezervasyonu için hemen üye olun.'}
                    </p>
                </div>

                {/* Tab Switcher */}
                <div className="flex gap-2 mb-6 p-1 bg-brand-secondary/30 rounded-xl">
                    <button
                        type="button"
                        onClick={() => switchMode('login')}
                        className={`flex-1 py-2.5 px-4 rounded-lg font-medium transition-all ${mode === 'login'
                            ? 'bg-white text-brand-primary shadow-sm'
                            : 'text-gray-600 hover:text-gray-900'
                            }`}
                    >
                        Giriş Yap
                    </button>
                    <button
                        type="button"
                        onClick={() => switchMode('register')}
                        className={`flex-1 py-2.5 px-4 rounded-lg font-medium transition-all ${mode === 'register'
                            ? 'bg-white text-brand-primary shadow-sm'
                            : 'text-gray-600 hover:text-gray-900'
                            }`}
                    >
                        Kayıt Ol
                    </button>
                </div>

                {error && (
                    <div className="p-3 text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl mb-4">
                        {error}
                    </div>
                )}

                {mode === 'login' ? (
                    <form className="space-y-4" onSubmit={handleLogin}>
                        <div className="space-y-3">
                            <input
                                type="text"
                                placeholder="Kullanıcı Adı veya E-posta"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full px-4 py-3 rounded-xl border border-brand-secondary focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary outline-none"
                                required
                            />
                            <input
                                type="password"
                                placeholder="Şifre"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full px-4 py-3 rounded-xl border border-brand-secondary focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary outline-none"
                                required
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-brand-primary text-white font-semibold py-3.5 px-4 rounded-xl hover:bg-brand-primary/90 shadow-lg shadow-brand-primary/25 disabled:opacity-70 disabled:cursor-not-allowed transition-all"
                        >
                            {loading ? 'Giriş Yapılıyor...' : 'Giriş Yap ve Devam Et'}
                        </button>

                        {/* Social Login Icons */}
                        <div className="relative my-6">
                            <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-brand-secondary"></div>
                            </div>
                            <div className="relative flex justify-center text-xs uppercase">
                                <span className="bg-white px-3 text-gray-500">veya</span>
                            </div>
                        </div>

                        <div className="flex items-center justify-center gap-4">
                            <button
                                type="button"
                                onClick={() => handleSocialLogin('Facebook')}
                                className="p-3 rounded-full bg-[#1877F2] hover:bg-[#1877F2]/90 transition-all shadow-md hover:scale-110 duration-200"
                                title="Facebook ile Devam Et"
                            >
                                <FaFacebook className="w-6 h-6 text-white" />
                            </button>

                            <button
                                type="button"
                                onClick={() => handleSocialLogin('Instagram')}
                                className="p-3 rounded-full bg-gradient-to-r from-[#833AB4] via-[#FD1D1D] to-[#FCAF45] hover:opacity-90 transition-all shadow-md hover:scale-110 duration-200"
                                title="Instagram ile Devam Et"
                            >
                                <FaInstagram className="w-6 h-6 text-white" />
                            </button>

                            <button
                                type="button"
                                onClick={() => handleSocialLogin('Google')}
                                className="p-3 rounded-full bg-white border-2 border-brand-secondary hover:bg-brand-secondary/30 transition-all shadow-md hover:scale-110 duration-200"
                                title="Google ile Devam Et"
                            >
                                <FcGoogle className="w-6 h-6" />
                            </button>
                        </div>
                    </form>
                ) : (
                    <form className="space-y-4" onSubmit={handleRegister}>
                        <div className="space-y-3">
                            <input
                                type="text"
                                placeholder="Ad Soyad"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="w-full px-4 py-3 rounded-xl border border-brand-secondary focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary outline-none"
                                required
                            />
                            <input
                                type="email"
                                placeholder="E-posta"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full px-4 py-3 rounded-xl border border-brand-secondary focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary outline-none"
                                required
                            />
                            <input
                                type="tel"
                                placeholder="Telefon (opsiyonel)"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                className="w-full px-4 py-3 rounded-xl border border-brand-secondary focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary outline-none"
                            />
                            <input
                                type="password"
                                placeholder="Şifre"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full px-4 py-3 rounded-xl border border-brand-secondary focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary outline-none"
                                required
                                minLength={6}
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-brand-primary text-white font-semibold py-3.5 px-4 rounded-xl hover:bg-brand-primary/90 shadow-lg shadow-brand-primary/25 disabled:opacity-70 disabled:cursor-not-allowed transition-all"
                        >
                            {loading ? 'Kayıt Yapılıyor...' : 'Kayıt Ol ve Devam Et'}
                        </button>

                        {/* Social Login Icons */}
                        <div className="relative my-6">
                            <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-brand-secondary"></div>
                            </div>
                            <div className="relative flex justify-center text-xs uppercase">
                                <span className="bg-white px-3 text-gray-500">veya</span>
                            </div>
                        </div>

                        <div className="flex items-center justify-center gap-4">
                            <button
                                type="button"
                                onClick={() => handleSocialLogin('Facebook')}
                                className="p-3 rounded-full bg-[#1877F2] hover:bg-[#1877F2]/90 transition-all shadow-md hover:scale-110 duration-200"
                                title="Facebook ile Devam Et"
                            >
                                <FaFacebook className="w-6 h-6 text-white" />
                            </button>

                            <button
                                type="button"
                                onClick={() => handleSocialLogin('Instagram')}
                                className="p-3 rounded-full bg-gradient-to-r from-[#833AB4] via-[#FD1D1D] to-[#FCAF45] hover:opacity-90 transition-all shadow-md hover:scale-110 duration-200"
                                title="Instagram ile Devam Et"
                            >
                                <FaInstagram className="w-6 h-6 text-white" />
                            </button>

                            <button
                                type="button"
                                onClick={() => handleSocialLogin('Google')}
                                className="p-3 rounded-full bg-white border-2 border-brand-secondary hover:bg-brand-secondary/30 transition-all shadow-md hover:scale-110 duration-200"
                                title="Google ile Devam Et"
                            >
                                <FcGoogle className="w-6 h-6" />
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}
