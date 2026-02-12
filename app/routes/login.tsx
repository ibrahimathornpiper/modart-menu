
import React, { useState } from 'react';
import { FcGoogle } from "react-icons/fc";
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';

export default function Login() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setIsLoading(true);

        try {
            const success = await login(username, password);
            if (success) {
                navigate('/');
            } else {
                setError('Giriş başarısız. Bilgilerinizi kontrol edin (Admin girişi buradan yapılamaz).');
            }
        } catch (err) {
            setError('Bir hata oluştu. Lütfen tekrar deneyin.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-start md:items-center justify-center bg-brand-cream p-4 pt-20 md:pt-4">
            <div className="w-full max-w-md bg-white rounded-3xl shadow-xl shadow-brand-primary/5 overflow-hidden border border-brand-secondary">
                <div className="p-8 space-y-8">
                    <div className="text-center space-y-2">
                        <Link to="/" className="inline-block bg-brand-secondary p-3 rounded-2xl mb-4">
                            <img
                                src="/modart-black.png"
                                alt="Modart Logo"
                                className="h-10 w-auto mix-blend-multiply"
                            />
                        </Link>
                        <h1 className="text-2xl font-bold text-gray-900">Tekrar Hoşgeldiniz</h1>
                        <p className="text-gray-500">Modart'a devam etmek için giriş yapın</p>
                    </div>

                    <form className="space-y-5" onSubmit={handleLogin}>
                        <button
                            type="button"
                            className="w-full flex items-center justify-center gap-3 bg-white border border-brand-secondary text-gray-700 font-medium py-3 px-4 rounded-xl hover:bg-brand-secondary/50 hover:border-brand-primary/30 transition-all group"
                        >
                            <FcGoogle className="w-5 h-5" />
                            <span>Google ile Giriş Yap</span>
                        </button>

                        <div className="relative">
                            <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-brand-secondary"></div>
                            </div>
                            <div className="relative flex justify-center text-sm">
                                <span className="px-2 bg-white text-gray-500">veya e-posta ile</span>
                            </div>
                        </div>

                        {error && (
                            <div className="p-3 text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl">
                                {error}
                            </div>
                        )}

                        <div className="space-y-4">
                            <div className="space-y-1">
                                <label className="text-sm font-medium text-gray-700">Kullanıcı Adı veya E-posta</label>
                                <input
                                    type="text"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl border border-brand-secondary bg-white text-gray-900 focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary outline-none transition-colors placeholder:text-gray-400"
                                    placeholder="kullaniciadi"
                                    required
                                />
                            </div>

                            <div className="space-y-1">
                                <div className="flex items-center justify-between">
                                    <label className="text-sm font-medium text-gray-700">Şifre</label>
                                    <a href="#" className="text-sm font-medium text-brand-primary hover:text-brand-primary/80">Şifremi unuttum?</a>
                                </div>
                                <input
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl border border-brand-secondary bg-white text-gray-900 focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary outline-none transition-colors placeholder:text-gray-400"
                                    placeholder="••••••••"
                                    required
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full bg-brand-primary text-white font-semibold py-3.5 px-4 rounded-xl hover:bg-brand-primary/90 shadow-lg shadow-brand-primary/25 hover:shadow-brand-primary/40 active:scale-[0.98] transition-all disabled:opacity-70 disabled:cursor-not-allowed"
                        >
                            {isLoading ? 'Giriş Yapılıyor...' : 'Giriş Yap'}
                        </button>
                    </form>

                    <p className="text-center text-sm text-gray-600">
                        Hesabınız yok mu?{' '}
                        <Link to="/register" className="font-semibold text-brand-primary hover:text-brand-primary/80">
                            Hesap Oluştur
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
}
