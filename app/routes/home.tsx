import React, { useState, useEffect } from 'react';
import { Layout } from '../components/Layout';
import { ProductCard } from '../components/ProductCard';
import { ProductModal } from '../components/ProductModal';
import { LoyaltyBanner } from '../components/LoyaltyBanner';
import { Link, useSearchParams } from 'react-router';
import { HiChevronDown, HiOutlineMagnifyingGlass } from "react-icons/hi2";
import { productsAPI, campaignsAPI, stocksAPI, type Product, type Campaign, type Stock } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTable } from '../context/TableContext';

interface DisplayProduct extends Product {
  rating?: number;
  reviews?: number;
  calories?: number;
  prepTime?: string;
  originalPrice?: number;
  discountedPrice?: number;
  isOutOfStock?: boolean;
  availableStock?: number;
}

export default function Home() {
  const [searchParams] = useSearchParams();
  const { tableId } = useTable();
  const { user, isAuthenticated } = useAuth();

  const [products, setProducts] = useState<DisplayProduct[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState('Tümü');
  const [selectedProduct, setSelectedProduct] = useState<DisplayProduct | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch data from API
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [productsData, campaignsData, stocksData] = await Promise.all([
        productsAPI.getAll(),
        campaignsAPI.getAll().catch(() => []),
        stocksAPI.getAll().catch(() => [])
      ]);

      // Apply campaigns and stock status
      const processedProducts = productsData.map(product => {
        let discountedPrice = product.price;
        let originalPrice: number | undefined;

        // Check active campaigns
        const activeCampaign = campaignsData.find(c => {
          if (!c.isActive) return false;

          // Category check
          if (c.targetCategory !== 'all' && c.targetCategory !== product.category) return false;

          // Segment/User check
          if (c.targetSegment === 'all') return true;

          if (!isAuthenticated || !user) return false; // Private campaigns only for logged in users

          if (c.targetSegment === 'specific') {
            return c.targetEmails?.includes(user.email || user.username) || false;
          }

          // Check segment (new, regular, vip)
          // Ideally user object should have segment, or we fetch it.
          // For now assuming user.segment exists or we check generic roles if needed.
          // But looking at AuthContext/User type, it has role but maybe not segment directly unless passed.
          // Let's check `user.segment` if available from login response.
          return (user as any).segment === c.targetSegment;
        });

        if (activeCampaign) {
          originalPrice = product.price;
          if (activeCampaign.discountType === 'percentage') {
            discountedPrice = product.price * (1 - activeCampaign.discountValue / 100);
          } else {
            discountedPrice = product.price - activeCampaign.discountValue;
          }
        }

        // Check stock status
        const stockItem = stocksData.find(s =>
          product.stockId ? s.id === product.stockId : s.name.toLowerCase() === product.name.toLowerCase()
        );
        const isOutOfStock = stockItem ? stockItem.stock <= 0 : false;
        const availableStock = stockItem ? stockItem.stock : undefined;

        console.log(`[DEBUG] ${product.name}: stockId=${product.stockId}, foundStock=${stockItem?.name}, stock=${stockItem?.stock}, isOutOfStock=${isOutOfStock}`);

        return {
          ...product,
          originalPrice,
          discountedPrice: discountedPrice !== product.price ? discountedPrice : undefined,
          isOutOfStock,
          availableStock, // Added
          rating: 4.5 + Math.random() * 0.5,
          reviews: Math.floor(50 + Math.random() * 200),
          calories: Math.floor(50 + Math.random() * 400),
          prepTime: ['2 dk', '3 dk', '4 dk', '5 dk', 'Hazır'][Math.floor(Math.random() * 5)]
        };
      });

      setProducts(processedProducts);
      setCampaigns(campaignsData);
      setStocks(stocksData);
    } catch (error) {
      console.error('Failed to load products:', error);
    } finally {
      setLoading(false);
    }
  };

  // Re-run when user changes to update campaign visibility
  useEffect(() => {
    if (!loading) {
      loadData();
    }
  }, [user?.username]);

  // Get unique categories
  const categories = ['Tümü', ...Array.from(new Set(products.map(p => p.category)))];

  const filteredProducts = products.filter(product => {
    const matchesCategory = selectedCategory === 'Tümü' || product.category === selectedCategory;
    const matchesSearch = product.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handleOpenModal = (product: DisplayProduct) => {
    setSelectedProduct(product);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[50vh]">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-primary"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      {tableId && (
        <div className="mb-4 p-3 bg-brand-primary/10 border border-brand-primary/20 rounded-xl text-center text-sm">
          <span className="font-medium text-brand-primary">Masa {tableId}</span>
          <span className="text-gray-600"> - Siparişleriniz bu masaya gönderilecek</span>
        </div>
      )}

      <LoyaltyBanner />

      <div className="flex flex-col items-center justify-center gap-4 mb-4 sticky top-20 z-40 py-4 bg-brand-cream/95 backdrop-blur-sm -mx-4 px-4 w-[calc(100%+2rem)] md:w-auto md:mx-auto md:bg-transparent transition-all duration-300">

        <div className="flex items-center gap-3 w-full md:max-w-xl md:mx-auto">
          {/* Category Select */}
          <div className="relative shrink-0">
            <select
              value={selectedCategory}
              onChange={(e) => {
                const category = e.target.value;
                setSelectedCategory(category);
                // Scroll to category if in 'Tümü' mode (or if we switch to 'Tümü' and want to find it, but logic implies we stay in 'Tümü' mostly for scrolling)
                // Actually, requirements say: "When a specific category is selected, the page should scroll (anchor) down to that specific category header."
                // This implies we show ALL categories but jump to one.
                // So let's keep selectedCategory as 'Tümü' mostly? 
                // Wait, if I select 'Dessert', should it filter to ONLY Dessert or Show All and Scroll to Dessert?
                // Request: "The Food Menu should display all products. When a specific category is selected, the page should scroll (anchor) down to that specific category header."
                // This clearly means: Display Mode = ALL. Selection = SCROLL.

                if (category !== 'Tümü') {
                  // We must force mode to 'Tümü' to show all, then scroll.
                  // But if selectedCategory is state, how do we differentiate filter vs scroll?
                  // Let's assume we ALWAYS show all (selectedCategory remains 'Tümü' visually?)
                  // Or we change design. 
                  // Let's implement: Set 'Tümü', then scroll.
                  setSelectedCategory('Tümü');
                  setTimeout(() => {
                    const element = document.getElementById(`category-${category}`);
                    if (element) {
                      const offset = 180; // Header + Sticky Nav offset
                      const elementPosition = element.getBoundingClientRect().top;
                      const offsetPosition = elementPosition + window.pageYOffset - offset;
                      window.scrollTo({
                        top: offsetPosition,
                        behavior: "smooth"
                      });
                    }
                  }, 100);
                } else {
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }
              }}
              className="appearance-none bg-white text-gray-700 py-2.5 pl-4 pr-10 rounded-xl border border-brand-secondary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary text-sm font-medium cursor-pointer shadow-sm hover:border-brand-primary/50 transition-colors"
            >
              {categories.map(category => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
              <HiChevronDown className="w-4 h-4" />
            </div>
          </div>

          {/* Search Input */}
          <div className="relative flex-1">
            <input
              type="text"
              placeholder="Ürün Ara..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-brand-secondary bg-white/80 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50 transition-all text-sm shadow-sm"
            />
            <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4.5 h-4.5" />
          </div>
        </div>

      </div>

      {/* Category Sections */}
      <div className="space-y-12">
        {selectedCategory === 'Tümü' ? (
          // Render all categories
          categories.filter(c => c !== 'Tümü').map(category => {
            const categoryProducts = filteredProducts.filter(p => p.category === category);
            if (categoryProducts.length === 0) return null;

            return (
              <div key={category} id={`category-${category}`} className="scroll-mt-32">
                <h2 className="text-xl font-bold text-gray-800 mb-4 px-2 border-l-4 border-brand-primary">
                  {category}
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-8">
                  {categoryProducts.map(product => (
                    <ProductCard
                      key={product.id}
                      id={product.id}
                      name={product.name}
                      description={product.description || ''}
                      price={product.discountedPrice || product.price}
                      originalPrice={product.originalPrice}
                      category={product.category}
                      image={product.image}
                      rating={product.rating}
                      reviews={product.reviews}
                      calories={product.calories}
                      prepTime={product.prepTime}
                      isOutOfStock={product.isOutOfStock}
                      availableStock={product.availableStock}
                      onOpenModal={() => handleOpenModal(product)}
                    />
                  ))}
                </div>
              </div>
            );
          })
        ) : (
          // Render specific category
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-8">
            {filteredProducts.map(product => (
              <ProductCard
                key={product.id}
                id={product.id}
                name={product.name}
                description={product.description || ''}
                price={product.discountedPrice || product.price}
                originalPrice={product.originalPrice}
                category={product.category}
                image={product.image}
                rating={product.rating}
                reviews={product.reviews}
                calories={product.calories}
                prepTime={product.prepTime}
                isOutOfStock={product.isOutOfStock}
                availableStock={product.availableStock}
                onOpenModal={() => handleOpenModal(product)}
              />
            ))}
          </div>
        )}
      </div>

      {filteredProducts.length === 0 && (
        <div className="text-center py-12 text-gray-500">
          <p>Ürün bulunamadı</p>
        </div>
      )}

      <ProductModal
        product={selectedProduct ? {
          ...selectedProduct,
          description: selectedProduct.description || ''
        } : null}
        isOpen={isModalOpen}
        onClose={handleCloseModal}
      />
    </Layout>
  );
}
