import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CalendarClock, Check, CircleAlert, Eye, EyeOff, Package, RefreshCw, Save } from 'lucide-react';
import { adminApi } from '../lib/adminApi';
import './DropCampaignManagement.css';

type Locale = 'en' | 'fr' | 'ar';
type Campaign = {
  enabled: boolean;
  kicker: string;
  title: string;
  subtitle: string;
  countdownEnabled: boolean;
  targetAt: string;
  productIds: string[];
};
type CampaignProduct = { id: string; name: string; category: string; image?: string; priceValue: number; stock: number };

const COPY = {
  en: {
    eyebrow: 'STOREFRONT CONTROL', title: 'Drop Campaign', intro: 'Manage the VYRO drop banner, launch countdown and real catalog pieces.',
    visible: 'Show campaign banner', visibleHint: 'When turned off, the drop banner and selected pieces are hidden from the storefront.',
    kicker: 'Eyebrow / campaign label', heading: 'Campaign title', subtitle: 'Supporting text',
    countdown: 'Show countdown', countdownHint: 'The countdown appears only before the selected launch time.',
    date: 'Drop date and time', products: 'Products in this drop', productsHint: 'Choose products from your catalog. Store prices and stock remain the source of truth.', selectAtLeastOne: 'Select at least one catalog product before enabling this campaign.',
    noProducts: 'No catalog products are available.', productError: 'Could not load catalog products.', selected: 'selected',
    stock: 'units', soldOut: 'Sold out', available: 'Available', preview: 'Storefront preview', previewProducts: 'Selected drop products', launch: 'Launch',
    save: 'Save campaign', saving: 'Saving…', retry: 'Retry', loading: 'Loading campaign settings…', saved: 'Campaign settings saved.', fallback: 'Something went wrong. Please try again.',
  },
  fr: {
    eyebrow: 'CONTRÔLE DE LA BOUTIQUE', title: 'Campagne Drop', intro: 'Gérez la bannière du drop VYRO, le compte à rebours et les vrais produits du catalogue.',
    visible: 'Afficher la bannière', visibleHint: 'Désactivée, la bannière et les produits sélectionnés seront masqués.',
    kicker: 'Petit titre de campagne', heading: 'Titre de la campagne', subtitle: 'Texte complémentaire',
    countdown: 'Afficher le compte à rebours', countdownHint: 'Le compte à rebours apparaît uniquement avant la date de lancement.',
    date: 'Date et heure du drop', products: 'Produits du drop', productsHint: 'Choisissez des produits du catalogue. Le prix et le stock du magasin restent la référence.', selectAtLeastOne: 'Sélectionnez au moins un produit du catalogue pour activer cette campagne.',
    noProducts: 'Aucun produit disponible dans le catalogue.', productError: 'Impossible de charger les produits.', selected: 'sélectionnés',
    stock: 'unités', soldOut: 'Épuisé', available: 'Disponible', preview: 'Aperçu boutique', previewProducts: 'Produits sélectionnés', launch: 'Lancement',
    save: 'Enregistrer', saving: 'Enregistrement…', retry: 'Réessayer', loading: 'Chargement des réglages…', saved: 'Réglages de campagne enregistrés.', fallback: 'Une erreur est survenue. Réessayez.',
  },
  ar: {
    eyebrow: 'التحكم فالمتجر', title: 'حملة الإطلاق', intro: 'تحكم فبانر VYRO والعد التنازلي والمنتوجات الحقيقية ديال الحملة.',
    visible: 'بيّن بانر الحملة', visibleHint: 'إلا طفيتيه، البانر والمنتوجات المختارة غادي يختافيو من المتجر.',
    kicker: 'العنوان الصغير ديال الحملة', heading: 'عنوان الحملة', subtitle: 'النص التوضيحي',
    countdown: 'بيّن العد التنازلي', countdownHint: 'العد كيبان غير قبل تاريخ الإطلاق اللي تختار.',
    date: 'تاريخ ووقت الإطلاق', products: 'منتوجات الـDrop', productsHint: 'اختار المنتوجات من الكاتالوغ. الثمن والمخزون كيبقاو تابعين لبيانات المتجر.', selectAtLeastOne: 'اختار منتوج واحد على الأقل من الكاتالوغ باش تفعّل هاد الحملة.',
    noProducts: 'ما كاين حتى منتوج فالكاتالوغ دابا.', productError: 'ما قدرناش نحمّلو المنتوجات.', selected: 'مختارين',
    stock: 'وحدات', soldOut: 'سالاو', available: 'متوفر', preview: 'معاينة فالمتجر', previewProducts: 'المنتوجات المختارة', launch: 'الإطلاق',
    save: 'حفظ الحملة', saving: 'كيتحفظ…', retry: 'عاود المحاولة', loading: 'كنحمّلو إعدادات الحملة…', saved: 'تحفظات إعدادات الحملة.', fallback: 'وقع مشكل. عاود المحاولة.',
  },
} as const;

