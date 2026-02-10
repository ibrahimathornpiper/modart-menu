
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router';
import { HiXMark } from "react-icons/hi2";
import { FcGoogle } from "react-icons/fc";
import { FaFacebook, FaInstagram } from "react-icons/fa";

interface LoginModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

export function LoginModal({ isOpen, onClose, onSuccess }: LoginModalProps) {
    const { login } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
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

    const handleSocialLogin = (provider: string) => {
        // Redirect to backend OAuth route
        window.location.href = `/api/auth/${provider.toLowerCase()}`;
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
                        className="h-8 w-auto mx-auto mb-2 mix-blend-multiply"
                    />
                    <h2 className="text-2xl font-bold text-gray-900">Rezervasyon için Giriş Yapın</h2>
                    <p className="text-gray-500">Atölye kaydınızı oluşturmak için lütfen devam edin.</p>
                </div>

                <div className="space-y-3 mb-6">
                    <button
                        type="button"
                        onClick={() => handleSocialLogin('Facebook')}
                        className="w-full flex items-center justify-center gap-3 bg-[#1877F2] text-white font-medium py-3 px-4 rounded-xl hover:bg-[#1877F2]/90 transition-all shadow-md"
                    >
                        <FaFacebook className="w-5 h-5" />
                        Facebook ile Devam Et
                    </button>

                    <button
                        type="button"
                        onClick={() => handleSocialLogin('Instagram')}
                        className="w-full flex items-center justify-center gap-3 bg-gradient-to-r from-[#833AB4] via-[#FD1D1D] to-[#FCAF45] text-white font-medium py-3 px-4 rounded-xl hover:opacity-90 transition-all shadow-md"
                    >
                        <FaInstagram className="w-5 h-5" />
                        Instagram ile Devam Et
                    </button>

                    <button
                        type="button"
                        onClick={() => handleSocialLogin('Google')}
                        className="w-full flex items-center justify-center gap-3 bg-white border border-brand-secondary text-gray-700 font-medium py-3 px-4 rounded-xl hover:bg-brand-secondary/50 transition-all"
                    >
                        <FcGoogle className="w-5 h-5" />
                        Google ile Devam Et
                    </button>

                    <div className="relative my-4">
                        <div className="absolute inset-0 flex items-center">
                            <div className="w-full border-t border-brand-secondary"></div>
                        </div>
                        <div className="relative flex justify-center text-xs uppercase">
                            <span className="bg-white px-2 text-gray-500">Normal Giriş</span>
                        </div>
                    </div>
                </div>

                {error && (
                    <div className="p-3 text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl mb-4">
                        {error}
                    </div>
                )}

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
                </form>

                <p className="text-center text-sm text-gray-600 mt-6">
                    Hesabınız yok mu?{' '}
                    <Link to="/register" className="font-semibold text-brand-primary hover:text-brand-primary/80" onClick={onClose}>
                        Kayıt Ol
                    </Link>
                </p>
            </div>
        </div>
    );
}
