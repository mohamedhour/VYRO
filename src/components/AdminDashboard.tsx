import React, { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, ArrowDownRight, ArrowLeft as ChevronLeftIcon, ArrowRight as ChevronRightIcon, Boxes, Check, ChevronDown, CircleAlert, Clock3, ExternalLink, ImagePlus, LayoutDashboard, LogOut, Maximize2, Package, Plus, RefreshCw, Search, ShieldCheck, ShoppingBag, Sparkles, Users, Wallet, X, TriangleAlert, Trash2, Pencil, Bell, Download, CalendarDays, Eye, FilterX, Palette, Ruler, Tags, Tag, CalendarClock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { adminApi, ApiError } from '../lib/adminApi';
import { downloadCsv, reportFilename, serializeCsvReport } from '../lib/reportCsv';
import InventoryManagement from './InventoryManagement';
import PromoCodesManagement from './PromoCodesManagement';
import CategoriesManagement from './CategoriesManagement';
import AdminLocalized from './AdminLocalized';
import { Locale, useLocale } from '../context/locale';
import './AdminDashboard.css';
type AdminUser = { id: number;
 fullName: string;
 email: string;
 isAdmin: boolean };
type DashboardMetrics = { totalRevenue: number;
 totalOrders: number;
 totalCustomers: number;
 totalProducts: number;
 lowStockCount: number };
type AdminOrder = { id: number;
 orderNumber: string;
 customerName: string;
 customerEmail: string;
 total: number;
 status: string;
 placedAt: string;
 itemCount?: number;
 paymentMethod?: string };
type OrderItem = { productId: string;
 name: string;
 size?: string;
 color?: string;
 quantity: number;
 unitPrice: number;
 lineTotal: number };
type OrderDetail = AdminOrder & { phone: string;
 address: string;
 city: string;
 postalCode: string;
 paymentMethod: string;
 subtotal: number;
 shipping: number;
 promoCode?: string | null;
 discountAmount?: number;
 items: OrderItem[] };
type Product = { id: string | number;
 name: string;
 sku?: string;
 category: string;
 categoryId: number;
 categorySlug?: string;
 stock: number;
 stockBySize?: Record<string, number> | null;
 sizes?: string[];
 colors?: Array<string | { name: string; hex?: string; imageUrl?: string }>;
 priceValue: number;
 description?: string;
 materials?: string;
 image?: string;
 isNew?: boolean;
 createdAt?: string;
 updatedAt?: string };
type Category = { id: number;
 name: string;
 slug: string };
type NewProductForm = { name: string;
 categoryId: string;
 priceValue: string;
 description: string;
 materials: string;
 sizeList: string;
 totalStock: string;
 sizeStocks: Record<string, string>;
 colorList: string;
 isNew: boolean };
type NewProductErrorKey = 'name' | 'categoryId' | 'priceValue' | 'photo' | 'sizeList' | 'stock' | 'categories';
type RevenueDay = { day: string;
 orders: number;
 revenue: number };
type View = 'overview' | 'orders' | 'inventory' | 'stock' | 'promos' | 'categories';
const ADMIN_LABELS = {
  en: { dashboard: 'Dashboard', products: 'Products', orders: 'Orders', inventory: 'Inventory', promos: 'Promo Codes', categories: 'Categories', overview: 'Store overview', administrator: 'Administrator' },
  fr: { dashboard: 'Tableau de bord', products: 'Produits', orders: 'Commandes', inventory: 'Stock', promos: 'Codes promotionnels', categories: 'Catégories', overview: 'Vue d’ensemble', administrator: 'Administrateur' },
  ar: { dashboard: 'لوحة التحكم', products: 'المنتجات', orders: 'الطلبات', inventory: 'المخزون', promos: 'رموز الخصم', categories: 'الفئات', overview: 'نظرة عامة على المتجر', administrator: 'مسؤول' },
} as const;
type AnalyticsData = { summary: { revenue: number;
 orders: number;
 customers:number;
 averageOrderValue: number;
 previousRevenue: number;
 previousOrders:number;
 previousAverageOrderValue:number };
 days: RevenueDay[];
 bestSellers: Array<{id:string;
name:string;
image?:string;
category:string;
price:number;
unitsSold:number;
revenue:number}>;
 activity: Array<{kind:string;
title:string;
detail:string;
happenedAt:string}>;
 alerts: Array<{id:string;
name:string;
stock:number}> };
const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
const nextOrderStatuses = (status:string) => {
  const transitions:Record<string,string[]> = { placed:['pending','confirmed','cancelled'], pending:['confirmed','cancelled'], confirmed:['processing','cancelled'], processing:['shipped','cancelled'], shipped:['delivered'], delivered:[], cancelled:[] };
  return transitions[status] || [];
};
const formatMoney = (value: number, locale: 'fr' | 'en' | 'ar' = 'fr') => new Intl.NumberFormat(locale === 'ar' ? 'ar-MA' : locale === 'en' ? 'en-MA' : 'fr-MA', { maximumFractionDigits: 0, numberingSystem: 'latn' }).format(value || 0);
const AnimatedMetric: React.FC<{ value: number;
 suffix?: string; locale?: 'fr' | 'en' | 'ar' }> = ({ value, suffix = '', locale = 'fr' }) => {  const [displayValue, setDisplayValue] = useState(value);
  useEffect(() => {    const started = performance.now();
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 720;
    let frame = 0;
    const animate = (now: number) => {      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - (1 - progress) ** 3;
      setDisplayValue(Math.round(value * eased));
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{formatMoney(displayValue, locale)}{suffix ? ` ${suffix}` : ''}</>;
};
const formatDate = (value: string, locale: 'fr' | 'en' | 'ar' = 'fr') => { const date = new Date(value);
 return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat(locale === 'ar' ? 'ar-MA' : locale === 'en' ? 'en-MA' : 'fr-MA', { day: '2-digit', month: 'short', year: 'numeric', numberingSystem: 'latn' }).format(date);
 };
const formatWeekday = (value: string, locale: 'fr' | 'en' | 'ar' = 'fr') => { const date = new Date(`${value}T12:00:00`);
 return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat(locale === 'ar' ? 'ar-MA' : locale === 'en' ? 'en-MA' : 'fr-MA', { weekday: 'short' }).format(date);
 };
const stockKind = (stock: number) => stock === 0 ? 'sold-out' : stock <= 5 ? 'low' : 'healthy';
const emptyProductForm = (): NewProductForm => ({ name: '', categoryId: '', priceValue: '', description: '', materials: '', sizeList: '', totalStock: '0', sizeStocks: {}, colorList: '', isNew: false });
export const AdminDashboard: React.FC = () => {
  const { locale, setLocale } = useLocale();
  const uiLanguage = locale === 'fr' ? 'fr' : locale === 'ar' ? 'ar' : 'en';
  const money = useCallback((value: number) => formatMoney(value, uiLanguage), [uiLanguage]);
  const dateLabel = useCallback((value: string) => formatDate(value, uiLanguage), [uiLanguage]);
  const weekday = useCallback((value: string) => formatWeekday(value, uiLanguage), [uiLanguage]);
  const orderStatusLabel = (status: string) => {
    const labels: Record<string, Record<string, string>> = {
      fr: { placed: 'Passée', pending: 'En attente', confirmed: 'Confirmée', processing: 'En préparation', shipped: 'Expédiée', delivered: 'Livrée', cancelled: 'Annulée' },
      ar: { placed: 'تم تقديمه', pending: 'قيد الانتظار', confirmed: 'مؤكد', processing: 'قيد التجهيز', shipped: 'تم شحنه', delivered: 'تم التسليم', cancelled: 'ملغي' },
      en: { placed: 'Placed', pending: 'Pending', confirmed: 'Confirmed', processing: 'Processing', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' },
    };
    return labels[uiLanguage][status] ?? status.replaceAll('_', ' ');
  };
  const translateAdmin = (key: keyof typeof ADMIN_LABELS.en) => ADMIN_LABELS[uiLanguage][key];
  const [orderFrom, setOrderFrom] = useState('');
  const [orderTo, setOrderTo] = useState('');
  const [orderMin, setOrderMin] = useState('');
  const [orderMax, setOrderMax] = useState('');
  const [orderSort, setOrderSort] = useState('newest');
  const [orderPage, setOrderPage] = useState(1);
  const [ordersPerPage, setOrdersPerPage] = useState(10);
  const [pendingOrderStatus, setPendingOrderStatus] = useState<{order:AdminOrder;status:string}|null>(null);
  const [user, setUser] = useState<AdminUser | null>(null);
  const [authState, setAuthState] = useState<'checking' | 'signed-out' | 'denied' | 'ready' | 'error'>('checking');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);
  const [dataError, setDataError] = useState('');
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [dashboardDataReady, setDashboardDataReady] = useState(false);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [analyticsResult, setAnalyticsResult] = useState<{ key:string; data:AnalyticsData } | null>(null);
  const [analyticsErrorResult, setAnalyticsErrorResult] = useState<{ key:string; message:string } | null>(null);
  const [analyticsRefreshTick, setAnalyticsRefreshTick] = useState(0);
  const [datePreset, setDatePreset] = useState('7d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [heroCollapsed, setHeroCollapsed] = useState(false);
  const [readNotifications, setReadNotifications] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('vyro-admin-read-notifications') || '[]');
 } catch { return [];
 } });
  const [activeView, setActiveView] = useState<View>('overview');
  const [globalSearch, setGlobalSearch] = useState('');
  const [chartMode, setChartMode] = useState<'both' | 'revenue' | 'orders'>('both');
  const [orderQuery, setOrderQuery] = useState('');
  const [orderFilter, setOrderFilter] = useState('all');
  const [stockQuery, setStockQuery] = useState('');
  const [stockFilter, setStockFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [productSort, setProductSort] = useState('newest');
  const [productPage, setProductPage] = useState(1);
  const [productsPerPage, setProductsPerPage] = useState(8);
  const [productDetails, setProductDetails] = useState<Product | null>(null);
  const [draftStocks, setDraftStocks] = useState<Record<string, string>>({});
  const [draftSizes, setDraftSizes] = useState<Record<string, Record<string, string>>>({});
  const [savingStock, setSavingStock] = useState<string | null>(null);
  const [savingOrder, setSavingOrder] = useState<number | null>(null);
  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState(false);
  const [deleteProductError, setDeleteProductError] = useState('');
  const [addProductOpen, setAddProductOpen] = useState(false);
  const [productCategories, setProductCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [newProduct, setNewProduct] = useState<NewProductForm>(emptyProductForm);
  const [newProductErrors, setNewProductErrors] = useState<Partial<Record<NewProductErrorKey, string>>>({});
  const [newProductFile, setNewProductFile] = useState<File | null>(null);
  const [newProductPreview, setNewProductPreview] = useState('');
  const [creatingProduct, setCreatingProduct] = useState(false);
  const [newProductSubmitError, setNewProductSubmitError] = useState('');
  const orderDialogRef = useRef<HTMLElement | null>(null);
  const dialogCloseRef = useRef<HTMLButtonElement | null>(null);
  const dialogOpenerRef = useRef<HTMLElement | null>(null);
  const deleteDialogRef = useRef<HTMLElement | null>(null);
  const deleteDialogCloseRef = useRef<HTMLButtonElement | null>(null);
  const deleteDialogOpenerRef = useRef<HTMLElement | null>(null);
  const productDialogRef = useRef<HTMLElement | null>(null);
  const productDialogCloseRef = useRef<HTMLButtonElement | null>(null);
  const productDialogOpenerRef = useRef<HTMLElement | null>(null);
  const productImageInputRef = useRef<HTMLInputElement | null>(null);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error';
 text: string } | null>(null);
  const loadDashboard = useCallback(async () => {    setLoading(true);
    setDataError('');
    try {      const [summary, orderData, productData] = await Promise.all([        adminApi.dashboard(), adminApi.orders(), adminApi.products(),      ]);
      setMetrics(summary as DashboardMetrics);
      setOrders((orderData.orders || []) as AdminOrder[]);
      setProducts((productData.products || []) as Product[]);
       setDashboardDataReady(true);
    } catch (error) {      setDataError(error instanceof Error ? error.message : 'Unable to load store data.');
    } finally {      setLoading(false);
    }  }, []);
  const analyticsRange = useMemo(() => {    const end = new Date();
 const start = new Date(end);
    if (datePreset === 'today') start.setHours(0,0,0,0);
    else if (datePreset === '7d') start.setDate(end.getDate()-6);
    else if (datePreset === '30d') start.setDate(end.getDate()-29);
    else if (datePreset === 'month') start.setDate(1);
    else if (datePreset === 'year') { start.setMonth(0,1);
 }    const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    return { from: datePreset === 'custom' ? customFrom : fmt(start), to: datePreset === 'custom' ? customTo : fmt(end) };
  }, [datePreset, customFrom, customTo]);
  const analyticsKey = `${analyticsRange.from}:${analyticsRange.to}`;
  const analyticsRangeError = !analyticsRange.from || !analyticsRange.to || analyticsRange.from > analyticsRange.to
    ? datePreset === 'custom' ? 'Choose a valid start and end date.' : 'Choose a valid date range.'
    : '';
  const analytics = analyticsResult?.key === analyticsKey ? analyticsResult.data : null;
  const analyticsError = analyticsErrorResult?.key === analyticsKey ? analyticsErrorResult.message : '';
  const analyticsLoading = authState === 'ready' && !analyticsRangeError && !analytics && !analyticsError;
  useEffect(() => {    if (authState !== 'ready') return;
    if (analyticsRangeError) return;
    let active = true;
    adminApi.analytics(analyticsRange.from, analyticsRange.to)
      .then((data) => { if (active) { setAnalyticsResult({key:analyticsKey,data}); setAnalyticsErrorResult(null); } })
      .catch((error) => { if (active) { setAnalyticsResult(null); setAnalyticsErrorResult({key:analyticsKey,message:error instanceof Error ? error.message : 'Analytics could not be loaded.'}); } });
    return () => { active = false; };
  }, [authState, analyticsRange, analyticsKey, analyticsRangeError, analyticsRefreshTick]);
  const refreshDashboard = () => {
    void loadDashboard();
    setAnalyticsResult(null);
    setAnalyticsErrorResult(null);
    setAnalyticsRefreshTick((tick) => tick + 1);
  };
  const retryAnalytics = () => {
    setAnalyticsResult(null);
    setAnalyticsErrorResult(null);
    setAnalyticsRefreshTick((tick) => tick + 1);
  };
  useEffect(() => {    let mounted = true;
    adminApi.me().then((result) => {      if (!mounted) return;
      const current = result.user as AdminUser | null;
      if (!current) { setAuthState('signed-out');
 return;
 }      if (!current.isAdmin) { setAuthState('denied');
 return;
 }      setUser(current);
      setAuthState('ready');
      void loadDashboard();
    }).catch(() => { if (mounted) setAuthState('error');
 });
    return () => { mounted = false;
 };
  }, [loadDashboard]);
  const submitLogin = async (event: FormEvent<HTMLFormElement>) => {    event.preventDefault();
 setAuthError('');
 setLoading(true);
    try {      const result = await adminApi.login(email.trim(), password);
      const loggedIn = result.user as AdminUser | undefined;
      setPassword('');
      if (!loggedIn?.isAdmin) { setAuthState('denied');
 return;
 }      setUser(loggedIn);
 setAuthState('ready');
 await loadDashboard();
    } catch (error) {      setAuthError(error instanceof ApiError && error.status === 401 ? 'Email or password is incorrect.' : error instanceof Error ? error.message : 'Sign in failed. Try again.');
    } finally { setLoading(false);
 }  };
  const signOut = async () => {    try { await adminApi.logout();
 } catch { /* session may already have expired */ }    setUser(null);
 setAuthState('signed-out');
 setMetrics(null);
  };
  const updateOrder = async (order: AdminOrder, status: string) => {    setSavingOrder(order.id);
 setNotice(null);
    try {      await adminApi.updateOrderStatus(order.id, status);
      setOrders((current) => current.map((item) => item.id === order.id ? { ...item, status } : item));
      if (detail?.id === order.id) setDetail((current) => current ? { ...current, status } : current);
      if (status === 'cancelled') void loadDashboard();
      setNotice({ kind: 'success', text: `${order.orderNumber} updated to ${orderStatusLabel(status)}.` });
    } catch (error) { setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not update this order.' });
 }    finally { setSavingOrder(null);
 }  };
  const saveStock = async (product: Product) => {    const key = String(product.id);
    const hasSizeStock = !!product.stockBySize && Object.keys(product.stockBySize).length > 0;
    const nextSizeMap = hasSizeStock ? Object.fromEntries(Object.entries(product.stockBySize!).map(([size, count]) => [size, Number(draftSizes[key]?.[size] ?? count)])) as Record<string, number> : undefined;
    if (nextSizeMap && Object.values(nextSizeMap).some((count) => !Number.isInteger(count) || count < 0)) { setNotice({ kind: 'error', text: 'Every size quantity must be a whole number of zero or more.' });
 return;
 }    const next = nextSizeMap ? Object.values(nextSizeMap).reduce((sum, count) => sum + count, 0) : Number(draftStocks[key] ?? product.stock);
    if (!Number.isInteger(next) || next < 0) { setNotice({ kind: 'error', text: 'Stock must be a whole number of zero or more.' });
 return;
 }    setSavingStock(key);
 setNotice(null);
    try {      const response = await adminApi.updateProduct({ id: product.id, name: product.name, categoryId: product.categoryId, priceValue: product.priceValue, stock: next, ...(nextSizeMap ? { stockBySize: nextSizeMap } : {}), image: product.image || '', sizes: product.sizes || [], colors: product.colors || [], description: product.description || '', materials: product.materials || '', isNew: !!product.isNew });
      setProducts((current) => current.map((item) => String(item.id) === key ? { ...item, stock: next, updatedAt: response.product?.updatedAt ?? item.updatedAt, ...(nextSizeMap ? { stockBySize: nextSizeMap } : {}) } : item));
      setProductDetails((current) => current && String(current.id) === key ? { ...current, stock: next, updatedAt: response.product?.updatedAt ?? current.updatedAt, ...(nextSizeMap ? { stockBySize: nextSizeMap } : {}) } : current);
      setDraftStocks((current) => { const updated = { ...current };
 delete updated[key];
 return updated;
 });
      setDraftSizes((current) => { const updated = { ...current };
 delete updated[key];
 return updated;
 });
      setMetrics((current) => current ? { ...current, lowStockCount: products.filter((item) => String(item.id) !== key && item.stock <= 5).length + (next <= 5 ? 1 : 0) } : current);
      setNotice({ kind: 'success', text: `Stock saved for ${product.name}.` });
    } catch (error) { setNotice({ kind: 'error', text: error instanceof Error ? error.message : `Could not save ${product.name}.` });
 }    finally { setSavingStock(null);
 }  };
  const closeDeleteProduct = () => {    if (deletingProduct) return;
    setProductToDelete(null);
    setDeleteProductError('');
  };
  const confirmDeleteProduct = async () => {    if (!productToDelete) return;
    setDeletingProduct(true);
    setDeleteProductError('');
    try {      await adminApi.deleteProduct(productToDelete.id);
      const deletedId = String(productToDelete.id);
      setProducts((current) => current.filter((item) => String(item.id) !== deletedId));
      setDraftStocks((current) => { const updated = { ...current };
 delete updated[deletedId];
 return updated;
 });
      setDraftSizes((current) => { const updated = { ...current };
 delete updated[deletedId];
 return updated;
 });
      setMetrics((current) => current ? {        ...current,        totalProducts: Math.max(0, current.totalProducts - 1),        lowStockCount: Math.max(0, current.lowStockCount - (productToDelete.stock <= 5 ? 1 : 0)),      } : current);
      setNotice({ kind: 'success', text: `${productToDelete.name} was deleted from the store.` });
      setProductToDelete(null);
    } catch (error) {      setDeleteProductError(error instanceof Error ? error.message : 'Could not delete this product. Please try again.');
    } finally {      setDeletingProduct(false);
    }  };
  const closeAddProduct = useCallback(() => {    if (creatingProduct) return;
    setAddProductOpen(false);
    setNewProduct(emptyProductForm());
    setNewProductFile(null);
    setNewProductPreview('');
    setNewProductErrors({});
    setNewProductSubmitError('');
    setEditingProduct(null);
    if (productImageInputRef.current) productImageInputRef.current.value = '';
  }, [creatingProduct]);
  const loadProductCategories = async () => {    setCategoriesLoading(true);
    setNewProductErrors((current) => ({ ...current, categories: undefined }));
    try {      const result = await adminApi.categories();
      setProductCategories((result.categories || []) as Category[]);
      if (!(result.categories || []).length) setNewProductErrors((current) => ({ ...current, categories: 'No store categories were returned. Create a category first, then try again.' }));
    } catch (error) {      setProductCategories([]);
      setNewProductErrors((current) => ({ ...current, categories: error instanceof Error ? error.message : 'Could not load product categories.' }));
    } finally { setCategoriesLoading(false);
 }  };
  const openAddProduct = () => {    productDialogOpenerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setEditingProduct(null);
    setNewProduct(emptyProductForm());
 setNewProductFile(null);
 setNewProductPreview('');
 setNewProductErrors({});
 setNewProductSubmitError('');
    setAddProductOpen(true);
    void loadProductCategories();
  };
  const openEditProduct = (product: Product, opener: HTMLElement) => {    productDialogOpenerRef.current = opener;
    setEditingProduct(product);
    setNewProduct({      name: product.name,      categoryId: String(product.categoryId),      priceValue: String(product.priceValue),      description: product.description || '',      materials: product.materials || '',      sizeList: Object.keys(product.stockBySize || {}).length ? (product.sizes?.length ? product.sizes : Object.keys(product.stockBySize || {})).join(', ') : '',      totalStock: String(product.stock),      sizeStocks: Object.fromEntries(Object.entries(product.stockBySize || {}).map(([size, quantity]) => [size, String(quantity)])),      colorList: (product.colors || []).map((color) => typeof color === 'string' ? color : color.name).join(', '),      isNew: !!product.isNew,    });
    setNewProductFile(null);
 setNewProductPreview('');
 setNewProductErrors({});
 setNewProductSubmitError('');
    setAddProductOpen(true);
    void loadProductCategories();
  };
  const chooseProductPhoto = (file?: File) => {    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {      setNewProductErrors((current) => ({ ...current, photo: 'Choose a JPG, PNG, or WebP image.' }));
      setNewProductFile(null);
 setNewProductPreview('');
      if (productImageInputRef.current) productImageInputRef.current.value = '';
      return;
    }    if (file.size > 8 * 1024 * 1024) {      setNewProductErrors((current) => ({ ...current, photo: 'The photo must be 8 MB or smaller.' }));
      setNewProductFile(null);
 setNewProductPreview('');
      if (productImageInputRef.current) productImageInputRef.current.value = '';
      return;
    }    const reader = new FileReader();
    reader.onload = () => {      if (typeof reader.result !== 'string') { setNewProductErrors((current) => ({ ...current, photo: 'This photo could not be previewed.' }));
 return;
 }      setNewProductFile(file);
 setNewProductPreview(reader.result);
      setNewProductErrors((current) => ({ ...current, photo: undefined }));
    };
    reader.onerror = () => setNewProductErrors((current) => ({ ...current, photo: 'This photo could not be read. Try another image.' }));
    reader.readAsDataURL(file);
  };
  const submitNewProduct = async (event: FormEvent<HTMLFormElement>) => {    event.preventDefault();
 setNewProductSubmitError('');
    const sizes = newProduct.sizeList.split(',').map((size) => size.trim()).filter(Boolean);
    const normalizedSizeNames = sizes.map((size) => size.toLocaleLowerCase());
    const duplicateSizes = new Set(normalizedSizeNames).size !== normalizedSizeNames.length;
    const sizeStock = Object.fromEntries(sizes.map((size) => [size, Number(newProduct.sizeStocks[size] ?? '0')])) as Record<string, number>;
      const requestedColors = newProduct.colorList.split(',').map((name) => name.trim()).filter(Boolean);
      const savedColors = requestedColors.map((name) => {
        const previous = editingProduct?.colors?.find((color) => (typeof color === 'string' ? color : color.name).toLocaleLowerCase() === name.toLocaleLowerCase());
        return typeof previous === 'object' && previous ? previous : { name, hex: '#27272A' };
      });
    const stock = sizes.length ? Object.values(sizeStock).reduce((sum, count) => sum + count, 0) : Number(newProduct.totalStock);
    const errors: Partial<Record<NewProductErrorKey, string>> = {};
    if (newProduct.name.trim().length < 2) errors.name = 'Enter a product name with at least 2 characters.';
    if (!Number.isInteger(Number(newProduct.categoryId)) || Number(newProduct.categoryId) < 1 || !productCategories.some((category) => category.id === Number(newProduct.categoryId))) errors.categoryId = 'Choose a category from the list.';
    if (!Number.isInteger(Number(newProduct.priceValue)) || Number(newProduct.priceValue) < 1) errors.priceValue = 'Enter a whole price in MAD greater than 0.';
    if (!editingProduct && (!newProductFile || !newProductPreview)) errors.photo = 'Add a product photo before saving.';
    if (duplicateSizes) errors.sizeList = 'Remove duplicate sizes from the list.';
    if (sizes.length && Object.entries(sizeStock).some(([size, count]) => newProduct.sizeStocks[size] === '' || !Number.isInteger(count) || count < 0)) errors.stock = 'Each size needs a whole-number quantity of 0 or more.';
    if (!sizes.length && (newProduct.totalStock.trim() === '' || !Number.isInteger(stock) || stock < 0)) errors.stock = 'Enter a whole-number quantity of 0 or more.';
    if (!productCategories.length) errors.categories = 'A real store category is required before a product can be created.';
    setNewProductErrors(errors);
    if (Object.keys(errors).length) return;
    setCreatingProduct(true);
    let uploadedImageUrl: string | null = null;
    let productSaved = false;
    try {      const uploaded = newProductPreview ? await adminApi.uploadProductImage(newProductPreview) : null;
      if (newProductPreview && !uploaded?.url) throw new Error('The photo upload did not return an image URL.');
      uploadedImageUrl = uploaded?.url || null;
      const imageUrl = uploaded?.url || editingProduct?.image || '';
      if (!imageUrl) throw new Error('A product photo is required.');
      const savedSizes = editingProduct && !Object.keys(editingProduct.stockBySize || {}).length ? (editingProduct.sizes || sizes) : sizes;
      const payload = {        name: newProduct.name.trim(), categoryId: Number(newProduct.categoryId), priceValue: Number(newProduct.priceValue),        description: newProduct.description.trim(), materials: newProduct.materials.trim(), stock,        image: imageUrl, sizes: savedSizes, colors: savedColors, isNew: newProduct.isNew, stockBySize: sizes.length ? sizeStock : null,      };
      const result = editingProduct        ? await adminApi.updateProduct({ ...payload, id: editingProduct.id })        : await adminApi.createProduct(payload);
      productSaved = true;
      const category = productCategories.find((item) => item.id === Number(newProduct.categoryId));
      const saved = { ...result.product, id: result.product?.id ?? editingProduct?.id, category: result.product?.category || category?.name || '', categoryId: Number(newProduct.categoryId), stock, stockBySize: sizes.length ? sizeStock : null, sizes: savedSizes, colors: savedColors, priceValue: Number(newProduct.priceValue), image: imageUrl, description: newProduct.description.trim(), materials: newProduct.materials.trim(), isNew: newProduct.isNew } as Product;
      if (productDetails && String(productDetails.id) === String(saved.id)) setProductDetails(saved);
      if (editingProduct) {        setProducts((current) => current.map((item) => String(item.id) === String(editingProduct.id) ? saved : item));
        setMetrics((current) => current ? { ...current, lowStockCount: Math.max(0, current.lowStockCount - (editingProduct.stock <= 5 ? 1 : 0) + (stock <= 5 ? 1 : 0)) } : current);
        if (editingProduct.image && editingProduct.image !== imageUrl) {          try { await adminApi.discardProductImage(editingProduct.image);
 } catch { /* best-effort cleanup for replaced image */ }        }      } else {        setProducts((current) => [saved, ...current.filter((item) => String(item.id) !== String(saved.id))]);
        setMetrics((current) => current ? { ...current, totalProducts: current.totalProducts + 1, lowStockCount: current.lowStockCount + (stock <= 5 ? 1 : 0) } : current);
      }      setStockQuery('');
 setStockFilter('all');
 setCategoryFilter('all');
 setActiveView('inventory');
      setAddProductOpen(false);
 setNewProduct(emptyProductForm());
 setNewProductFile(null);
 setNewProductPreview('');
 setNewProductErrors({});
 setEditingProduct(null);
      if (productImageInputRef.current) productImageInputRef.current.value = '';
      setNotice({ kind: 'success', text: editingProduct ? `${saved.name} was updated.` : `${saved.name} was added to your storefront and inventory.` });
    } catch (error) {      if (uploadedImageUrl && !productSaved) {        try { await adminApi.discardProductImage(uploadedImageUrl);
 } catch { /* best-effort cleanup;
 the server refuses to remove referenced images */ }      }      setNewProductSubmitError(error instanceof Error ? error.message : 'The product could not be created. Please try again.');
    } finally { setCreatingProduct(false);
 }  };
  const openOrder = async (order: AdminOrder) => {    dialogOpenerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDetail(null);
 setDetailLoading(true);
    try { const response = await adminApi.orderDetail(order.id);
 setDetail(response.order as OrderDetail);
 }    catch (error) { setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not load order details.' });
 }    finally { setDetailLoading(false);
 }  };
  useEffect(() => {    if (!detail) return undefined;
    dialogCloseRef.current?.focus();
    const dialog = orderDialogRef.current;
    const onKeyDown = (event: KeyboardEvent) => {      if (event.key === 'Escape') { event.preventDefault();
 setDetail(null);
 return;
 }      if (event.key !== 'Tab' || !dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter((element) => element.getAttribute('aria-hidden') !== 'true');
      if (!focusable.length) { event.preventDefault();
 dialog.focus();
 return;
 }      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { event.preventDefault();
 last.focus();
 }      else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { event.preventDefault();
 first.focus();
 }    };
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('keydown', onKeyDown);
 dialogOpenerRef.current?.focus();
 };
  }, [detail]);
  useEffect(() => {    if (!addProductOpen) return undefined;
    productDialogCloseRef.current?.focus();
    const dialog = productDialogRef.current;
    const onKeyDown = (event: KeyboardEvent) => {      if (event.key === 'Escape') { event.preventDefault();
 closeAddProduct();
 return;
 }      if (event.key !== 'Tab' || !dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter((element) => element.getAttribute('aria-hidden') !== 'true');
      if (!focusable.length) { event.preventDefault();
 dialog.focus();
 return;
 }      const first = focusable[0];
 const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { event.preventDefault();
 last.focus();
 }      else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { event.preventDefault();
 first.focus();
 }    };
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('keydown', onKeyDown);
 productDialogOpenerRef.current?.focus();
 };
  }, [addProductOpen, closeAddProduct]);
  useEffect(() => {    if (!productToDelete) return undefined;
    deleteDialogCloseRef.current?.focus();
    const dialog = deleteDialogRef.current;
    const onKeyDown = (event: KeyboardEvent) => {      if (event.key === 'Escape' && !deletingProduct) { event.preventDefault();
 setProductToDelete(null);
 setDeleteProductError('');
 return;
 }      if (event.key !== 'Tab' || !dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled]), [tabindex]:not([tabindex="-1"])'));
      if (!focusable.length) { event.preventDefault();
 dialog.focus();
 return;
 }      const first = focusable[0];
 const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { event.preventDefault();
 last.focus();
 }      else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { event.preventDefault();
 first.focus();
 }    };
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('keydown', onKeyDown);
 deleteDialogOpenerRef.current?.focus();
 };
  }, [productToDelete, deletingProduct]);
  const dateText = new Intl.DateTimeFormat(uiLanguage === 'ar' ? 'ar-MA' : uiLanguage === 'fr' ? 'fr-MA' : 'en-MA', { weekday: 'long', month: 'long', day: 'numeric', numberingSystem: 'latn' }).format(new Date());
  const categories = useMemo(() => [...new Set(products.map((item) => item.category).filter(Boolean))].sort(), [products]);
  const newProductSizeNames = useMemo(() => newProduct.sizeList.split(',').map((size) => size.trim()).filter(Boolean), [newProduct.sizeList]);
  const newProductStockTotal = newProductSizeNames.length    ? newProductSizeNames.reduce((sum, size) => sum + Number(newProduct.sizeStocks[size] ?? 0), 0)    : Number(newProduct.totalStock || 0);
  const lowStockProducts = useMemo(() => products.filter((item) => item.stock <= 5).sort((a, b) => a.stock - b.stock), [products]);
  const filteredOrders = useMemo(() => orders.filter((order) => {
    const queryMatch = `${order.orderNumber} ${order.customerName} ${order.customerEmail}`.toLowerCase().includes(orderQuery.trim().toLowerCase());
    const statusMatch = orderFilter === 'all' || order.status === orderFilter;
    const date = new Date(order.placedAt);
    const day = Number.isNaN(date.getTime()) ? '' : `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
    const min = orderMin.trim()==='' ? null : Number(orderMin);
    const max = orderMax.trim()==='' ? null : Number(orderMax);
    return queryMatch && statusMatch && (!orderFrom || (day && day>=orderFrom)) && (!orderTo || (day && day<=orderTo)) && (min===null || Number.isNaN(min) || order.total>=min) && (max===null || Number.isNaN(max) || order.total<=max);
  }).sort((a,b) => {
    if(orderSort==='oldest') return new Date(a.placedAt).getTime()-new Date(b.placedAt).getTime();
    if(orderSort==='amount-high') return b.total-a.total;
    if(orderSort==='amount-low') return a.total-b.total;
    return new Date(b.placedAt).getTime()-new Date(a.placedAt).getTime();
  }), [orders, orderFilter, orderQuery, orderFrom, orderTo, orderMin, orderMax, orderSort]);
  const orderPageCount=Math.max(1,Math.ceil(filteredOrders.length/ordersPerPage));
  const visibleOrderPage=Math.min(orderPage,orderPageCount);
  const paginatedOrders=filteredOrders.slice((visibleOrderPage-1)*ordersPerPage,visibleOrderPage*ordersPerPage);
  const orderStats=useMemo(()=>({total:orders.length,pending:orders.filter(o=>o.status==='pending'||o.status==='placed').length,processing:orders.filter(o=>o.status==='processing'||o.status==='confirmed').length,shipped:orders.filter(o=>o.status==='shipped').length,delivered:orders.filter(o=>o.status==='delivered').length,cancelled:orders.filter(o=>o.status==='cancelled').length}),[orders]);
  const clearOrderFilters=()=>{setOrderQuery('');setOrderFilter('all');setOrderFrom('');setOrderTo('');setOrderMin('');setOrderMax('');setOrderSort('newest');setOrderPage(1);};
  const exportOrdersCsv=()=>{const rows=[['Order reference','Date','Status','Item count','Total MAD'],...filteredOrders.map(o=>[o.orderNumber,o.placedAt,orderStatusLabel(o.status),o.itemCount??'',o.total])];const csv=rows.map(row=>row.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(',')).join('\r\n');const url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='vyro-orders.csv';a.click();URL.revokeObjectURL(url);};
  const printOrderInvoice=(order:OrderDetail)=>{const escape=(v:string)=>v.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]||c));const win=window.open('','_blank');if(!win)return;const items=order.items.map(i=>'<tr><td>'+escape(i.name)+(i.size||i.color?' <small> · '+escape([i.size,i.color].filter(Boolean).join(' / '))+'</small>':'')+'</td><td>'+i.quantity+'</td><td>'+money(i.unitPrice)+' MAD</td><td>'+money(i.lineTotal)+' MAD</td></tr>').join('');win.document.write('<!doctype html><html><meta charset="utf-8"><title>VYRO Invoice '+escape(order.orderNumber)+'</title><style>body{font:14px Arial,sans-serif;color:#171923;margin:48px}header{display:flex;justify-content:space-between;border-bottom:3px solid #ec3157;padding-bottom:18px}h1{font-size:28px;letter-spacing:5px;margin:0;color:#161925}h2{font-size:18px}small{color:#687080}section{margin:28px 0}table{width:100%;border-collapse:collapse}th,td{text-align:left;border-bottom:1px solid #d8dbe1;padding:12px 8px}th{font-size:11px;text-transform:uppercase;color:#6d7480}.total{text-align:right;font-size:19px;font-weight:bold;margin-top:24px}@media print{body{margin:20mm}}</style><header><div><h1>VYRO.</h1><p>Fashion, made forward.</p></div><div><b>INVOICE</b><p>'+escape(order.orderNumber)+'</p><small>'+escape(dateLabel(order.placedAt))+'</small></div></header><section><b>'+escape(order.customerName)+'</b><p>'+escape(order.address)+', '+escape(order.city)+' '+escape(order.postalCode)+'</p><p>'+escape(order.phone)+' · '+escape(order.customerEmail)+'</p></section><table><thead><tr><th>Product</th><th>Qty</th><th>Unit price</th><th>Subtotal</th></tr></thead><tbody>'+items+'</tbody></table><section><p>Subtotal: <b>'+money(order.subtotal)+' MAD</b></p><p>Shipping: <b>'+money(order.shipping)+' MAD</b></p><p>Payment: <b>'+escape(order.paymentMethod)+'</b></p><p class="total">Total: '+money(order.total)+' MAD</p></section></html>');win.document.close();win.focus();win.print();};
  const confirmOrderStatus=async()=>{if(!pendingOrderStatus)return;const pending=pendingOrderStatus;setPendingOrderStatus(null);await updateOrder(pending.order,pending.status);};
  const filteredProducts = useMemo(() => products.map((product, index) => ({ product, index })).filter(({ product }) => {
    const matchesQuery = `${product.name} ${product.category}`.toLowerCase().includes(stockQuery.trim().toLowerCase());
    const matchesState = stockFilter === 'all' || (stockFilter === 'sold-out' ? product.stock === 0 : stockFilter === 'low' ? product.stock > 0 && product.stock <= 5 : product.stock > 5);
    const matchesAvailability = availabilityFilter === 'all' || (availabilityFilter === 'available' ? product.stock > 0 : product.stock === 0);
    const min = priceMin.trim() === '' ? null : Number(priceMin);
    const max = priceMax.trim() === '' ? null : Number(priceMax);
    const matchesPrice = (min === null || Number.isNaN(min) || product.priceValue >= min) && (max === null || Number.isNaN(max) || product.priceValue <= max);
    return matchesQuery && matchesState && matchesAvailability && matchesPrice && (categoryFilter === 'all' || product.category === categoryFilter);
  }).sort((a, b) => {
    if (productSort === 'oldest') return a.product.createdAt && b.product.createdAt ? new Date(a.product.createdAt).getTime() - new Date(b.product.createdAt).getTime() : b.index - a.index;
    if (productSort === 'price-low') return a.product.priceValue - b.product.priceValue;
    if (productSort === 'price-high') return b.product.priceValue - a.product.priceValue;
    if (productSort === 'name') return a.product.name.localeCompare(b.product.name);
    if (a.product.createdAt && b.product.createdAt) return new Date(b.product.createdAt).getTime() - new Date(a.product.createdAt).getTime();
    return a.index - b.index;
  }).map(({ product }) => product), [products, stockQuery, stockFilter, categoryFilter, availabilityFilter, priceMin, priceMax, productSort]);
  const productStats = useMemo(() => ({ total: products.length, active: products.filter((p) => p.stock > 0).length, low: products.filter((p) => p.stock > 0 && p.stock <= 5).length, soldOut: products.filter((p) => p.stock === 0).length }), [products]);
  const pageCount = Math.max(1, Math.ceil(filteredProducts.length / productsPerPage));
  const visibleProductPage = Math.min(productPage, pageCount);
  const paginatedProducts = filteredProducts.slice((visibleProductPage - 1) * productsPerPage, visibleProductPage * productsPerPage);
  const clearProductFilters = () => { setStockQuery(''); setStockFilter('all'); setCategoryFilter('all'); setAvailabilityFilter('all'); setPriceMin(''); setPriceMax(''); setProductSort('newest'); setProductPage(1); };
  const renderProductCard = (product: Product, index: number) => {
    const key = String(product.id);
    const hasSizeStock = !!product.stockBySize && Object.keys(product.stockBySize).length > 0;
    const sizeEntries = hasSizeStock ? Object.entries(product.stockBySize!) : [];
    const shownStock = hasSizeStock ? sizeEntries.reduce((sum, [size, count]) => sum + Number(draftSizes[key]?.[size] ?? count), 0) : Number(draftStocks[key] ?? product.stock);
    const changed = hasSizeStock ? sizeEntries.some(([size, count]) => draftSizes[key]?.[size] !== undefined && Number(draftSizes[key][size]) !== count) : draftStocks[key] !== undefined && Number(draftStocks[key]) !== product.stock;
    const colors = product.colors || [];
    return <article className="admin-product-card" key={key} style={{ animationDelay: `${Math.min(index, 7) * 45}ms` }}>
      <div className="admin-product-card-media">{product.image ? <img src={product.image} alt={product.name} loading="lazy" onError={(event) => { event.currentTarget.hidden = true; }} /> : <span className="admin-product-image-fallback">{product.name.slice(0,1).toUpperCase()}</span>}
        <span className={`admin-product-status stock-${stockKind(shownStock)}`}>{shownStock === 0 ? 'Out of stock' : shownStock <= 5 ? 'Low stock' : 'In stock'}</span>
        <button type="button" className="admin-product-view-button" aria-label={`View details for ${product.name}`} onClick={() => setProductDetails(product)}><Eye size={15}/></button>
      </div>
      <div className="admin-product-card-content"><div className="admin-product-title-row"><div><p className="admin-product-category">{product.category || 'Uncategorized'}</p><h3>{product.name}</h3></div><strong>{money(product.priceValue)} <small>MAD</small></strong></div>
        <div className="admin-product-attributes">{product.sizes?.length ? <div><Ruler size={13}/><span>{product.sizes.join(' · ')}</span></div> : <div><Ruler size={13}/><span>One size</span></div>}{colors.length ? <div><Palette size={13}/><span>{colors.map((color) => typeof color === 'string' ? color : color.name).join(' · ')}</span></div> : <div><Palette size={13}/><span>No color options</span></div>}</div>
        {product.updatedAt && <p className="admin-product-updated"><CalendarClock size={12}/> Updated {dateLabel(product.updatedAt)}</p>}
        <div className="admin-product-stock-area">{hasSizeStock ? <><div className="admin-product-stock-heading"><span>Stock by size</span><b>{shownStock} units</b></div><div className="admin-product-size-stock">{sizeEntries.map(([size, quantity]) => <label key={size} title={`Size ${size}`}>{size}<input inputMode="numeric" type="number" min="0" step="1" value={draftSizes[key]?.[size] ?? quantity} aria-label={`${product.name}, size ${size}, quantity`} onChange={(event) => setDraftSizes((current) => ({ ...current, [key]: { ...current[key], [size]: event.target.value } }))}/></label>)}</div></> : <div className="admin-product-stock-heading"><span>Available units</span><label className="admin-product-total-stock"><input inputMode="numeric" type="number" min="0" step="1" value={draftStocks[key] ?? product.stock} aria-label={`Stock quantity for ${product.name}`} onChange={(event) => setDraftStocks((current) => ({ ...current, [key]: event.target.value }))}/><small>units</small></label></div>}</div>
        <div className="admin-product-card-actions"><button type="button" className="admin-product-edit" onClick={(event) => openEditProduct(product,event.currentTarget)}><Pencil size={14}/> Edit</button><button type="button" className="admin-product-save" disabled={!changed || savingStock === key || deletingProduct} onClick={() => void saveStock(product)}>{savingStock === key ? <RefreshCw size={14} className="animate-spin"/> : <Check size={14}/>} Save stock</button><button type="button" className="admin-product-delete" aria-label={`Delete ${product.name}`} onClick={(event) => { deleteDialogOpenerRef.current = event.currentTarget; setDeleteProductError(''); setProductToDelete(product); }} disabled={savingStock === key || deletingProduct}><Trash2 size={14}/></button></div>
      </div>
    </article>;
  };
  const renderStatusControl = (order: AdminOrder) => <div className="admin-status-control"><label className="sr-only" htmlFor={`status-${order.id}`}>Status for {order.orderNumber}</label><select id={`status-${order.id}`} className={`admin-status-select status-${order.status}`} value={order.status} disabled={savingOrder === order.id} onChange={(event) => {const status=event.target.value;if(nextOrderStatuses(order.status).includes(status))setPendingOrderStatus({order,status});}}>{![...ORDER_STATUSES, ...(ORDER_STATUSES.includes(order.status) ? [] : [order.status])].map((status) => <option value={status} key={status} disabled={status!==order.status&&!nextOrderStatuses(order.status).includes(status)}>{orderStatusLabel(status)}</option>)}</select>{savingOrder === order.id && <span className="admin-saving-label">Saving…</span>}</div>;
  const chart = useMemo(() => {    const from = analyticsRange.from ? new Date(`${analyticsRange.from}T12:00:00`) : new Date();
    const to = analyticsRange.to ? new Date(`${analyticsRange.to}T12:00:00`) : new Date();
    const byDay = new Map((analytics?.days || []).map((item) => [item.day, item]));
    const count = Math.min(366, Math.max(1, Math.round((to.getTime()-from.getTime())/86400000)+1));
    const days = Array.from({ length: count }, (_, index) => {      const date = new Date(from);
 date.setDate(from.getDate() + index);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      return { day: key, revenue: byDay.get(key)?.revenue || 0, orders: byDay.get(key)?.orders || 0 };
    });
    const maxRevenue = Math.max(1, ...days.map((item) => item.revenue));
    const maxOrders = Math.max(1, ...days.map((item) => item.orders));
    const points = days.map((item, index) => ({ x: days.length === 1 ? 350 : 28 + (index * 644) / (days.length-1), y: 150 - (item.revenue / maxRevenue) * 112, orderY: 150 - (item.orders / maxOrders) * 112 }));
    const path = (key: 'y' | 'orderY') => points.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point[key]}`).join(' ');
    return { days, points, revenuePath: path('y'), ordersPath: path('orderY'), hasSales: days.some((item) => item.revenue > 0 || item.orders > 0) };
  }, [analytics, analyticsRange]);
  const activeNotifications = useMemo(() => [    ...orders.filter((o) => o.status === 'pending').map((o) => ({ id: `order-${o.id}`, title: `Pending order · ${o.orderNumber}`, detail: `${money(o.total)} MAD awaiting confirmation`, kind: 'order' })),    ...products.filter((p) => p.stock <= 5).map((p) => ({ id: `stock-${p.id}`, title: p.stock === 0 ? `Sold out · ${p.name}` : `Low stock · ${p.name}`, detail: p.stock === 0 ? 'Restock required' : `${p.stock} units remaining`, kind: 'stock' })),  ], [orders, products, money]);
  const unreadCount = activeNotifications.filter((n) => !readNotifications.includes(n.id)).length;
  const comparePeriod = (current:number, previous:number) => previous > 0 ? { value:((current-previous)/previous)*100, up:current>=previous } : null;
  const renderComparison = (current:number, previous:number) => {    const change = comparePeriod(current, previous);
    if (change) return <small className={change.up ? 'admin-change-positive' : 'admin-change-negative'}>{change.up ? <ArrowUpRight size={13}/> : <ArrowDownRight size={13}/>} {Math.abs(change.value).toFixed(1)}% vs previous period</small>;
    return <small className="admin-change-muted">{current > 0 ? 'New activity · no previous period' : 'No activity in either period'}</small>;
  };
  const renderAnalyticsStatus = () => { const error = analyticsRangeError || analyticsError; return <div className="admin-chart-empty" role={error ? 'alert' : 'status'}><div className="admin-empty-mark">{error ? <CircleAlert size={20} /> : <RefreshCw size={18} className={analyticsLoading ? 'animate-spin' : ''} />}</div><p>{analyticsLoading && !analyticsRangeError ? 'Loading analytics…' : error ? 'Analytics unavailable' : 'Choose a valid date range'}</p><span>{error || 'Analytics will appear when the selected date range is valid.'}</span>{analyticsError && !analyticsRangeError && <button type="button" className="admin-text-link" onClick={retryAnalytics}>Retry analytics</button>}</div>; };
  const markAllRead = () => { const ids = activeNotifications.map((n) => n.id);
 setReadNotifications(ids);
 localStorage.setItem('vyro-admin-read-notifications', JSON.stringify(ids));
 };
  const exportReport = (type: string, format: 'csv' | 'pdf') => {
    if (format === 'csv' && (loading || dataError)) {
      setNotice({ kind: 'error', text: dataError || 'Wait for dashboard data to finish loading before exporting.' });
      return;
    }
    if ((type === 'Sales' || type === 'Product performance') && (!analytics || (format === 'csv' && (analyticsRangeError || analyticsError)))) {
      setNotice({ kind: 'error', text: analyticsRangeError || analyticsError || 'Load analytics for the selected date range before exporting.' });
      return;
    }

    const csvDate = (value: string) => {
      const raw = String(value || '');
      if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
      const parsed = new Date(raw);
      return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
    };
    const generatedOn = new Date().toISOString().slice(0, 10);
    const reportTitle = type === 'Product performance' ? 'Product Performance Report' : `${type} Report`;
    const reportPeriod = type === 'Inventory'
      ? `Stock snapshot as of ${generatedOn}`
      : `${analyticsRange.from} — ${analyticsRange.to}`;
    const ordersInRange = orders.filter((order) => {
      const day = csvDate(order.placedAt);
      return day >= analyticsRange.from && day <= analyticsRange.to;
    });
    const reportRows: (string | number | boolean | null | undefined)[][] = type === 'Sales'
      ? (analytics?.days || []).map((day) => [csvDate(day.day), day.orders, day.revenue])
      : type === 'Orders'
        ? ordersInRange.map((order) => [order.orderNumber, csvDate(order.placedAt), orderStatusLabel(order.status), order.total, order.customerName])
        : type === 'Inventory'
          ? products.map((product) => [
              product.name,
              product.sku || '',
              product.category || '',
              product.stock,
              product.stock === 0 ? 'Out of stock' : product.stock <= 5 ? 'Low stock' : 'In stock',
              Object.entries(product.stockBySize || {}).map(([size, quantity]) => `${size}: ${quantity}`).join('; '),
              product.priceValue,
              csvDate(product.updatedAt || ''),
            ])
          : (analytics?.bestSellers || []).map((product, index) => [
              index + 1, product.name, product.category, product.unitsSold, product.revenue, product.price,
            ]);
    const reportHeaders = type === 'Sales'
      ? ['Date', 'Orders', 'Revenue (MAD)']
      : type === 'Orders'
        ? ['Order number', 'Date', 'Status', 'Total (MAD)', 'Customer']
        : type === 'Inventory'
          ? ['Product', 'SKU', 'Category', 'Stock quantity', 'Stock status', 'Size-level stock', 'Unit price (MAD)', 'Last updated']
          : ['Rank', 'Product', 'Category', 'Units sold', 'Revenue (MAD)', 'Unit price (MAD)'];

    if (format === 'csv') {
      try {
        const csvSections = type === 'Sales'
          ? [
              {
                title: 'Sales summary',
                headers: ['Metric', 'Value', 'Unit'],
                rows: [
                  ['Revenue', analytics?.summary.revenue, 'MAD'],
                  ['Orders', analytics?.summary.orders, 'orders'],
                  ['Average order value', analytics?.summary.averageOrderValue, 'MAD'],
                  ['Customers', analytics?.summary.customers, 'customers'],
                ],
              },
              { title: 'Daily sales', headers: reportHeaders, rows: reportRows },
            ]
          : [{ headers: reportHeaders, rows: reportRows }];
        downloadCsv(
          serializeCsvReport({
            brand: 'VYRO Fashion',
            title: reportTitle,
            reportType: type,
            generatedOn,
            period: reportPeriod,
            sections: csvSections,
          }),
          reportFilename(type === 'Product performance' ? 'Product Performance' : type, generatedOn),
        );
        setNotice({ kind: 'success', text: `${reportTitle} CSV downloaded.` });
      } catch (error) {
        setNotice({ kind: 'error', text: error instanceof Error ? `Could not create CSV report: ${error.message}` : 'Could not create the CSV report.' });
      }
      return;
    }

    const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[character] || character));
    const summaryItems = type === 'Sales'
      ? [
          ['Revenue', `${money(analytics?.summary.revenue || 0)} MAD`],
          ['Orders', String(analytics?.summary.orders || 0)],
          ['Average order value', `${money(analytics?.summary.averageOrderValue || 0)} MAD`],
          ['Customers', String(analytics?.summary.customers || 0)],
        ]
      : type === 'Orders'
        ? [
            ['Orders', String(ordersInRange.length)],
            ['Order total', `${money(ordersInRange.reduce((sum, order) => sum + Number(order.total || 0), 0))} MAD`],
          ]
        : type === 'Inventory'
          ? [
              ['Products', String(products.length)],
              ['Units in stock', String(products.reduce((sum, product) => sum + Number(product.stock || 0), 0))],
              ['Low stock', String(products.filter((product) => product.stock > 0 && product.stock <= 5).length)],
            ]
          : [
              ['Products sold', String((analytics?.bestSellers || []).length)],
              ['Units sold', String((analytics?.bestSellers || []).reduce((sum, product) => sum + Number(product.unitsSold || 0), 0))],
              ['Product revenue', `${money((analytics?.bestSellers || []).reduce((sum, product) => sum + Number(product.revenue || 0), 0))} MAD`],
            ];
    const logoUrl = `${window.location.origin}/favicon.svg`;
    const tableRows = reportRows.map((row) => `<tr>${row.map((value) => `<td class="${typeof value === 'number' ? 'numeric' : ''}">${escapeHtml(value)}</td>`).join('')}</tr>`).join('');
    const html = `<!doctype html>
      <html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <title>VYRO Fashion · ${escapeHtml(reportTitle)}</title>
      <style>
        @page{size:A4 landscape;margin:16mm 14mm}
        *{box-sizing:border-box}
        body{margin:0;background:#fff;color:#171923;font:12px/1.5 Arial,Helvetica,sans-serif}
        .report{max-width:1200px;margin:0 auto}
        .brand-header{display:flex;align-items:center;gap:13px;padding:0 0 15px;border-bottom:2px solid #e9edf4}
        .brand-mark{width:42px;height:42px;padding:6px;border-radius:12px;background:#090b12;object-fit:contain}
        .brand-name{font-size:20px;font-weight:800;letter-spacing:.2em;color:#111827}
        .brand-subtitle{margin-top:2px;color:#737b8a;font-size:9px;letter-spacing:.25em;text-transform:uppercase}
        .brand-tagline{margin-left:auto;color:#d91e4b;font-size:9px;font-weight:700;letter-spacing:.18em;text-transform:uppercase}
        .title-row{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin:26px 0 18px}
        .eyebrow{margin:0 0 5px;color:#b21843;font-size:9px;font-weight:800;letter-spacing:.2em;text-transform:uppercase}
        h1{margin:0;color:#151827;font-size:27px;line-height:1.1}
        .period{margin-top:7px;color:#626a79;font-size:11px}
        .generated{color:#687080;font-size:10px;text-align:right;white-space:nowrap}
        .summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0 0 20px}
        .summary-card{min-height:68px;border:1px solid #e3e7ef;border-top:3px solid #d91e4b;border-radius:9px;background:#fff;padding:10px 12px}
        .summary-card:nth-child(even){border-top-color:#6954c8}
        .summary-label{display:block;color:#6d7482;font-size:9px;font-weight:700;letter-spacing:.07em;text-transform:uppercase}
        .summary-value{display:block;margin-top:7px;color:#171923;font-size:16px;font-weight:800}
        table{width:100%;border-collapse:collapse;border:1px solid #dfe3eb}
        thead{display:table-header-group}
        th{background:#171923;color:#fff;padding:9px 10px;text-align:left;font-size:9px;letter-spacing:.07em;text-transform:uppercase}
        td{border-bottom:1px solid #e7eaf0;padding:8px 10px;color:#252a35;vertical-align:top}
        tbody tr:nth-child(even){background:#f6f7fa}
        .numeric{text-align:right;font-variant-numeric:tabular-nums}
        tr{break-inside:avoid}
        .report-footer{display:flex;justify-content:space-between;margin-top:18px;padding-top:9px;border-top:1px solid #e7eaf0;color:#737b8a;font-size:9px}
        @media print{body{print-color-adjust:exact;-webkit-print-color-adjust:exact}.report{max-width:none}}
      </style></head><body><main class="report">
      <header class="brand-header"><img class="brand-mark" src="${escapeHtml(logoUrl)}" alt="VYRO logo"><div><div class="brand-name">VYRO</div><div class="brand-subtitle">Fashion</div></div><div class="brand-tagline">Wear the difference</div></header>
      <section class="title-row"><div><p class="eyebrow">Store report</p><h1>${escapeHtml(reportTitle)}</h1><div class="period">${escapeHtml(reportPeriod)}</div></div><div class="generated">Generated on<br><strong>${escapeHtml(generatedOn)}</strong></div></section>
      <section class="summary">${summaryItems.map(([label, value]) => `<article class="summary-card"><span class="summary-label">${escapeHtml(label)}</span><strong class="summary-value">${escapeHtml(value)}</strong></article>`).join('')}</section>
      <table><thead><tr>${reportHeaders.map((header) => `<th>${escapeHtml(header)}</th>`).join('')}</tr></thead><tbody>${tableRows}</tbody></table>
      <footer class="report-footer"><span>VYRO Fashion · Admin report</span><span>${escapeHtml(reportTitle)} · ${escapeHtml(generatedOn)}</span></footer>
      </main></body></html>`;
    const win = window.open('', '_blank');
    if (!win) {
      setNotice({ kind: 'error', text: 'Allow pop-ups to print this report.' });
      return;
    }
    win.document.write(html);
    win.document.close();
    let printed = false;
    const printReport = () => {
      if (printed) return;
      printed = true;
      win.focus();
      win.print();
    };
    const logo = win.document.querySelector('.brand-mark') as HTMLImageElement | null;
    if (!logo || logo.complete) printReport();
    else {
      logo.onload = printReport;
      logo.onerror = printReport;
      window.setTimeout(printReport, 1500);
    }
  };  const stats = metrics ? [    { label: 'Period customers', value: analytics?.summary.customers ?? metrics.totalCustomers, suffix: '', icon: Users, tone: 'mint', note: analytics ? 'Customers with orders in this period' : 'Registered accounts' },    { label: 'Products', value: products.length, suffix: '', icon: Package, tone: 'violet', note: 'Live catalog' },    { label: 'Low stock', value: lowStockProducts.length, suffix: '', icon: TriangleAlert, tone: 'amber', note: 'Products at 5 units or below' },  ] : [];
  const submitGlobalSearch = (event: FormEvent<HTMLFormElement>) => {    event.preventDefault();
    const query = globalSearch.trim();
    if (!query) return;
    const hasProductMatch = products.some((product) => `${product.name} ${product.category}`.toLowerCase().includes(query.toLowerCase()));
    if (hasProductMatch) {      setStockQuery(query);
      setStockFilter('all');
      setCategoryFilter('all');
      setActiveView('inventory');
    } else {      setOrderQuery(query);
      setOrderFilter('all');
      setActiveView('orders');
    }  };
  const toggleFullscreen = () => {    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  };
  if (authState === 'checking') return <AdminLocalized locale={locale}><div className="admin-shell grid min-h-screen place-items-center"><div className="admin-glass rounded-2xl px-6 py-5 text-sm text-white/70">Checking administrator session…</div></div></AdminLocalized>;
  if (authState === 'signed-out' || authState === 'error') return (<AdminLocalized locale={locale}><main className="admin-shell grid min-h-screen place-items-center px-4 py-10"><section className="admin-login admin-glass w-full max-w-[430px] rounded-[1.75rem] p-6 sm:p-9" aria-labelledby="admin-login-title">      <div className="mb-8 flex items-center justify-between"><Link to="/" className="text-sm font-bold tracking-[0.25em] text-white">VYRO<span className="text-rose-400">.</span></Link><span className="admin-secure-pill"><ShieldCheck size={14} /> PRIVATE ACCESS</span></div>      <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.24em] text-rose-300">Control room · 01</p><h1 id="admin-login-title" className="font-display text-3xl font-bold tracking-tight text-white">Administrator sign in</h1><p className="mt-2 text-sm leading-6 text-slate-300/75">Access the store overview, orders and stock levels.</p>      {authState === 'error' && <p role="alert" className="mt-5 rounded-xl border border-amber-300/25 bg-amber-300/[0.07] p-3 text-sm text-amber-100">Could not verify your session. Check that the API is available, then try again.</p>}{authError && <p role="alert" className="mt-5 rounded-xl border border-rose-300/25 bg-rose-300/[0.07] p-3 text-sm text-rose-100">{authError}</p>}      <form className="mt-7 space-y-4" onSubmit={submitLogin}><label className="admin-field-label">Email address<input className="admin-field" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@vyro.ma" /></label><label className="admin-field-label">Password<input className="admin-field" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" /></label><button className="admin-primary-button mt-2 w-full" type="submit" disabled={loading}>{loading ? 'Verifying…' : 'Enter dashboard'} <ArrowUpRight size={16} /></button></form>      <p className="mt-6 text-center text-[11px] text-slate-400">Admin permissions are checked securely by the server.</p><Link to="/" className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-300 transition hover:text-white"><ArrowLeft size={14} /> Back to storefront</Link>    </section></main></AdminLocalized>);
  if (authState === 'denied') return <AdminLocalized locale={locale}><main className="admin-shell grid min-h-screen place-items-center px-4"><section className="admin-glass max-w-md rounded-3xl p-8 text-center"><CircleAlert className="mx-auto mb-4 text-rose-300" size={30} /><h1 className="font-display text-2xl font-bold">Admin access required</h1><p className="mt-3 text-sm leading-6 text-slate-300/75">This account does not have permission to manage the VYRO store.</p><Link to="/" className="mt-6 inline-flex items-center gap-2 text-sm text-rose-200 hover:text-white"><ArrowLeft size={15} /> Return to the store</Link></section></main></AdminLocalized>;
  const viewLabel = activeView === 'overview' ? translateAdmin('overview') : activeView === 'orders' ? translateAdmin('orders') : activeView === 'stock' ? translateAdmin('inventory') : activeView === 'promos' ? translateAdmin('promos') : activeView === 'categories' ? translateAdmin('categories') : translateAdmin('products');
  return <AdminLocalized locale={locale}><div className="admin-shell min-h-screen text-white"><div className="admin-layout mx-auto flex min-h-screen max-w-[1680px]">    <aside className="admin-sidebar hidden w-[248px] shrink-0 flex-col border-r border-white/[0.08] px-5 py-7 lg:flex">      <Link to="/" className="mb-11 flex items-center gap-3 px-2"><span className="admin-mark">V</span><span className="font-display text-lg font-extrabold tracking-[0.2em]">VYRO<span className="text-rose-400">.</span></span></Link>      <p className="mb-3 px-3 text-[9px] font-bold uppercase tracking-[0.22em] text-slate-500">Workspace</p>      <nav className="space-y-1" aria-label="Admin sections"><button onClick={() => setActiveView('overview')} className={`admin-nav-item ${activeView === 'overview' ? 'is-active' : ''}`}><LayoutDashboard size={17} />{translateAdmin('dashboard')}</button><button onClick={() => setActiveView('inventory')} className={`admin-nav-item ${activeView === 'inventory' ? 'is-active' : ''}`}><Package size={17} /> {translateAdmin('products')} <span className="admin-nav-count">{dashboardDataReady ? products.length : '—'}</span></button><button onClick={() => setActiveView('orders')} className={`admin-nav-item ${activeView === 'orders' ? 'is-active' : ''}`}><ShoppingBag size={17} /> {translateAdmin('orders')} <span className="admin-nav-count is-alert">{orders.filter((item) => item.status === 'pending').length}</span></button><button onClick={() => setActiveView('promos')} className={`admin-nav-item ${activeView === 'promos' ? 'is-active' : ''}`}><Tag size={17} /> {translateAdmin('promos')}</button><button onClick={() => { setActiveView('categories'); void loadProductCategories(); }} className={`admin-nav-item ${activeView === 'categories' ? 'is-active' : ''}`}><Boxes size={17} /> {translateAdmin('categories')} <span className="admin-nav-count">{productCategories.length}</span></button><button onClick={() => setActiveView('stock')} className={`admin-nav-item ${activeView === 'stock' ? 'is-active' : ''}`}><Boxes size={17} /> {translateAdmin('inventory')} <span className="admin-nav-count">{dashboardDataReady ? lowStockProducts.length : '—'}</span></button></nav>      <Link to="/" className="admin-side-promo"><span className="admin-promo-orbit"><Sparkles size={16} /></span><b>VYRO FIT</b><small>Discover the VYRO campaign</small><span className="admin-promo-link">View store <ArrowUpRight size={13} /></span></Link>      <div className="admin-sidebar-bottom"><div className="admin-side-status"><span className="admin-live-dot">Secure session</span><p className="truncate">{user?.email}</p></div><button type="button" onClick={signOut} className="admin-signout"><LogOut size={14} /> Sign out</button></div>    </aside>    <main className="admin-main min-w-0 flex-1 px-4 py-5 sm:px-7 sm:py-7 lg:px-10 lg:py-8">      <header className="admin-topbar"><div className="admin-mobile-brand flex items-center gap-3 lg:hidden"><span className="admin-mark">V</span><span className="font-display text-base font-extrabold tracking-[0.2em]">VYRO<span className="text-rose-400">.</span></span></div><form className="admin-global-search" onSubmit={submitGlobalSearch} role="search"><Search size={17} /><input value={globalSearch} onChange={(event) => setGlobalSearch(event.target.value)} placeholder="Search products, orders..." aria-label="Search products and orders" /><button type="submit" aria-label="Show search results"><ArrowUpRight size={15} /></button></form><div className="admin-top-actions"><span className="admin-user-chip"><span className="admin-avatar">{(user?.fullName || 'A').slice(0, 1).toUpperCase()}</span><span className="hidden sm:block"><b>{user?.fullName}</b><small>{translateAdmin('administrator')}</small></span></span><div className="admin-language-switch" role="group" aria-label="Dashboard language">{(['fr','en','ar'] as Locale[]).map((language)=><button key={language} type="button" aria-label={language.toUpperCase()} aria-pressed={uiLanguage===language} onClick={()=>setLocale(language)} className={uiLanguage===language?'is-active':''}>{language.toUpperCase()}</button>)}</div><div className="admin-notification-wrap"><button type="button" onClick={() => setNotificationOpen(v=>!v)} className="admin-icon-button admin-bell" aria-label={"Notifications, "+unreadCount+" unread"}><Bell size={16}/>{unreadCount>0&&<i>{unreadCount}</i>}</button>{notificationOpen&&<section className="admin-notification-pop admin-panel"><header><b>Notifications</b><button type="button" onClick={markAllRead}>Mark all read</button></header>{activeNotifications.length?activeNotifications.slice(0,12).map(n=><article className={readNotifications.includes(n.id)?"is-read":""} key={n.id}><span className={n.kind==="order"?"notify-order":"notify-stock"}><Bell size={13}/></span><div><b>{n.title}</b><small>{n.detail}</small></div></article>):<p className="admin-notification-empty">All caught up.</p>}</section>}</div><button type="button" onClick={refreshDashboard} disabled={loading} className="admin-icon-button" aria-label="Refresh dashboard"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /></button><button type="button" onClick={toggleFullscreen} className="admin-icon-button admin-fullscreen-button" aria-label="Toggle fullscreen"><Maximize2 size={16} /></button><Link to="/" className="admin-icon-button" aria-label="Back to store"><ExternalLink size={16} /></Link><button type="button" onClick={signOut} className="admin-icon-button lg:hidden" aria-label="Sign out"><LogOut size={16} /></button></div></header><div className="admin-mobile-heading lg:hidden"><p className="admin-eyebrow">{dateText}</p><h1 className="admin-page-title">{viewLabel}</h1></div>      <nav className="admin-mobile-nav lg:hidden" aria-label="Admin sections"><button onClick={() => setActiveView('overview')} className={activeView === 'overview' ? 'is-active' : ''}><LayoutDashboard size={15} /> {translateAdmin('overview')}</button><button onClick={() => setActiveView('inventory')} className={activeView === 'inventory' ? 'is-active' : ''}><Package size={15} /> {translateAdmin('products')}</button><button onClick={() => setActiveView('orders')} className={activeView === 'orders' ? 'is-active' : ''}><ShoppingBag size={15} /> {translateAdmin('orders')}</button><button onClick={() => setActiveView('promos')} className={activeView === 'promos' ? 'is-active' : ''}><Tag size={15} /> {translateAdmin('promos')}</button><button onClick={() => setActiveView('categories')} className={activeView === 'categories' ? 'is-active' : ''}><Boxes size={15} /> {translateAdmin('categories')}</button><button onClick={() => setActiveView('stock')} className={activeView === 'stock' ? 'is-active' : ''}><Boxes size={15} /> {translateAdmin('inventory')}</button></nav>      {dataError && <div role="alert" className="admin-alert"><CircleAlert size={17} /><span>{dataError}</span><button type="button" onClick={() => void loadDashboard()}>Retry</button></div>}      {notice && <div className={`admin-toast ${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}><span>{notice.kind === 'success' ? <Check size={16} /> : <CircleAlert size={16} />}{notice.text}</span><button onClick={() => setNotice(null)} aria-label="Dismiss"><X size={15} /></button></div>}      {activeView === 'overview' && <div className="admin-view-enter">        <section className={`admin-hero ${heroCollapsed ? 'is-collapsed' : ''}`}><div className="admin-hero-content"><div className="admin-hero-collapse-body"><p className="admin-eyebrow admin-eyebrow-accent">WELCOME BACK, {(user?.fullName || 'ADMIN').split(' ')[0].toUpperCase()} <span className="admin-pulse" /></p><h2>VYRO <em>Dashboard</em></h2><p>Manage your store, track performance and grow bigger.</p><Link to="/" className="admin-hero-cta"><ShoppingBag size={15} /> View Store <ArrowUpRight size={15} /></Link></div></div><span className="admin-hero-tag">LIVE STORE DATA</span><button type="button" className="admin-hero-toggle" onClick={() => setHeroCollapsed((v)=>!v)} aria-expanded={!heroCollapsed} aria-label={heroCollapsed?'Expand campaign banner':'Collapse campaign banner'}><ChevronDown size={15}/></button></section>        <section className="admin-welcome"><div><p className="admin-eyebrow admin-eyebrow-accent">TODAY AT VYRO <span className="admin-pulse" /></p><h2>Store <em>overview.</em></h2><p>Live performance and inventory from your database.</p></div><span className="admin-data-badge"><span /> Connected to store</span></section>        <section className="admin-range-bar"><span><CalendarDays size={15}/> Analytics period</span><select value={datePreset} onChange={e=>setDatePreset(e.target.value)} aria-label="Analytics date range"><option value="today">Today</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="month">This month</option><option value="year">This year</option><option value="custom">Custom range</option></select>{datePreset==='custom'&&<><input type="date" value={customFrom} onChange={e=>setCustomFrom(e.target.value)} aria-label="Start date"/><input type="date" value={customTo} onChange={e=>setCustomTo(e.target.value)} aria-label="End date"/></>}<span className="admin-range-label">{analyticsRange.from} — {analyticsRange.to}</span>{datePreset==="custom"&&(!customFrom||!customTo||customFrom>customTo)&&<span className="admin-range-error" role="status">Choose a valid start and end date.</span>}</section>{dataError && <section className="admin-chart-empty" role="alert"><CircleAlert size={18}/><p>{dataError}</p><button type="button" className="admin-text-link" onClick={refreshDashboard}>Retry dashboard</button></section>}{analyticsError && <section className="admin-chart-empty" role="alert"><CircleAlert size={18}/><p>{analyticsError}</p><button type="button" className="admin-text-link" onClick={retryAnalytics}>Retry analytics</button></section>}        {analytics&&<section className="admin-insight-grid"><article className="admin-insight-card"><span>Period revenue</span><b>{money(analytics.summary.revenue)} MAD</b>{renderComparison(analytics.summary.revenue,analytics.summary.previousRevenue)}</article><article className="admin-insight-card"><span>Average order value</span><b>{analytics.summary.orders?money(analytics.summary.averageOrderValue)+" MAD":"—"}</b>{renderComparison(analytics.summary.averageOrderValue,analytics.summary.previousAverageOrderValue)}</article><article className="admin-insight-card"><span>Period orders</span><b>{analytics.summary.orders}</b>{renderComparison(analytics.summary.orders,analytics.summary.previousOrders)}</article></section>}        <section className="admin-stat-grid" aria-label="Store summary">{stats.map(({ label, value, suffix, icon: Icon, tone, note }) => <article key={label} className={`admin-stat admin-stat-${tone}`}><div className="admin-stat-top"><span>{label}</span><span className="admin-stat-icon"><Icon size={17} /></span></div><p className="admin-stat-value">{label.startsWith("Period") && !analytics ? "—" : <AnimatedMetric value={value} suffix={suffix} locale={uiLanguage} />}</p><p className="admin-stat-note">{note}</p></article>)}{!metrics && !dataError && <>{Array.from({ length: 5 }, (_, index) => <div key={index} className="admin-stat admin-skeleton-card" aria-hidden="true"><i /><b /><span /></div>)}</>}</section>        <div className="admin-overview-grid">          <section className="admin-panel admin-chart-panel"><div className="admin-panel-heading"><div><p className="admin-eyebrow">PERFORMANCE</p><h3>Sales Performance</h3><p>Revenue and orders · {analyticsRange.from} — {analyticsRange.to}</p></div><div className="admin-chart-filters" role="group" aria-label="Chart series">{(['both', 'revenue', 'orders'] as const).map((mode) => <button key={mode} type="button" className={chartMode === mode ? 'is-active' : ''} onClick={() => setChartMode(mode)}>{mode === 'both' ? 'Both' : mode === 'revenue' ? 'Revenue' : 'Orders'}</button>)}</div></div>{analytics ? (chart.hasSales ? <><div className="admin-chart-legend">{(chartMode !== 'orders') && <span><i className="legend-revenue" /> Revenue</span>}{(chartMode !== 'revenue') && <span><i className="legend-orders" /> Orders</span>}</div><div className="admin-chart-wrap"><svg viewBox="0 0 700 190" role="img" aria-label={`Revenue and order trend from ${analyticsRange.from} through ${analyticsRange.to}. ${chart.days.map((item) => `${weekday(item.day)} ${money(item.revenue)} MAD and ${item.orders} orders`).join('; ')}`} preserveAspectRatio="none"><defs><linearGradient id="adminRevenueFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#f43f5e" stopOpacity=".23" /><stop offset="100%" stopColor="#f43f5e" stopOpacity="0" /></linearGradient></defs>{[38, 75, 112, 150].map((y) => <line key={y} x1="28" x2="672" y1={y} y2={y} className="admin-chart-grid" />)}{chartMode !== 'orders' && <><path d={`${chart.revenuePath} L 672 150 L 28 150 Z`} fill="url(#adminRevenueFill)" /><path d={chart.revenuePath} className="admin-chart-line revenue-line" /></>}{chartMode !== 'revenue' && <path d={chart.ordersPath} className="admin-chart-line order-line" />}{chart.points.map((point, index) => <g key={chart.days[index].day}>{chartMode !== 'orders' && <circle cx={point.x} cy={point.y} r="4" className="admin-chart-point revenue-point"><title>{money(chart.days[index].revenue)} MAD</title></circle>}{chartMode !== 'revenue' && <circle cx={point.x} cy={point.orderY} r="3" className="admin-chart-point order-point"><title>{chart.days[index].orders} orders</title></circle>}</g>)}</svg></div><div className="admin-chart-labels">{chart.days.map((item) => <div key={item.day}><b>{weekday(item.day)}</b><span>{item.orders} {item.orders === 1 ? 'order' : 'orders'}</span></div>)}</div></> : <div className="admin-chart-empty"><div className="admin-empty-mark"><Wallet size={20} /></div><p>No sales recorded in this range</p><span>Choose another date range or check back after the first completed order.</span></div>) : renderAnalyticsStatus()}</section>          <section className="admin-panel admin-attention"><div className="admin-panel-heading"><div><p className="admin-eyebrow">STOCK WATCH</p><h3>Needs attention</h3><p>{lowStockProducts.length} products at 5 units or below</p></div><span className="admin-attention-count">{lowStockProducts.length.toString().padStart(2, '0')}</span></div>{lowStockProducts.length ? <ul className="admin-attention-list">{lowStockProducts.slice(0, 5).map((product) => <li key={product.id}><span className={`admin-stock-dot ${product.stock === 0 ? 'is-empty' : ''}`} /><div><b>{product.name}</b><small>{product.category}</small></div><span className={`admin-stock-value ${product.stock === 0 ? 'is-empty' : ''}`}>{product.stock === 0 ? 'Sold out' : `${product.stock} left`}</span></li>)}</ul> : dashboardDataReady ? <div className="admin-chart-empty compact"><Check size={20} /><p>Stock looks good</p><span>No low-stock products to flag.</span></div> : <div className="admin-chart-empty compact" role={dataError ? "alert" : "status"}><p>{dataError || "Loading stock data…"}</p></div>}<button className="admin-text-link" onClick={() => setActiveView('inventory')}>Manage inventory <ArrowUpRight size={14} /></button></section>        </div>        <section className="admin-panel admin-recent"><div className="admin-panel-heading"><div><p className="admin-eyebrow">LATEST ACTIVITY</p><h3>Recent orders</h3></div><button className="admin-text-link" onClick={() => setActiveView('orders')}>All orders <ArrowUpRight size={14} /></button></div>{orders.length ? <div className="admin-recent-list">{orders.slice(0, 4).map((order) => <div key={order.id} className="admin-recent-row"><span className="admin-order-icon"><ShoppingBag size={16} /></span><div className="admin-recent-name"><b>{order.orderNumber}</b><small>{order.customerName}</small></div><span className={`admin-status status-${order.status}`}>{orderStatusLabel(order.status)}</span><b className="admin-recent-total">{money(order.total)} MAD</b><button aria-label={`View ${order.orderNumber}`} className="admin-row-open" onClick={() => void openOrder(order)}><ArrowUpRight size={16} /></button></div>)}</div> : dashboardDataReady ? <div className="admin-empty-illustration"><span><ShoppingBag size={20}/></span><b>Your order desk is clear</b><small>New customer orders will appear here with their latest status.</small><button type="button" onClick={()=>setActiveView("orders")}>Open orders <ArrowUpRight size={13}/></button></div> : <div className="admin-chart-empty" role={dataError ? "alert" : "status"}><p>{dataError || "Loading recent orders…"}</p></div>}</section>        <section className="admin-enhancement-grid">          <article className="admin-panel admin-enhancement-card"><div className="admin-panel-heading"><div><p className="admin-eyebrow">PRODUCT PERFORMANCE</p><h3>Best sellers</h3></div></div>{analytics ? (analytics.bestSellers.length ? analytics.bestSellers.map((p,i)=><div className="admin-best-row" key={p.id}><b className="admin-rank">#{i+1}</b>{p.image?<img src={p.image} alt=""/>:<span className="admin-best-placeholder"><Package size={15}/></span>}<div><b>{p.name}</b><small>{p.category} · {money(p.price)} MAD</small></div><span>{p.unitsSold} sold</span><strong>{money(p.revenue)} MAD</strong></div>):<div className="admin-empty-illustration"><span><Package size={20}/></span><b>No best sellers in this period</b><small>Product rankings appear after completed orders include item details.</small></div>) : renderAnalyticsStatus()}</article>          <article className="admin-panel admin-enhancement-card"><div className="admin-panel-heading"><div><p className="admin-eyebrow">STORE TIMELINE</p><h3>Recent activity</h3></div></div>{analytics ? (analytics.activity.length?analytics.activity.slice(0,7).map((a,i)=><div className="admin-activity-row" key={a.kind+a.title+i}><i className={'activity-'+a.kind}/><div><b>{a.detail}</b><small>{dateLabel(a.happenedAt)}</small></div></div>):<div className="admin-empty-illustration"><span><Clock3 size={20}/></span><b>No recent activity</b><small>New orders, customer signups and catalog additions will appear here.</small></div>) : renderAnalyticsStatus()}</article>          <article className="admin-panel admin-enhancement-card admin-quick-actions"><div className="admin-panel-heading"><div><p className="admin-eyebrow">SHORTCUTS</p><h3>Quick actions</h3></div></div><button onClick={()=>void openAddProduct()}><Plus size={15}/> Add product</button><button onClick={()=>setActiveView('orders')}><ShoppingBag size={15}/> View orders</button><button onClick={()=>setActiveView('stock')}><Boxes size={15}/> Manage inventory</button><button onClick={()=>document.getElementById("admin-reports")?.scrollIntoView({behavior:"smooth",block:"center"})}><Download size={15}/> Export reports</button><button onClick={()=>{setActiveView('categories');void loadProductCategories();}}><Plus size={15}/> Manage categories</button></article>          <article id="admin-reports" className="admin-panel admin-enhancement-card"><div className="admin-panel-heading"><div><p className="admin-eyebrow">REPORTS</p><h3>Export data</h3></div><Download size={16}/></div><div className="admin-report-list">{['Sales','Orders','Inventory','Product performance'].map(t=><div key={t}><span>{t}</span><button onClick={()=>exportReport(t,'csv')} aria-label={'Export '+t+' CSV'}>CSV</button><button onClick={()=>exportReport(t,'pdf')} aria-label={'Print '+t+' PDF'}>PDF</button></div>)}</div><small className="admin-muted">PDF opens the print dialog;
 choose Save as PDF.</small></article>        </section>      </div>}      {activeView === 'categories' && <CategoriesManagement categories={productCategories} products={products} loading={categoriesLoading} refresh={() => void loadProductCategories()} onCategoriesChanged={(next) => { setProductCategories(next); setProducts((items) => items.map((product) => { const category = next.find((item) => item.id === Number(product.categoryId)); return category ? { ...product, category: category.name, categorySlug: category.slug } : product; })); }}/>}      {activeView === 'promos' && <PromoCodesManagement/>}      {activeView === 'orders' && <section className="admin-view-enter admin-orders-page">
  <header className="admin-orders-heading"><div><p className="admin-eyebrow admin-eyebrow-accent"><ShoppingBag size={13}/> ORDER CONTROL</p><h1>Orders <em>Management</em></h1><p>Review incoming orders, track fulfilment and keep every customer update in sync.</p><div className="admin-products-inline-counts"><span><b>{orderStats.total}</b> orders</span><i/><span><b>{orderStats.pending}</b> new / pending</span></div></div><div className="admin-orders-header-actions"><button type="button" className="admin-order-refresh" onClick={()=>void loadDashboard()} disabled={loading}><RefreshCw size={14} className={loading?'animate-spin':''}/> Refresh</button><button type="button" className="admin-add-product" onClick={exportOrdersCsv}><Download size={14}/> Export filtered CSV</button></div></header>
  <div className="admin-order-stat-grid" aria-label="Order status statistics">{[{label:'Total orders',value:orderStats.total,tone:'total',icon:ShoppingBag},{label:'Pending',value:orderStats.pending,tone:'pending',icon:Clock3},{label:'Processing',value:orderStats.processing,tone:'processing',icon:Package},{label:'Shipped',value:orderStats.shipped,tone:'shipped',icon:ArrowUpRight},{label:'Delivered',value:orderStats.delivered,tone:'delivered',icon:Check},{label:'Cancelled',value:orderStats.cancelled,tone:'cancelled',icon:CircleAlert}].map(({label,value,tone,icon:Icon})=><article className={'admin-order-stat stat-'+tone} key={label}><span><Icon size={16}/></span><small>{label}</small><b>{value}</b></article>)}</div>
  <section className="admin-orders-toolbar admin-panel"><div className="admin-orders-toolbar-top"><label className="admin-products-search"><Search size={16}/><input value={orderQuery} onChange={e=>{setOrderQuery(e.target.value);setOrderPage(1);}} placeholder="Search order, customer or email" aria-label="Search by order number or customer"/></label><button type="button" className="admin-clear-filters" onClick={clearOrderFilters}><FilterX size={14}/> Clear filters</button></div><div className="admin-orders-filter-grid"><label className="admin-products-control"><span>Order status</span><select value={orderFilter} onChange={e=>{setOrderFilter(e.target.value);setOrderPage(1);}} aria-label="Filter orders by status"><option value="all">All statuses</option>{ORDER_STATUSES.map(s=><option value={s} key={s}>{orderStatusLabel(s)}</option>)}</select><ChevronDown size={13}/></label><label className="admin-products-control"><span>From date</span><input type="date" value={orderFrom} onChange={e=>{setOrderFrom(e.target.value);setOrderPage(1);}} aria-label="Filter orders from date"/></label><label className="admin-products-control"><span>To date</span><input type="date" value={orderTo} onChange={e=>{setOrderTo(e.target.value);setOrderPage(1);}} aria-label="Filter orders to date"/></label><label className="admin-products-control"><span>Minimum · MAD</span><input type="number" min="0" value={orderMin} onChange={e=>{setOrderMin(e.target.value);setOrderPage(1);}} aria-label="Minimum order amount"/></label><label className="admin-products-control"><span>Maximum · MAD</span><input type="number" min="0" value={orderMax} onChange={e=>{setOrderMax(e.target.value);setOrderPage(1);}} aria-label="Maximum order amount"/></label><label className="admin-products-control"><span>Sort orders</span><select value={orderSort} onChange={e=>{setOrderSort(e.target.value);setOrderPage(1);}} aria-label="Sort orders"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="amount-high">Highest amount</option><option value="amount-low">Lowest amount</option></select><ChevronDown size={13}/></label></div></section>
  <section className="admin-panel admin-orders-list-panel"><div className="admin-orders-resultbar"><div><p className="admin-eyebrow">ORDER DESK</p><h2>Order queue <span>{filteredOrders.length} results</span></h2></div><label>Show <select value={ordersPerPage} onChange={e=>{setOrdersPerPage(Number(e.target.value));setOrderPage(1);}} aria-label="Orders per page">{[10,20,50].map(n=><option key={n} value={n}>{n}</option>)}</select> per page</label></div>
  {loading&&!orders.length?<div className="admin-order-skeleton-grid">{Array.from({length:4},(_,i)=><div key={i}><i/><b/><span/></div>)}</div>:filteredOrders.length?<><div className="admin-orders-table-wrap"><table className="admin-orders-table admin-orders-premium-table"><thead><tr><th>Order reference</th><th>Customer</th><th>Date placed</th><th>Items</th><th>Payment</th><th>Status</th><th>Total</th><th/></tr></thead><tbody>{paginatedOrders.map(order=><tr key={order.id}><td><button className="admin-order-number" onClick={()=>void openOrder(order)}>{order.orderNumber}</button></td><td><span className="admin-customer-cell">{order.customerName}<small>{order.customerEmail}</small></span></td><td className="admin-date-cell">{dateLabel(order.placedAt)}</td><td>{order.itemCount??'—'}</td><td><span className="admin-payment-chip">{order.paymentMethod||'—'}</span></td><td>{renderStatusControl(order)}</td><td className="admin-order-total">{money(order.total)} MAD</td><td><button className="admin-row-open" onClick={()=>void openOrder(order)} aria-label={'View '+order.orderNumber+' details'}><ArrowUpRight size={16}/></button></td></tr>)}</tbody></table></div><div className="admin-order-cards">{paginatedOrders.map(order=><article className="admin-order-card admin-premium-order-card" key={order.id}><header><div><button className="admin-order-number" onClick={()=>void openOrder(order)}>{order.orderNumber}</button><small>{dateLabel(order.placedAt)}</small></div><button className="admin-row-open" onClick={()=>void openOrder(order)} aria-label={'View '+order.orderNumber}><ArrowUpRight size={16}/></button></header><div className="admin-order-card-customer"><span className="admin-avatar">{order.customerName.slice(0,1).toUpperCase()}</span><span><b>{order.customerName}</b><small>{order.customerEmail}</small></span></div><div className="admin-order-mobile-facts"><span>{order.itemCount??'—'} items</span><span>{order.paymentMethod||'Payment —'}</span></div><div className="admin-order-card-bottom"><div><small>ORDER TOTAL</small><b>{money(order.total)} MAD</b></div>{renderStatusControl(order)}</div></article>)}</div><nav className="admin-order-pagination" aria-label="Order pagination"><span>Showing <b>{(visibleOrderPage-1)*ordersPerPage+1}–{Math.min(visibleOrderPage*ordersPerPage,filteredOrders.length)}</b> of <b>{filteredOrders.length}</b></span><div><button type="button" onClick={()=>setOrderPage(p=>Math.max(1,p-1))} disabled={visibleOrderPage===1} aria-label="Previous order page"><ArrowLeft size={14}/></button><span>Page <b>{visibleOrderPage}</b> of {orderPageCount}</span><button type="button" onClick={()=>setOrderPage(p=>Math.min(orderPageCount,p+1))} disabled={visibleOrderPage===orderPageCount} aria-label="Next order page"><ArrowUpRight size={14}/></button></div></nav></>:<div className="admin-empty-illustration"><span><ShoppingBag size={20}/></span><b>{orders.length?'No orders match these filters':'No available order history'}</b><small>{orders.length?'Adjust the search or filter range to see the matching orders.':'Orders will appear here when customers complete checkout.'}</small>{orders.length>0&&<button type="button" onClick={clearOrderFilters}>Clear filters <ArrowUpRight size={13}/></button>}</div>}</section>
</section>}      {activeView === 'stock' && <InventoryManagement products={products} categories={categories} loading={loading} refresh={()=>void loadDashboard()} dateLabel={dateLabel} money={money} onChanged={(updated,_movement)=>{setProducts(list=>list.map(p=>String(p.id)===String(updated.id)?{...p,stock:Number(updated.stock),stockBySize:updated.stockBySize||p.stockBySize,updatedAt:updated.updatedAt||p.updatedAt}:p));setNotice({kind:'success',text:'Stock updated and recorded in movement history.'});}}/>}{activeView === 'inventory' && <section className="admin-view-enter admin-products-page">
  <header className="admin-products-heading"><div><p className="admin-eyebrow admin-eyebrow-accent"><Tags size={13}/> CATALOG CONTROL</p><h1>Products <em>Management</em></h1><p>Curate your collection, keep stock accurate, and manage every VYRO piece.</p><div className="admin-products-inline-counts"><span><b>{productStats.total}</b> total products</span><i/><span><b>{productStats.active}</b> currently available</span><i/><span><b>{productStats.low}</b> low stock</span></div></div><button type="button" className="admin-add-product admin-products-add" onClick={() => void openAddProduct()}><Plus size={16}/> Add new product <ArrowUpRight size={14}/></button></header>
  <section className="admin-products-stats" aria-label="Product statistics"><article className="admin-product-stat stat-total"><span className="admin-product-stat-icon"><Package size={17}/></span><small>Total products</small><b>{productStats.total}</b><i>Full catalog</i></article><article className="admin-product-stat stat-active"><span className="admin-product-stat-icon"><Check size={17}/></span><small>Active products</small><b>{productStats.active}</b><i>With available stock</i></article><article className="admin-product-stat stat-low"><span className="admin-product-stat-icon"><TriangleAlert size={17}/></span><small>Low stock</small><b>{productStats.low}</b><i>1–5 units remaining</i></article><article className="admin-product-stat stat-empty"><span className="admin-product-stat-icon"><Boxes size={17}/></span><small>Out of stock</small><b>{productStats.soldOut}</b><i>Restock to sell</i></article></section>
  <section className="admin-products-toolbar admin-panel" aria-label="Search and filter products"><div className="admin-products-toolbar-top"><label className="admin-products-search"><Search size={16}/><input value={stockQuery} onChange={(event) => {setStockQuery(event.target.value);setProductPage(1);}} placeholder="Search product name or category" aria-label="Search product name or category"/></label><button type="button" className="admin-clear-filters" onClick={clearProductFilters}><FilterX size={14}/> Clear filters</button></div><div className="admin-products-filter-grid"><label className="admin-products-control"><span>Category</span><select value={categoryFilter} onChange={(event) => {setCategoryFilter(event.target.value);setProductPage(1);}} aria-label="Filter by category"><option value="all">All categories</option>{categories.map((category) => <option key={category} value={category}>{category}</option>)}</select><ChevronDown size={13}/></label><label className="admin-products-control"><span>Availability</span><select value={availabilityFilter} onChange={(event) => {setAvailabilityFilter(event.target.value);setProductPage(1);}} aria-label="Filter by availability"><option value="all">All products</option><option value="available">In stock</option><option value="unavailable">Out of stock</option></select><ChevronDown size={13}/></label><label className="admin-products-control"><span>Stock status</span><select value={stockFilter} onChange={(event) => {setStockFilter(event.target.value);setProductPage(1);}} aria-label="Filter by stock status"><option value="all">Any stock</option><option value="healthy">Healthy · 6+</option><option value="low">Low · 1–5</option><option value="sold-out">Sold out</option></select><ChevronDown size={13}/></label><div className="admin-products-price"><span>Price range · MAD</span><div><input type="number" min="0" step="1" value={priceMin} onChange={(event) => {setPriceMin(event.target.value);setProductPage(1);}} placeholder="Min" aria-label="Minimum product price"/><b>—</b><input type="number" min="0" step="1" value={priceMax} onChange={(event) => {setPriceMax(event.target.value);setProductPage(1);}} placeholder="Max" aria-label="Maximum product price"/></div></div><label className="admin-products-control"><span>Sort by</span><select value={productSort} onChange={(event) => {setProductSort(event.target.value);setProductPage(1);}} aria-label="Sort products"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="price-low">Price · low to high</option><option value="price-high">Price · high to low</option><option value="name">Name · A to Z</option></select><ChevronDown size={13}/></label></div></section>
  <div className="admin-products-resultbar"><div><p className="admin-eyebrow">THE COLLECTION</p><h2>Store catalog <span>{filteredProducts.length} of {products.length}</span></h2></div><label>Show <select value={productsPerPage} onChange={(event) => {setProductsPerPage(Number(event.target.value));setProductPage(1);}} aria-label="Products per page"><option value={8}>8</option><option value={12}>12</option><option value={24}>24</option></select> per page</label></div>
  {loading && !products.length ? <div className="admin-products-grid" aria-label="Loading products">{Array.from({length:4},(_,i)=><div className="admin-product-skeleton" key={i}><span/><div><i/><i/><b/></div></div>)}</div> : paginatedProducts.length ? <div className="admin-products-grid">{paginatedProducts.map(renderProductCard)}</div> : products.length ? <div className="admin-product-empty"><span><Search size={22}/></span><b>No pieces match these filters</b><p>Try broadening your search or clear the selected filters to see your catalog.</p><button type="button" onClick={clearProductFilters}>Clear all filters</button></div> : <div className="admin-product-empty"><span><Package size={22}/></span><b>Your catalog is ready for its first piece</b><p>Add a product to start building your VYRO collection.</p><button type="button" onClick={() => void openAddProduct()}><Plus size={14}/> Add your first product</button></div>}
  {filteredProducts.length > 0 && <nav className="admin-product-pagination" aria-label="Product pagination"><span>Showing <b>{(visibleProductPage-1)*productsPerPage+1}–{Math.min(visibleProductPage*productsPerPage,filteredProducts.length)}</b> of <b>{filteredProducts.length}</b> products</span><div><button type="button" aria-label="Previous page" onClick={() => setProductPage((page) => Math.max(1, page-1))} disabled={visibleProductPage===1}><ChevronLeftIcon size={15}/></button><span>Page <b>{visibleProductPage}</b> of <b>{pageCount}</b></span><button type="button" aria-label="Next page" onClick={() => setProductPage((page) => Math.min(pageCount, page+1))} disabled={visibleProductPage===pageCount}><ChevronRightIcon size={15}/></button></div></nav>}
</section>}      <footer className="admin-footer"><span>VYRO ADMIN <i /> PRIVATE WORKSPACE</span><span><ShieldCheck size={13} /> Store data is protected by server-side admin access.</span></footer>    </main>  </div>  {pendingOrderStatus&&<div className="admin-modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setPendingOrderStatus(null);}}><section className="admin-modal admin-order-confirm-modal admin-panel" role="alertdialog" aria-modal="true" aria-labelledby="order-status-confirm-title"><header className="admin-modal-header"><div><p className="admin-eyebrow admin-eyebrow-accent">ORDER STATUS</p><h2 id="order-status-confirm-title">Confirm order update</h2></div><button type="button" className="admin-icon-button" onClick={()=>setPendingOrderStatus(null)} aria-label="Cancel status update"><X size={16}/></button></header><p className="admin-delete-copy">Update <strong>{pendingOrderStatus.order.orderNumber}</strong> from <strong>{orderStatusLabel(pendingOrderStatus.order.status)}</strong> to <strong>{orderStatusLabel(pendingOrderStatus.status)}</strong>?</p><footer className="admin-delete-footer"><button className="admin-form-cancel" type="button" onClick={()=>setPendingOrderStatus(null)}>Keep current status</button><button className="admin-add-product" type="button" onClick={()=>void confirmOrderStatus()}><Check size={14}/> Confirm update</button></footer></section></div>}  {detailLoading && <div className="admin-modal-backdrop" role="status"><div className="admin-modal admin-panel">Loading order…</div></div>}  {productDetails && <div className="admin-modal-backdrop" onMouseDown={(event)=>{if(event.target===event.currentTarget)setProductDetails(null);}}><section className="admin-modal admin-product-detail admin-panel" role="dialog" aria-modal="true" aria-labelledby="product-detail-title"><header className="admin-modal-header"><div><p className="admin-eyebrow admin-eyebrow-accent">VYRO CATALOG · PRODUCT DETAILS</p><h2 id="product-detail-title">{productDetails.name}</h2></div><button type="button" className="admin-icon-button" onClick={()=>setProductDetails(null)} aria-label="Close product details"><X size={17}/></button></header><div className="admin-product-detail-body"><div className="admin-product-detail-image">{productDetails.image?<img src={productDetails.image} alt={productDetails.name}/>:<span>{productDetails.name.slice(0,1).toUpperCase()}</span>}</div><div className="admin-product-detail-info"><span className="admin-product-category">{productDetails.category}</span><strong className="admin-product-detail-price">{money(productDetails.priceValue)} MAD</strong><span className={`admin-product-status stock-${stockKind(productDetails.stock)}`}>{productDetails.stock===0?'Out of stock':productDetails.stock<=5?'Low stock':'In stock'}</span><p>{productDetails.description||'No description added for this product.'}</p><div className="admin-product-detail-facts"><span>Available units <b>{productDetails.stock}</b></span><span>Materials <b>{productDetails.materials||'—'}</b></span><span>Collection <b>{productDetails.isNew?'New arrival':'VYRO catalog'}</b></span>{productDetails.createdAt&&<span>Created <b>{dateLabel(productDetails.createdAt)}</b></span>}{productDetails.updatedAt&&<span>Last updated <b>{dateLabel(productDetails.updatedAt)}</b></span>}</div><div className="admin-product-detail-options"><section><b>Sizes</b><div>{productDetails.sizes?.length?productDetails.sizes.map(size=><span key={size}>{size}</span>):<small>No sizes listed</small>}</div></section><section><b>Colors</b><div>{productDetails.colors?.length?productDetails.colors.map((color,index)=><span className="admin-product-color-chip" key={typeof color==='string'?color:index}><i style={{backgroundColor:typeof color==='string'?'#27272A':color.hex||'#27272A'}}/>{typeof color==='string'?color:color.name}</span>):<small>No color options</small>}</div></section></div></div></div><footer className="admin-product-detail-footer"><button type="button" className="admin-form-cancel" onClick={()=>setProductDetails(null)}>Back to products</button><button type="button" className="admin-add-product" onClick={(event)=>{const product=productDetails;setProductDetails(null);openEditProduct(product,event.currentTarget);}}><Pencil size={14}/> Edit product</button></footer></section></div>}{productToDelete && <div className="admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeDeleteProduct();
 }}><section ref={deleteDialogRef} tabIndex={-1} className="admin-modal admin-delete-modal admin-panel" role="alertdialog" aria-modal="true" aria-labelledby="delete-product-title" aria-describedby="delete-product-description"><header className="admin-modal-header"><div><p className="admin-eyebrow admin-eyebrow-accent">REMOVE FROM STORE</p><h2 id="delete-product-title">Delete this product?</h2></div><button ref={deleteDialogCloseRef} type="button" className="admin-icon-button" onClick={closeDeleteProduct} disabled={deletingProduct} aria-label="Close delete confirmation"><X size={17} /></button></header><p id="delete-product-description" className="admin-delete-copy"><strong>{productToDelete.name}</strong> will be removed from the storefront and inventory. This action cannot be undone.</p>{deleteProductError && <p className="admin-delete-error" role="alert"><CircleAlert size={15} />{deleteProductError}</p>}<footer className="admin-delete-footer"><button type="button" className="admin-form-cancel" onClick={closeDeleteProduct} disabled={deletingProduct}>Keep product</button><button type="button" className="admin-delete-confirm" onClick={() => void confirmDeleteProduct()} disabled={deletingProduct}>{deletingProduct ? <><RefreshCw size={14} className="animate-spin" /> Deleting…</> : <><Trash2 size={14} /> Delete product</>}</button></footer></section></div>}  {addProductOpen && <div className="admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeAddProduct();
 }}><section ref={productDialogRef} tabIndex={-1} className="admin-modal admin-product-modal admin-panel" role="dialog" aria-modal="true" aria-labelledby="new-product-title" aria-describedby="new-product-copy">    <header className="admin-modal-header"><div><p className="admin-eyebrow admin-eyebrow-accent">CATALOG STUDIO · {editingProduct ? 'EDIT PIECE' : 'NEW PIECE'}</p><h2 id="new-product-title">{editingProduct ? 'Edit product' : 'Add product'}</h2><p id="new-product-copy" className="admin-modal-intro">{editingProduct ? 'Update the product details shown in your VYRO storefront.' : 'Add a new item to your VYRO storefront and set its available stock.'}</p></div><button ref={productDialogCloseRef} type="button" className="admin-icon-button" onClick={closeAddProduct} disabled={creatingProduct} aria-label="Close product form"><X size={17} /></button></header>    <form className="admin-product-form" onSubmit={(event) => void submitNewProduct(event)} noValidate>      <div className="admin-product-form-grid">        <label className="admin-form-field">Product name<input id="new-product-name" className={`admin-form-input ${newProductErrors.name ? 'has-error' : ''}`} value={newProduct.name} maxLength={150} onChange={(event) => { setNewProduct((current) => ({ ...current, name: event.target.value }));
 setNewProductErrors((current) => ({ ...current, name: undefined }));
 }} placeholder="e.g. VYRO Shadow Bomber" aria-invalid={!!newProductErrors.name} aria-describedby={newProductErrors.name ? 'new-product-name-error' : undefined} />{newProductErrors.name && <span id="new-product-name-error" className="admin-form-error">{newProductErrors.name}</span>}</label>        <label className="admin-form-field">Category<select id="new-product-category" className={`admin-form-input ${newProductErrors.categoryId || newProductErrors.categories ? 'has-error' : ''}`} value={newProduct.categoryId} disabled={categoriesLoading || !productCategories.length} onChange={(event) => { setNewProduct((current) => ({ ...current, categoryId: event.target.value }));
 setNewProductErrors((current) => ({ ...current, categoryId: undefined }));
 }} aria-invalid={!!newProductErrors.categoryId || !!newProductErrors.categories} aria-describedby={[newProductErrors.categoryId ? 'new-product-category-error' : '', newProductErrors.categories ? 'new-product-categories-error' : ''].filter(Boolean).join(' ') || undefined}><option value="">{categoriesLoading ? 'Loading store categories…' : productCategories.length ? 'Choose a category' : 'No categories available'}</option>{productCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>{newProductErrors.categoryId && <span id="new-product-category-error" className="admin-form-error">{newProductErrors.categoryId}</span>}{newProductErrors.categories && <span id="new-product-categories-error" className="admin-form-error">{newProductErrors.categories} <button type="button" className="admin-form-retry" onClick={() => void loadProductCategories()} disabled={categoriesLoading}>{categoriesLoading ? 'Loading…' : 'Retry'}</button></span>}</label>        <label className="admin-form-field">Price <span className="admin-field-suffix">MAD</span><input id="new-product-price" className={`admin-form-input ${newProductErrors.priceValue ? 'has-error' : ''}`} type="number" min="1" step="1" inputMode="numeric" value={newProduct.priceValue} onChange={(event) => { setNewProduct((current) => ({ ...current, priceValue: event.target.value }));
 setNewProductErrors((current) => ({ ...current, priceValue: undefined }));
 }} placeholder="0" aria-invalid={!!newProductErrors.priceValue} aria-describedby={newProductErrors.priceValue ? 'new-product-price-error' : undefined} />{newProductErrors.priceValue && <span id="new-product-price-error" className="admin-form-error">{newProductErrors.priceValue}</span>}</label>        <label className="admin-form-field">Materials <span className="admin-field-optional">Optional</span><input className="admin-form-input" value={newProduct.materials} onChange={(event) => setNewProduct((current) => ({ ...current, materials: event.target.value }))} placeholder="e.g. Cotton fleece" /></label>        <label className="admin-form-field admin-form-full">Description <span className="admin-field-optional">Optional</span><textarea className="admin-form-input admin-form-textarea" maxLength={2000} value={newProduct.description} onChange={(event) => setNewProduct((current) => ({ ...current, description: event.target.value }))} placeholder="Describe the fit, details, and feel of this piece." /></label>        <div className="admin-form-field admin-form-full"><label htmlFor="new-product-sizes">Sizes <span className="admin-field-optional">Optional · comma-separated</span></label><input id="new-product-sizes" className={`admin-form-input ${newProductErrors.sizeList ? 'has-error' : ''}`} value={newProduct.sizeList} onChange={(event) => { setNewProduct((current) => ({ ...current, sizeList: event.target.value }));
 setNewProductErrors((current) => ({ ...current, sizeList: undefined }));
 }} placeholder="S, M, L, XL" aria-invalid={!!newProductErrors.sizeList} aria-describedby={newProductErrors.sizeList ? 'new-product-sizes-error' : 'new-product-sizes-hint'} /><span id="new-product-sizes-hint" className="admin-form-hint">Leave blank for a one-size item with a single total stock quantity.</span>{newProductErrors.sizeList && <span id="new-product-sizes-error" className="admin-form-error">{newProductErrors.sizeList}</span>}</div>        <label className="admin-form-field admin-form-full">Available colors <span className="admin-field-optional">Optional · comma-separated</span><input className="admin-form-input" value={newProduct.colorList} onChange={(event) => setNewProduct((current) => ({ ...current, colorList: event.target.value }))} placeholder="Black, Crimson" /><span className="admin-form-hint">Existing swatches are preserved when their names stay the same.</span></label>
      </div>      <section className="admin-form-stock" aria-labelledby="new-product-stock-title"><div className="admin-form-stock-heading"><div><p className="admin-eyebrow">INVENTORY SETUP</p><h3 id="new-product-stock-title">Starting stock</h3></div><span className="admin-count-chip" aria-live="polite" aria-atomic="true">{newProductSizeNames.length ? `${newProductStockTotal} total units` : 'One size'}</span></div>{newProductSizeNames.length ? <div className="admin-new-size-grid">{newProductSizeNames.map((size, index) => <label key={`${size}-${index}`}>{size}<input type="number" min="0" step="1" inputMode="numeric" value={newProduct.sizeStocks[size] ?? '0'} onChange={(event) => { setNewProduct((current) => ({ ...current, sizeStocks: { ...current.sizeStocks, [size]: event.target.value } }));
 setNewProductErrors((current) => ({ ...current, stock: undefined }));
 }} aria-label={`Starting quantity for size ${size}`} aria-invalid={!!newProductErrors.stock} aria-describedby={newProductErrors.stock ? 'new-product-stock-error' : undefined} /></label>)}</div> : <label className="admin-form-field admin-total-stock-field">Total units<input id="new-product-total-stock" className={`admin-form-input ${newProductErrors.stock ? 'has-error' : ''}`} type="number" min="0" step="1" inputMode="numeric" value={newProduct.totalStock} onChange={(event) => { setNewProduct((current) => ({ ...current, totalStock: event.target.value }));
 setNewProductErrors((current) => ({ ...current, stock: undefined }));
 }} aria-invalid={!!newProductErrors.stock} aria-describedby={newProductErrors.stock ? 'new-product-stock-error' : undefined} /></label>}{newProductErrors.stock && <p id="new-product-stock-error" className="admin-form-error">{newProductErrors.stock}</p>}<p className="admin-form-hint">Zero is allowed. The total is calculated from the size quantities.</p><p className="admin-form-hint">Availability follows stock: zero units marks this product out of stock.</p></section>      <section className="admin-form-photo" aria-labelledby="new-product-photo-title"><div><p className="admin-eyebrow">PRODUCT PHOTOGRAPHY</p><h3 id="new-product-photo-title">Main photo <span>{editingProduct ? 'Optional · JPG, PNG, or WebP · up to 8 MB' : 'Required · JPG, PNG, or WebP · up to 8 MB'}</span></h3></div><input id="new-product-photo" ref={productImageInputRef} className="admin-file-input" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose a product photo" aria-invalid={!!newProductErrors.photo} aria-describedby={newProductErrors.photo ? 'new-product-photo-error' : undefined} onChange={(event) => chooseProductPhoto(event.target.files?.[0])} />{(newProductPreview || editingProduct?.image) ? <div className="admin-photo-preview"><img src={newProductPreview || editingProduct?.image} alt={`${newProductPreview ? 'Preview' : 'Current photo'} of ${newProduct.name || 'product'}`} /><div><b>{newProductFile?.name || 'Current product photo'}</b><small>{newProductFile ? `${(newProductFile.size / (1024 * 1024)).toFixed(2)} MB` : 'Keep this photo or replace it below.'}</small><div className="admin-photo-actions"><label htmlFor="new-product-photo" className="admin-photo-action">Replace photo</label>{newProductPreview && <button type="button" className="admin-photo-action remove" onClick={() => { setNewProductFile(null);
 setNewProductPreview('');
 setNewProductErrors((current) => ({ ...current, photo: undefined }));
 if (productImageInputRef.current) productImageInputRef.current.value = '';
 }}>Remove</button>}</div></div></div> : <label htmlFor="new-product-photo" className={`admin-photo-drop ${newProductErrors.photo ? 'has-error' : ''}`}><span className="admin-photo-icon"><ImagePlus size={20} /></span><span><b>Choose a product photo</b><small>Click to browse · keep the image under 8 MB</small></span></label>}{newProductErrors.photo && <p id="new-product-photo-error" className="admin-form-error">{newProductErrors.photo}</p>}</section>      <label className="admin-new-toggle"><input type="checkbox" checked={newProduct.isNew} onChange={(event) => setNewProduct((current) => ({ ...current, isNew: event.target.checked }))} /><span className="admin-toggle-mark"><Check size={12} /></span><span><b>Mark as a new arrival</b><small>Show the new label on the storefront.</small></span><Sparkles size={16} /></label>      {newProductSubmitError && <p className="admin-form-submit-error" role="alert"><CircleAlert size={15} />{newProductSubmitError}</p>}      <footer className="admin-product-form-footer"><button type="button" className="admin-form-cancel" onClick={closeAddProduct} disabled={creatingProduct}>Cancel</button><button type="submit" className="admin-add-product admin-create-submit" disabled={creatingProduct || categoriesLoading || !productCategories.length}>{creatingProduct ? <><RefreshCw size={15} className="animate-spin" /> Saving…</> : editingProduct ? <><Check size={15} /> Save changes</> : <><Plus size={15} /> Create product</>}</button></footer>    </form>  </section></div>}  {detail && <div className="admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetail(null);
 }}><section ref={orderDialogRef} tabIndex={-1} className="admin-modal admin-panel" role="dialog" aria-modal="true" aria-labelledby="order-detail-title"><header className="admin-modal-header"><div><p className="admin-eyebrow admin-eyebrow-accent">ORDER DETAILS</p><h2 id="order-detail-title">{detail.orderNumber}</h2></div><button ref={dialogCloseRef} className="admin-icon-button" onClick={() => setDetail(null)} aria-label="Close order details"><X size={17} /></button></header><div className="admin-detail-customer"><span className="admin-avatar">{detail.customerName.slice(0, 1).toUpperCase()}</span><div><b>{detail.customerName}</b><span>{detail.customerEmail} · {detail.phone}</span><span>{detail.address}, {detail.city} {detail.postalCode}</span></div></div><section className="admin-order-timeline"><p className="admin-eyebrow">ORDER TIMELINE</p><div><i/><span><b>Order placed</b><small>{dateLabel(detail.placedAt)}</small></span></div></section><div className="admin-detail-items"><p className="admin-eyebrow">ITEMS</p>{detail.items.map((item, index) => <div key={`${item.productId}-${index}`}><span><b>{item.name}</b><small>{[item.size, item.color].filter(Boolean).join(' · ')} · Qty {item.quantity}</small></span><strong>{money(item.lineTotal)} MAD</strong></div>)}</div><div className="admin-detail-totals"><span>Subtotal <b>{money(detail.subtotal)} MAD</b></span><span>Delivery <b>{money(detail.shipping)} MAD</b></span><span>Total <b>{money(detail.total)} MAD</b></span></div><div className="admin-detail-foot"><span>Placed {dateLabel(detail.placedAt)} · {detail.paymentMethod}</span><button type="button" className="admin-order-print-button" onClick={()=>printOrderInvoice(detail)}><Download size={13}/> Print / PDF</button><span className={`admin-status status-${detail.status}`}>{orderStatusLabel(detail.status)}</span></div></section></div>}  </div></AdminLocalized>;
};
