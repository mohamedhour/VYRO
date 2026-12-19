/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { BrowserRouter, useLocation, useNavigate } from 'react-router-dom';
import {
  KidSize,
  PRODUCTS,
  Product,
  ProductCategory,
} from './data/catalog';
import { productFromApi } from './lib/dbProducts';
import { API_BASE } from './lib/apiBase';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { CatalogSection } from './components/CatalogSection';
import { BrandStorySection } from './components/BrandStorySection';
import { HomeProductTicker } from './components/HomeProductTicker';
import { Footer } from './components/Footer';
import type { CartItem } from './components/CartDrawer';
import { LocaleProvider } from './context/LocaleContext';
import { useLocale } from './context/locale';
import { StoreContactProvider } from './context/StoreContactContext';
import { readTrackedOrders, TrackedOrder, writeTrackedOrder } from './lib/orderTracking';
import { CustomerSession, logoutCustomer, readCustomerSession, refreshCustomerSession, saveCustomerSession } from './lib/customerAuth';

const ProductDetailModal = lazy(() => import('./components/ProductDetailModal').then((module) => ({ default: module.ProductDetailModal })));
const CartDrawer = lazy(() => import('./components/CartDrawer').then((module) => ({ default: module.CartDrawer })));
const StylistChat = lazy(() => import('./components/StylistChat'));
const OrderTrackingModal = lazy(() => import('./components/OrderTrackingModal').then((module) => ({ default: module.OrderTrackingModal })));
const AccountModal = lazy(() => import('./components/AccountModal').then((module) => ({ default: module.AccountModal })));
const AdminDashboard = lazy(() => import('./components/AdminDashboard').then((module) => ({ default: module.AdminDashboard })));

export function App() {
  return (
    <BrowserRouter>
      <LocaleProvider>
        <StoreContactProvider><AppRoute /></StoreContactProvider>
      </LocaleProvider>
    </BrowserRouter>
  );
}

function AppRoute() {
  const location = useLocation();
  const { locale } = useLocale();
  useEffect(() => {
    const isAdmin = location.pathname === '/admin' || location.pathname.startsWith('/admin/');
    const isShop = location.pathname === '/shop';
    const titles = {
      en: isAdmin ? 'Admin Dashboard | VYRO Fashion' : isShop ? 'Shop VYRO Fashion | Kids Streetwear' : 'VYRO Fashion | Premium Kids Streetwear',
      fr: isAdmin ? 'Administration | VYRO Fashion' : isShop ? 'Boutique VYRO Fashion | Streetwear enfant' : 'VYRO Fashion | Streetwear premium pour enfants',
      ar: isAdmin ? 'لوحة الإدارة | VYRO Fashion' : isShop ? 'تسوق VYRO Fashion | ملابس أطفال' : 'VYRO Fashion | أزياء أطفال عصرية',
    };
    const descriptions = {
      en: 'Discover VYRO Fashion: premium kids streetwear, selected pieces, and delivery across Morocco.',
      fr: 'Découvrez VYRO Fashion : streetwear premium pour enfants, pièces sélectionnées et livraison au Maroc.',
      ar: 'اكتشف VYRO Fashion: أزياء أطفال عصرية وقطع مختارة مع التوصيل في المغرب.',
    };
    document.title = titles[locale === 'fr' ? 'fr' : locale === 'ar' || locale === 'ary' ? 'ar' : 'en'];
    const activeLanguage = locale === 'fr' ? 'fr' : locale === 'ar' || locale === 'ary' ? 'ar' : 'en';
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const pageDescription = isAdmin ? 'Private VYRO store administration.' : descriptions[activeLanguage];
    description?.setAttribute('content', pageDescription);
    document.querySelector<HTMLMetaElement>('meta[property="og:title"]')?.setAttribute('content', document.title);
    document.querySelector<HTMLMetaElement>('meta[property="og:description"]')?.setAttribute('content', pageDescription);
    const robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    robots?.setAttribute('content', isAdmin ? 'noindex,nofollow' : 'index,follow');
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    const canonicalUrl = `https://vyro-fashion.hoursimo69.workers.dev${isShop ? '/shop' : '/'}`;
    canonical?.setAttribute('href', canonicalUrl);
    document.querySelector<HTMLMetaElement>('meta[property="og:url"]')?.setAttribute('content', canonicalUrl);
  }, [location.pathname, locale]);
  if (location.pathname === '/admin' || location.pathname.startsWith('/admin/')) {
    return <Suspense fallback={<div className="min-h-screen bg-[#08090c]" aria-label="Loading admin dashboard" />}><AdminDashboard /></Suspense>;
  }
  return <StorefrontApp />;
}