function toDateTimeInput(value: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function fromDateTimeInput(value: string) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

function formatPrice(value: number, locale: Locale) {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar-MA' : locale === 'fr' ? 'fr-MA' : 'en-MA', { maximumFractionDigits: 0 }).format(value);
}

export default function DropCampaignManagement({ locale }: { locale: Locale }) {
  const copy = COPY[locale];
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [products, setProducts] = useState<CampaignProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [productsError, setProductsError] = useState('');
  const [productSelectionError, setProductSelectionError] = useState(false);
  const [notice, setNotice] = useState('');
  const [renderTime] = useState(() => Date.now());

  const fetchCampaign = useCallback(async () => {
    const result = await adminApi.dropCampaign();
    setCampaign({ ...result.campaign, productIds: Array.isArray(result.campaign.productIds) ? result.campaign.productIds.map(String) : [], targetAt: toDateTimeInput(result.campaign.targetAt) });
  }, []);

  const fetchProducts = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setProductsLoading(true);
      setProductsError('');
    }
    try {
      const result = await adminApi.products();
      setProducts((Array.isArray(result.products) ? result.products : []).map((product: Record<string, unknown>) => ({
        id: String(product.id), name: String(product.name || ''), category: String(product.category || ''),
        image: typeof product.image === 'string' ? product.image : undefined,
        priceValue: Number(product.priceValue || 0), stock: Number(product.stock),
      })));
    } catch {
      setProductsError(copy.productError);
    } finally {
      setProductsLoading(false);
    }
  }, [copy.productError]);

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setLoading(true);
      setError('');
    }
    const campaignResult = fetchCampaign().catch((loadError: unknown) => {
      setError(loadError instanceof Error ? loadError.message : copy.fallback);
    });
    const productResult = fetchProducts(showLoading);
    await Promise.all([campaignResult, productResult]);
    setLoading(false);
  }, [copy.fallback, fetchCampaign, fetchProducts]);

  useEffect(() => {
    let cancelled = false;
    const initialize = async () => {
      const campaignRequest = adminApi.dropCampaign().then((result) => {
        if (!cancelled) setCampaign({ ...result.campaign, productIds: Array.isArray(result.campaign.productIds) ? result.campaign.productIds.map(String) : [], targetAt: toDateTimeInput(result.campaign.targetAt) });
      }).catch((loadError: unknown) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : copy.fallback);
      });
      const productsRequest = adminApi.products().then((result) => {
        if (!cancelled) setProducts((Array.isArray(result.products) ? result.products : []).map((product: Record<string, unknown>) => ({
          id: String(product.id), name: String(product.name || ''), category: String(product.category || ''),
          image: typeof product.image === 'string' ? product.image : undefined,
          priceValue: Number(product.priceValue || 0), stock: Number(product.stock),
        })));
      }).catch(() => {
        if (!cancelled) setProductsError(copy.productError);
      }).finally(() => {
        if (!cancelled) setProductsLoading(false);
      });
      await Promise.all([campaignRequest, productsRequest]);
      if (!cancelled) setLoading(false);
    };
    void initialize();
    return () => { cancelled = true; };
  }, [copy.fallback, copy.productError]);

  const update = <K extends keyof Campaign>(key: K, value: Campaign[K]) => {
    setCampaign((current) => current ? { ...current, [key]: value } : current);
    setNotice('');
    setProductSelectionError(false);
  };

  const toggleProduct = (id: string) => {
    const selected = campaign?.productIds ?? [];
    update('productIds', selected.includes(id) ? selected.filter((productId) => productId !== id) : [...selected, id]);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!campaign || saving) return;
    if (campaign.enabled && campaign.productIds.length === 0) {
      setProductSelectionError(true);
      document.getElementById('drop-products-picker')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const result = await adminApi.saveDropCampaign({ ...campaign, targetAt: fromDateTimeInput(campaign.targetAt) });
      setCampaign({ ...result.campaign, productIds: Array.isArray(result.campaign.productIds) ? result.campaign.productIds.map(String) : [], targetAt: toDateTimeInput(result.campaign.targetAt) });
      setNotice(copy.saved);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : copy.fallback);
    } finally {
      setSaving(false);
    }
  };

  const selectedProducts = products.filter((product) => campaign?.productIds.includes(product.id));
  const futureLaunch = !!campaign?.targetAt && Number.isFinite(Date.parse(campaign.targetAt)) && Date.parse(campaign.targetAt) > renderTime;

  return (
    <section className="admin-view-enter drop-campaign-page" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <header className="drop-campaign-heading">
        <div className="drop-campaign-title-row">
          <span className="drop-campaign-icon"><CalendarClock size={20}/></span>
          <div><p className="admin-eyebrow admin-eyebrow-accent">{copy.eyebrow}</p><h1>{copy.title}</h1><p>{copy.intro}</p></div>
        </div>
        <span className={`drop-campaign-status ${campaign?.enabled ? 'is-live' : ''}`}>{campaign?.enabled ? <Eye size={14}/> : <EyeOff size={14}/>} {campaign?.enabled ? copy.visible : copy.visibleHint}</span>
      </header>

      {error && <div className="drop-campaign-message is-error" role="alert"><CircleAlert size={16}/><span>{error}</span>{!campaign && <button type="button" onClick={() => void load()}>{copy.retry}</button>}</div>}
      {notice && <div className="drop-campaign-message is-success" role="status"><Check size={16}/>{notice}</div>}

      {loading ? <div className="drop-campaign-loading" role="status"><RefreshCw size={17} className="animate-spin"/>{copy.loading}</div> : campaign && <div className="drop-campaign-layout">
        <form className="drop-campaign-form admin-panel" onSubmit={(event) => void save(event)}>
          <label className="drop-campaign-toggle"><input type="checkbox" checked={campaign.enabled} onChange={(event) => update('enabled', event.target.checked)}/><span><b>{copy.visible}</b><small>{copy.visibleHint}</small></span></label>
          <label className="drop-campaign-field"><span>{copy.kicker}</span><input maxLength={80} value={campaign.kicker} onChange={(event) => update('kicker', event.target.value)} required/></label>
          <label className="drop-campaign-field"><span>{copy.heading}</span><input maxLength={100} value={campaign.title} onChange={(event) => update('title', event.target.value)} required/></label>
          <label className="drop-campaign-field"><span>{copy.subtitle}</span><textarea maxLength={180} rows={3} value={campaign.subtitle} onChange={(event) => update('subtitle', event.target.value)} /></label>
          <fieldset id="drop-products-picker" className="drop-campaign-products">
            <legend>{copy.products} <small>{campaign.productIds.length} {copy.selected}</small></legend>
            <p>{copy.productsHint}</p>
            {productSelectionError && <p className="drop-campaign-product-required" role="alert">{copy.selectAtLeastOne}</p>}
            {productsError ? <div className="drop-campaign-product-error" role="alert">{productsError} <button type="button" onClick={() => void fetchProducts()}>{copy.retry}</button></div>
              : productsLoading ? <div className="drop-campaign-products-loading" role="status"><RefreshCw size={14} className="animate-spin"/>{copy.loading}</div>
                : products.length ? <div className="drop-campaign-product-list">{products.map((product) => <label className="drop-campaign-product-option" key={product.id}>
                  <input type="checkbox" checked={campaign.productIds.includes(product.id)} onChange={() => toggleProduct(product.id)}/>
                  {product.image ? <img src={product.image} alt="" loading="lazy"/> : <span className="drop-campaign-product-placeholder"><Package size={16}/></span>}
                  <span className="drop-campaign-product-copy"><b>{product.name}</b><small>{product.category} · {formatPrice(product.priceValue, locale)} MAD</small></span>
                  <span className={`drop-campaign-stock ${product.stock <= 0 ? 'is-empty' : ''}`}>{product.stock <= 0 ? copy.soldOut : `${product.stock} ${copy.stock}`}</span>
                </label>)}</div> : <div className="drop-campaign-products-loading">{copy.noProducts}</div>}
          </fieldset>
          <label className="drop-campaign-toggle"><input type="checkbox" checked={campaign.countdownEnabled} onChange={(event) => update('countdownEnabled', event.target.checked)}/><span><b>{copy.countdown}</b><small>{copy.countdownHint}</small></span></label>
          {campaign.countdownEnabled && <label className="drop-campaign-field"><span>{copy.date}</span><input type="datetime-local" min={toDateTimeInput(new Date(renderTime).toISOString())} value={campaign.targetAt} onChange={(event) => update('targetAt', event.target.value)} required/></label>}
          <button className="drop-campaign-save" type="submit" disabled={saving || productsLoading}><Save size={15}/>{saving ? copy.saving : copy.save}</button>
        </form>

        <aside className="drop-campaign-preview-wrap">
          <p className="admin-eyebrow">{copy.preview}</p>
          <div className="drop-campaign-preview">
            <span className="drop-campaign-preview-kicker"><i/> {campaign.kicker || '—'}</span>
            <h2>{campaign.title || '—'}</h2>
            {campaign.subtitle && <p>{campaign.subtitle}</p>}
            {campaign.countdownEnabled && futureLaunch && <small><CalendarClock size={13}/>{copy.launch}: {new Intl.DateTimeFormat(locale === 'ar' ? 'ar-MA' : locale === 'fr' ? 'fr-MA' : 'en-MA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(campaign.targetAt))}</small>}
            {selectedProducts.length > 0 && <div className="drop-campaign-preview-products"><b>{copy.previewProducts}</b>{selectedProducts.slice(0, 4).map((product) => <span key={product.id}>{product.name} · {formatPrice(product.priceValue, locale)} MAD</span>)}</div>}
          </div>
        </aside>
      </div>}
    </section>
  );
}
