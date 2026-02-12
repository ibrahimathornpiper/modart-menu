
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { authAPI, customersAPI } from '../services/api';

export default function Register() {
    const navigate = useNavigate();
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        phone: ''
    });
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setIsSubmitting(true);

        try {
            // Register the user (Back-end creates customer automatically)
            // Use email as username for login, and pass actual name for display
            await authAPI.register(formData.email, formData.password, formData.email, formData.name);


            // Redirect to login
            navigate('/login', {
                state: { message: 'Hesabınız oluşturuldu! Şimdi giriş yapabilirsiniz.' }
            });
        } catch (err) {
            setError((err as Error).message || 'Kayıt başarısız oldu');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-brand-cream p-4">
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
                        <h1 className="text-2xl font-bold text-gray-900">Hesap Oluştur</h1>
                        <p className="text-gray-500">Modart topluluğuna katılın</p>
                    </div>

                    {error && (
                        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
                            {error}
                        </div>
                    )}

                    <form className="space-y-5" onSubmit={handleSubmit}>
                        <div className="space-y-4">
                            <div className="space-y-1">
                                <label className="text-sm font-medium text-gray-700">Ad Soyad</label>
                                <input
                                    type="text"
                                    required
                                    className="w-full px-4 py-3 rounded-xl border border-brand-secondary bg-white text-gray-900 focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary outline-none transition-colors placeholder:text-gray-400"
                                    placeholder="Ali Yılmaz"
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-sm font-medium text-gray-700">E-posta adresi</label>
                                <input
                                    type="email"
                                    required
                                    className="w-full px-4 py-3 rounded-xl border border-brand-secondary bg-white text-gray-900 focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary outline-none transition-colors placeholder:text-gray-400"
                                    placeholder="ad@ornek.com"
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-sm font-medium text-gray-700">Telefon (Opsiyonel)</label>
                                <input
                                    type="tel"
                                    className="w-full px-4 py-3 rounded-xl border border-brand-secondary bg-white text-gray-900 focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary outline-none transition-colors placeholder:text-gray-400"
                                    placeholder="0555 123 45 67"
                                    value={formData.phone}
                                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-sm font-medium text-gray-700">Şifre</label>
                                <input
                                    type="password"
                                    required
                                    minLength={6}
                                    className="w-full px-4 py-3 rounded-xl border border-brand-secondary bg-white text-gray-900 focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary outline-none transition-colors placeholder:text-gray-400"
                                    placeholder="En az 6 karakter"
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="w-full bg-brand-primary text-white font-semibold py-3.5 px-4 rounded-xl hover:bg-brand-primary/90 shadow-lg shadow-brand-primary/25 hover:shadow-brand-primary/40 active:scale-[0.98] transition-all disabled:opacity-50"
                        >
                            {isSubmitting ? 'Kaydediliyor...' : 'Kayıt Ol'}
                        </button>
                    </form>

                    <p className="text-center text-sm text-gray-600">
                        Zaten hesabınız var mı?{' '}
                        <Link to="/login" className="font-semibold text-brand-primary hover:text-brand-primary/80">
                            Giriş Yap
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
}