function StorefrontApp() {
  const navigate = useNavigate();
  const location = useLocation();
  const isShopPage = location.pathname === '/shop';
  const staticDemo = import.meta.env.VITE_STATIC_DEMO === 'true';
  const [products, setProducts] = useState<Product[]>(PRODUCTS);
  const [apiNotice, setApiNotice] = useState(
    staticDemo ? 'Public preview mode: products are sample data; accounts, checkout, orders, AI stylist, and the Node API are not connected.' : ''
  );
  const [selectedCategory, setSelectedCategory] =
    useState<ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [showWishlistOnly, setShowWishlistOnly] = useState(false);

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartHasOpened, setCartHasOpened] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isOrderTrackingOpen, setIsOrderTrackingOpen] = useState(false);
  const [trackedOrders, setTrackedOrders] = useState<TrackedOrder[]>(() => readTrackedOrders());
  const [customerSession, setCustomerSession] = useState<CustomerSession | null>(() => readCustomerSession());
  const refreshedSessionToken = useRef<string | null>(null);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const openCart = () => { setCartHasOpened(true); setIsCartOpen(true); };

  useEffect(() => {
    if (!customerSession) return;
    if (refreshedSessionToken.current === customerSession.token) return;
    refreshedSessionToken.current = customerSession.token;
    let cancelled = false;
    refreshCustomerSession(customerSession)
      .then((nextSession) => {
        if (cancelled) return;
        setCustomerSession(nextSession);
        saveCustomerSession(nextSession);
      })
      .catch(() => {
        if (cancelled) return;
        setCustomerSession(null);
        saveCustomerSession(null);
      });
    return () => { cancelled = true; };
  }, [customerSession]);

  useEffect(() => {
    if (location.hash) {
      const targetId = decodeURIComponent(location.hash.slice(1));
      requestAnimationFrame(() => document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' }));
      return;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname, location.hash]);

  const handleOrderCreated = (order: TrackedOrder) => {
    setTrackedOrders(writeTrackedOrder(order));
  };

  useEffect(() => {
    if (staticDemo) return;
    let cancelled = false;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 12000);
    fetch(`${API_BASE}/api/products/list.php`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error('Could not load products from the server.');
        return response.json();
      })
      .then((body) => {
        const rows = Array.isArray(body.products) ? body.products : body.data?.products;
        if (!Array.isArray(rows)) throw new Error('The products response is not valid.');
        if (!cancelled) {
          setProducts(rows.map(productFromApi));
          setApiNotice('');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setApiNotice(controller.signal.aborted
            ? 'The store is taking longer than usual to respond. Please refresh to try again.'
            : 'Database products are unavailable right now. Showing the sample catalog until the server is reachable.');
        }
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
      });

    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timeoutId);
    };
  }, [staticDemo]);

  const categoryOptions = useMemo(
    () => ['All', ...new Set(products.map((product) => product.category).filter(Boolean))],
    [products]
  );

  const filteredProducts = useMemo(() => {
    let list = [...products];

    if (selectedCategory !== 'All') {
      list = list.filter((p) => p.category === selectedCategory);
    }

    if (showWishlistOnly) {
      list = list.filter((p) => wishlistIds.includes(p.id));
    }

    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      );
    }

    return list;
  }, [
    products,
    selectedCategory,
    showWishlistOnly,
    wishlistIds,
    searchQuery,
  ]);

  const handleToggleWishlist = (productId: string) => {
    setWishlistIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  };

  const handleAddToCart = (
    product: Product,
    size: KidSize,
    colorName?: string
  ) => {
    const resolvedColor = colorName ?? product.colors[0]?.name ?? 'Default';
    const itemId = `${product.id}-${size}-${resolvedColor}`;

    setCartItems((prev) => {
      const existing = prev.find((item) => item.id === itemId);
      if (existing) {
        return prev.map((item) =>
          item.id === itemId
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [
        ...prev,
        {
          id: itemId,
          product,
          size,
          colorName: resolvedColor,
          quantity: 1,
        },
      ];
    });
  };

  const handleUpdateQuantity = (itemId: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.id === itemId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (itemId: string) => {
    setCartItems((prev) => prev.filter((item) => item.id !== itemId));
  };

  const handleClearCart = () => {
    setCartItems([]);
  };

  const handleShopCollection = () => {
    navigate('/shop');
  };

  const totalCartCount = cartItems.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#06070B] text-zinc-100">
      <Navbar
        activeSection={isShopPage ? 'shop' : location.hash === '#about' ? 'about' : 'home'}
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSearchQuery(q);
          if (q.trim() !== '') navigate('/shop');
        }}
        wishlistCount={wishlistIds.length}
        cartCount={totalCartCount}
        showWishlistOnly={showWishlistOnly}
        onToggleWishlistFilter={() => {
          setShowWishlistOnly((prev) => !prev);
          navigate('/shop');
        }}
        onOpenCart={openCart}
        onTrackOrder={() => setIsOrderTrackingOpen(true)}
        onOpenAccount={() => setIsAccountOpen(true)}
        accountName={customerSession?.profile.fullName.split(' ')[0]}
      />

      <main className="flex-1">
        {isShopPage ? (
          <CatalogSection
            products={filteredProducts}
            categoryOptions={categoryOptions}
            apiNotice={apiNotice}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            searchQuery={searchQuery}
            onClearSearch={() => setSearchQuery('')}
            showWishlistOnly={showWishlistOnly}
            onClearWishlistFilter={() => setShowWishlistOnly(false)}
            wishlistIds={wishlistIds}
            onToggleWishlist={handleToggleWishlist}
            onSelectProduct={(product) => setSelectedProduct(product)}
            onQuickAdd={(product, size, colorName) => {
              handleAddToCart(product, size, colorName);
              openCart();
            }}
          />
        ) : (
          <>
            <HeroSection
              onShopCollection={handleShopCollection}
            />
            <HomeProductTicker
              products={products}
              onSelectProduct={(product) => setSelectedProduct(product)}
              onViewShop={handleShopCollection}
            />
            <BrandStorySection />
          </>
        )}
      </main>

      <Footer
        onSelectCategory={(category) => {
          setSelectedCategory(category);
          navigate('/shop');
        }}
        categories={categoryOptions}
      />

      {/* Product Detail Modal */}
      {selectedProduct && <Suspense fallback={null}><ProductDetailModal
        product={selectedProduct}
        isCartOpen={isCartOpen}
        isSaved={
          selectedProduct ? wishlistIds.includes(selectedProduct.id) : false
        }
        onClose={() => setSelectedProduct(null)}
        onToggleWishlist={handleToggleWishlist}
        onAddToCart={handleAddToCart}
      /></Suspense>}

      {!staticDemo && !isCartOpen && !selectedProduct && <Suspense fallback={null}><StylistChat /></Suspense>}

      {/* Slide-Over Cart & Morocco Checkout Drawer */}
      {cartHasOpened && <Suspense fallback={null}><CartDrawer
        isOpen={isCartOpen}
        items={cartItems}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
        onOrderCreated={handleOrderCreated}
        onOpenAccount={() => setIsAccountOpen(true)}
        customerSession={customerSession}
        onCustomerSessionChange={(nextSession) => {
          setCustomerSession(nextSession);
          saveCustomerSession(nextSession);
        }}
      /></Suspense>}
      {isAccountOpen && (
        <Suspense fallback={null}><AccountModal
          session={customerSession}
          onClose={() => setIsAccountOpen(false)}
          onAuthenticated={(nextSession) => {
            setCustomerSession(nextSession);
            saveCustomerSession(nextSession);
            setIsAccountOpen(false);
          }}
          onLogout={() => {
            if (customerSession) void logoutCustomer(customerSession).catch(() => undefined);
            setCustomerSession(null);
            saveCustomerSession(null);
          }}
        /></Suspense>
      )}
      {isOrderTrackingOpen && (
        <Suspense fallback={null}><OrderTrackingModal orders={trackedOrders} onClose={() => setIsOrderTrackingOpen(false)} /></Suspense>
      )}
    </div>
  );
}

export default App;
