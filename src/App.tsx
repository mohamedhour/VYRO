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
import { readTrackedOrders, TrackedOrder, writeTrackedOrder } from './lib/orderTracking';
import { CustomerSession, logoutCustomer, readCustomerSession, refreshCustomerSession, saveCustomerSession } from './lib/customerAuth';

const ProductDetailModal = lazy(() => import('./components/ProductDetailModal').then((module) => ({ default: module.ProductDetailModal })));
const VyroFitFlow = lazy(() => import('./components/VyroFitFlow'));
const CartDrawer = lazy(() => import('./components/CartDrawer').then((module) => ({ default: module.CartDrawer })));
const StylistChat = lazy(() => import('./components/StylistChat'));
const OrderTrackingModal = lazy(() => import('./components/OrderTrackingModal').then((module) => ({ default: module.OrderTrackingModal })));
const AccountModal = lazy(() => import('./components/AccountModal').then((module) => ({ default: module.AccountModal })));
const AdminDashboard = lazy(() => import('./components/AdminDashboard').then((module) => ({ default: module.AdminDashboard })));

export function App() {
  return (
    <BrowserRouter>
      <LocaleProvider>
        <AppRoute />
      </LocaleProvider>
    </BrowserRouter>
  );
}

function AppRoute() {
  const location = useLocation();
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
  const [isFitStudioOpen, setIsFitStudioOpen] = useState(false);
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
    fetch(`${API_BASE}/api/products/list.php`, {
      headers: { Accept: 'application/json' },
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
          setApiNotice('Database products are unavailable right now. Showing the sample catalog until the server is reachable.');
        }
      });

    return () => {
      cancelled = true;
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

  const handleAddLookToCart = (
    lookItems: { product: Product; size: KidSize }[]
  ) => {
    lookItems.forEach(({ product, size }) => {
      const resolvedSize = product.sizes.includes(size) ? size : product.sizes[0];
      handleAddToCart(product, resolvedSize, product.colors[0]?.name);
    });
    setIsFitStudioOpen(false);
    openCart();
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
        onOpenFitStudio={() => setIsFitStudioOpen(true)}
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
              onOpenFitStudio={() => setIsFitStudioOpen(true)}
            />
            <HomeProductTicker
              products={products}
              onSelectProduct={(product) => setSelectedProduct(product)}
              onViewShop={handleShopCollection}
            />
            <BrandStorySection onOpenFitStudio={() => setIsFitStudioOpen(true)} />
          </>
        )}
      </main>

      <Footer
        onSelectCategory={(category) => {
          setSelectedCategory(category);
          navigate('/shop');
        }}
        onOpenFitStudio={() => setIsFitStudioOpen(true)}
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

      {/* Interactive VYRO Fit Studio Modal */}
      {isFitStudioOpen && (
        <Suspense fallback={<div role="status" className="fixed inset-0 z-[90] grid place-items-center bg-black/80 text-sm text-white/70">Loading VYRO FIT…</div>}>
        <VyroFitFlow
          products={products}
          onClose={() => setIsFitStudioOpen(false)}
          onAddLookToCart={handleAddLookToCart}
        />
        </Suspense>
      )}

      {!staticDemo && !isFitStudioOpen && !isCartOpen && !selectedProduct && <Suspense fallback={null}><StylistChat /></Suspense>}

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
