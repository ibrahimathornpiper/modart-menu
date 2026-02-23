return (
    <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
                <h2 className="text-2xl font-bold text-gray-800">İÇERİK YÖNETİCİSİ</h2>
                <p className="text-gray-500 text-sm">Menü ve ürünlerinizi yönetin</p>
            </div>
            {/* Action Buttons */}
            <div className="flex flex-wrap gap-2">
                <button onClick={() => { setNewItem({ name: '', category: availableCategories.length > 0 ? availableCategories[0] : '', price: '', description: '', image: '', stockId: '' }); setIsAddModalOpen(true); }} className="px-4 py-2 bg-brand-primary text-white rounded-lg text-sm font-medium hover:bg-brand-primary/90 flex items-center gap-2">
                    <HiOutlinePlus className="w-4 h-4" /> Öge Ekle
                </button>
                <button onClick={() => setIsAddCategoryModalOpen(true)} className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 flex items-center gap-2">
                    <HiOutlinePlus className="w-4 h-4" /> Kategori Ekle
                </button>
                <button onClick={() => setIsBulkUploadModalOpen(true)} className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 flex items-center gap-2">
                    <HiOutlineArrowUpTray className="w-4 h-4" /> Toplu Yükle
                </button>
            </div>
        </div>

        {/* Anchor Navigation */}
        <div className="sticky top-16 z-20 bg-gray-50/90 backdrop-blur-md pt-2 pb-4 -mx-4 px-4 border-b border-gray-200">
            <div className="flex gap-4 overflow-x-auto no-scrollbar">
                <a href="#sik-kullanilanlar" className="px-4 py-2 rounded-full text-sm font-medium bg-white border border-brand-primary text-brand-primary hover:bg-brand-primary hover:text-white whitespace-nowrap transition-colors">Sık Kullanılanlar</a>
                <a href="#menu-bolumu" className="px-4 py-2 rounded-full text-sm font-medium bg-white border border-gray-200 hover:bg-gray-50 whitespace-nowrap transition-colors">Menü</a>
                <a href="#atolyeler-bolumu" className="px-4 py-2 rounded-full text-sm font-medium bg-white border border-gray-200 hover:bg-gray-50 whitespace-nowrap transition-colors">Atölyeler</a>
                <a href="#urunler-bolumu" className="px-4 py-2 rounded-full text-sm font-medium bg-white border border-gray-200 hover:bg-gray-50 whitespace-nowrap transition-colors">Ürünler</a>
            </div>
        </div>

        {/* Search */}
        <div className="relative max-w-md mb-8">
            <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
                type="text"
                placeholder="İçerik, atölye veya kategori ara..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
            />
        </div>

        <div className="space-y-12 pb-12">

            {/* 1. Sık Kullanılanlar */}
            <section id="sik-kullanilanlar" className="scroll-mt-32">
                <h3 className="text-xl font-bold text-gray-800 mb-4 border-b pb-2 flex items-center gap-2">
                    <span className="text-amber-500 text-2xl">★</span> Sık Kullanılanlar
                </h3>
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                    <table className="w-full text-sm text-left">
                        <thead className="text-xs text-gray-500 uppercase bg-gray-50 border-b border-gray-100">
                            <tr>
                                <th className="px-6 py-4 font-semibold">Görsel & İsim</th>
                                <th className="px-6 py-4 font-semibold">Kategori</th>
                                <th className="px-6 py-4 font-semibold">Fiyat</th>
                                <th className="px-6 py-4 font-semibold text-right">İşlemler</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {prioritizedProducts?.length > 0 ? prioritizedProducts.map(item => (
                                <tr key={item.id} className="hover:bg-gray-50/50 transition-colors">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-4">
                                            <div className="w-12 h-12 rounded-lg bg-gray-100 shrink-0 overflow-hidden border border-gray-200">
                                                <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                                            </div>
                                            <div className="font-semibold text-gray-900">{item.name}</div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4"><span className="px-2.5 py-1 bg-gray-100 rounded-lg text-xs font-medium text-gray-600 border border-gray-200">{item.category}</span></td>
                                    <td className="px-6 py-4 font-semibold text-gray-900">{item.price} TL</td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex items-center justify-end gap-2">
                                            <button onClick={() => handleEditClick(item)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"><HiOutlinePencilSquare className="w-5 h-5" /></button>
                                            <button onClick={() => handleDeleteClick(item)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"><HiOutlineTrash className="w-5 h-5" /></button>
                                        </div>
                                    </td>
                                </tr>
                            )) : (
                                <tr><td colSpan={4} className="px-6 py-8 text-center text-gray-500">Henüz sık kullanılan ürün bulunmuyor.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* 2. Menü */}
            <section id="menu-bolumu" className="scroll-mt-32">
                <h3 className="text-xl font-bold text-gray-800 mb-4 border-b pb-2 flex items-center gap-2">
                    <HiOutlineSquares2X2 className="w-6 h-6 text-brand-primary" /> Menü
                </h3>

                {categories?.filter(c => c.type === 'menu').map(cat => {
                    const items = menuItems?.filter(i => i.category === cat.name && (!searchQuery || i.name.toLowerCase().includes(searchQuery.toLowerCase())));
                    if (!items || items.length === 0) return null;

                    return (
                        <div key={cat.id} className="mb-6">
                            <h4 className="text-lg font-bold text-gray-700 mb-3 ml-2">{cat.name}</h4>
                            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                                <table className="w-full text-sm text-left">
                                    <tbody className="divide-y divide-gray-100">
                                        {items.map(item => (
                                            <tr key={item.id} className="hover:bg-gray-50/50 transition-colors">
                                                <td className="px-6 py-4 w-1/2">
                                                    <div className="flex items-center gap-4">
                                                        <div className="w-12 h-12 rounded-lg bg-gray-100 shrink-0 overflow-hidden border border-gray-200">
                                                            <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                                                        </div>
                                                        <div className="font-semibold text-gray-900">{item.name}</div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 font-semibold text-gray-900 w-1/4">{item.price} TL</td>
                                                <td className="px-6 py-4 text-right w-1/4">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <button onClick={() => handleEditClick(item)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"><HiOutlinePencilSquare className="w-5 h-5" /></button>
                                                        <button onClick={() => handleDeleteClick(item)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"><HiOutlineTrash className="w-5 h-5" /></button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    );
                })}
            </section>

            {/* 3. Atölyeler */}
            <section id="atolyeler-bolumu" className="scroll-mt-32">
                <h3 className="text-xl font-bold text-gray-800 mb-4 border-b pb-2 flex items-center gap-2">
                    <HiOutlineCalendarDays className="w-6 h-6 text-brand-primary" /> Atölyeler
                </h3>
                <p className="text-sm text-gray-500 mb-4 ml-2">Atölye takvimi ve katılımcı yönetimi için lütfen <strong>Atölye Takip Merkezi</strong> sayfasına gidiniz.</p>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {workshopDefinitions?.filter(def => !searchQuery || def.name.toLowerCase().includes(searchQuery.toLowerCase())).map(def => {
                        // Find nearest upcoming schedule
                        const now = new Date();
                        now.setHours(0, 0, 0, 0);
                        const futureSchedules = def.schedules?.filter(s => s.date && new Date(s.date) >= now).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()) || [];
                        const nearest = futureSchedules[0];

                        return (
                            <div key={def.id} className="bg-white border text-left border-gray-200 rounded-xl overflow-hidden shadow-sm flex flex-col p-5 hover:border-brand-primary/50 transition-colors">
                                <div className="flex gap-4 items-start mb-4">
                                    <div className="w-16 h-16 rounded-xl bg-gray-100 overflow-hidden shrink-0 border border-gray-200">
                                        {def.image ? <img src={def.image} alt={def.name} className="w-full h-full object-cover" /> : <HiOutlineCalendarDays className="w-full h-full p-4 text-gray-300" />}
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-gray-900 line-clamp-2">{def.name}</h4>
                                        <span className="inline-block mt-1 px-2.5 py-0.5 bg-blue-50 text-blue-700 text-xs font-bold rounded-lg border border-blue-100">{def.price} TL</span>
                                    </div>
                                </div>
                                {nearest ? (
                                    <div className="mt-auto bg-brand-primary/5 text-brand-primary text-xs p-3 rounded-lg border border-brand-primary/10 flex items-center justify-between">
                                        <span className="font-medium">Sıradaki Atölye:</span>
                                        <span className="font-bold">{new Date(nearest.date).toLocaleDateString('tr-TR')} {nearest.time}</span>
                                    </div>
                                ) : (
                                    <div className="mt-auto bg-gray-50 text-gray-500 text-xs p-3 rounded-lg border border-gray-100 text-center flex items-center justify-center">
                                        Yaklaşan bir atölye tarihi yok
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* 4. Ürünler */}
            <section id="urunler-bolumu" className="scroll-mt-32">
                <h3 className="text-xl font-bold text-gray-800 mb-4 border-b pb-2 flex items-center gap-2">
                    <HiOutlineCube className="w-6 h-6 text-brand-primary" /> Ürünler
                </h3>

                {categories?.filter(c => c.type === 'urunler').map(cat => {
                    const items = menuItems?.filter(i => i.category === cat.name && (!searchQuery || i.name.toLowerCase().includes(searchQuery.toLowerCase())));
                    if (!items || items.length === 0) return null;

                    return (
                        <div key={cat.id} className="mb-6">
                            <h4 className="text-lg font-bold text-gray-700 mb-3 ml-2">{cat.name}</h4>
                            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                                <table className="w-full text-sm text-left">
                                    <tbody className="divide-y divide-gray-100">
                                        {items.map(item => (
                                            <tr key={item.id} className="hover:bg-gray-50/50 transition-colors">
                                                <td className="px-6 py-4 w-1/2">
                                                    <div className="flex items-center gap-4">
                                                        <div className="w-12 h-12 rounded-lg bg-gray-100 shrink-0 overflow-hidden border border-gray-200">
                                                            <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                                                        </div>
                                                        <div className="font-semibold text-gray-900">{item.name}</div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 font-semibold text-gray-900 w-1/4">{item.price} TL</td>
                                                <td className="px-6 py-4 text-right w-1/4">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <button onClick={() => handleEditClick(item)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"><HiOutlinePencilSquare className="w-5 h-5" /></button>
                                                        <button onClick={() => handleDeleteClick(item)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"><HiOutlineTrash className="w-5 h-5" /></button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    );
                })}
            </section>
        </div>
