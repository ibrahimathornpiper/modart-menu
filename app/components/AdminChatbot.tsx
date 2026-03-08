import React, { useState, useRef, useEffect } from 'react';
import { HiOutlineChatBubbleLeftRight, HiOutlineXMark, HiOutlinePaperAirplane } from 'react-icons/hi2';

export default function AdminChatbot() {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<{ id: string; text: string; sender: 'user' | 'bot' }[]>([
        { id: '1', text: 'Merhaba! Ben Modart Asistan. Veritabanınız hakkında (Örn: Kimler X atölyesine gelmedi?) bana sorular sorabilirsiniz.', sender: 'bot' }
    ]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const handleSend = async () => {
        if (!input.trim()) return;

        const userMsg = input.trim();
        setInput('');
        setMessages(prev => [...prev, { id: Date.now().toString(), text: userMsg, sender: 'user' }]);
        setIsLoading(true);

        try {
            const res = await fetch('/api/admin-chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: userMsg })
            });

            const data = await res.json();

            setMessages(prev => [...prev, {
                id: (Date.now() + 1).toString(),
                text: data.reply || 'Bir hata oluştu.',
                sender: 'bot'
            }]);
        } catch (error) {
            console.error('Chat error:', error);
            setMessages(prev => [...prev, {
                id: (Date.now() + 1).toString(),
                text: 'Sunucuya bağlanılamadı.',
                sender: 'bot'
            }]);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed bottom-6 right-6 z-50">
            {/* Chat Button */}
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`w-14 h-14 rounded-full flex items-center justify-center text-white shadow-xl transition-transform hover:scale-105 ${isOpen ? 'bg-gray-800' : 'bg-brand-primary'}`}
            >
                {isOpen ? <HiOutlineXMark className="w-7 h-7" /> : <HiOutlineChatBubbleLeftRight className="w-7 h-7" />}
            </button>

            {/* Chat Window */}
            {isOpen && (
                <div className="absolute bottom-16 right-0 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-gray-100 flex flex-col h-[500px] max-h-[80vh] overflow-hidden animate-in slide-in-from-bottom-5 duration-300">
                    <div className="bg-brand-primary p-4 text-white flex justify-between items-center">
                        <div>
                            <h3 className="font-bold">Modart Asistan 🤖</h3>
                            <p className="text-xs text-white/80">Veritabanı Analizcisi</p>
                        </div>
                        <button onClick={() => setIsOpen(false)} className="text-white/80 hover:text-white">
                            <HiOutlineXMark className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-gray-50 flex flex-col">
                        {messages.map(m => (
                            <div key={m.id} className={`max-w-[85%] p-3 rounded-2xl text-sm ${m.sender === 'user' ? 'bg-brand-primary text-white self-end rounded-br-none' : 'bg-white border border-gray-200 text-gray-800 self-start rounded-bl-none shadow-sm'}`}>
                                {m.text.split('\n').map((line, i) => (
                                    <React.Fragment key={i}>
                                        {line}
                                        {i !== m.text.split('\n').length - 1 && <br />}
                                    </React.Fragment>
                                ))}
                            </div>
                        ))}
                        {isLoading && (
                            <div className="bg-white border border-gray-200 text-gray-500 self-start p-3 rounded-2xl rounded-bl-none shadow-sm text-sm flex gap-1 items-center">
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></span>
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></span>
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    <div className="p-3 border-t border-gray-100 bg-white">
                        <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="flex gap-2">
                            <input
                                type="text"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder="Bir şeyler sorun..."
                                className="flex-1 bg-gray-100 rounded-full px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                                disabled={isLoading}
                            />
                            <button
                                type="submit"
                                disabled={isLoading || !input.trim()}
                                className="w-10 h-10 flex-shrink-0 bg-brand-primary text-white rounded-full flex items-center justify-center disabled:opacity-50 hover:bg-brand-primary/90 transition-colors"
                            >
                                <HiOutlinePaperAirplane className="w-5 h-5 -mr-1" />
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
