import React, { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { BadgeCheck, CalendarDays, Check, CircleAlert, Hash, Plus, RefreshCw, Search, ShoppingBag, Tag, Trash2, Wallet, X, Pencil } from 'lucide-react';
import { adminApi, ApiError } from '../lib/adminApi';
import { useLocale } from '../context/locale';
import AdminLocalized from './AdminLocalized';

type Promo = {
  id: number;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  maxTotalUses: number | null;
  maxUsesPerCustomer: number | null;
  minOrderAmount: number;
  startsAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
  usageCount: number;
  totalDiscount: number;
  status: 'active' | 'scheduled' | 'expired' | 'inactive';
};
type PromoSummary = { total: number; active: number; totalUses: number; totalDiscounts: number };
type PromoForm = {
  code: string; discountType: 'percentage' | 'fixed'; discountValue: string;
  maxTotalUses: string; maxUsesPerCustomer: string; minOrderAmount: string;
  startsAt: string; expiresAt: string; isActive: boolean;
};
const emptyForm: PromoForm = { code: '', discountType: 'percentage', discountValue: '', maxTotalUses: '', maxUsesPerCustomer: '', minOrderAmount: '0', startsAt: '', expiresAt: '', isActive: true };
const dateInput = (value: string | null) => value ? String(value).slice(0, 10) : '';
const fetchPromoCodes = () => adminApi.promoCodes();

export default function PromoCodesManagement() {
  const { locale } = useLocale();
  const mad = (value: number) => new Intl.NumberFormat(locale === 'ar' ? 'ar-MA' : locale === 'en' ? 'en-MA' : 'fr-MA', { maximumFractionDigits: 0, numberingSystem: 'latn' }).format(value || 0);
  const [promos, setPromos] = useState<Promo[]>([]);
  const [summary, setSummary] = useState<PromoSummary>({ total: 0, active: 0, totalUses: 0, totalDiscounts: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(1);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Promo | null>(null);
  const [form, setForm] = useState<PromoForm>(emptyForm);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchPromoCodes();
      setPromos(data.promos || []);
      setSummary(data.summary || { total: 0, active: 0, totalUses: 0, totalDiscounts: 0 });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load promo codes.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    let current = true;
    fetchPromoCodes().then((data) => {
      if (!current) return;
      setPromos(data.promos || []);
      setSummary(data.summary || { total: 0, active: 0, totalUses: 0, totalDiscounts: 0 });
    }).catch((cause: unknown) => {
      if (current) setError(cause instanceof Error ? cause.message : 'Could not load promo codes.');
    }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, []);

  const filtered = useMemo(() => promos.filter((promo) => {
    const matchesSearch = promo.code.toLowerCase().includes(search.trim().toLowerCase());
    const isActive = promo.status === 'active';
    return matchesSearch && (filter === 'all' || (filter === 'active' ? isActive : !isActive));
  }), [promos, search, filter]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / 10));
  const pageRows = filtered.slice((Math.min(page, pageCount) - 1) * 10, Math.min(page, pageCount) * 10);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setFormError(''); setFieldErrors({}); setEditorOpen(true); };
  const openEdit = (promo: Promo) => {
    setEditing(promo);
    setForm({ code: promo.code, discountType: promo.discountType, discountValue: String(promo.discountValue), maxTotalUses: promo.maxTotalUses === null ? '' : String(promo.maxTotalUses), maxUsesPerCustomer: promo.maxUsesPerCustomer === null ? '' : String(promo.maxUsesPerCustomer), minOrderAmount: String(promo.minOrderAmount), startsAt: dateInput(promo.startsAt), expiresAt: dateInput(promo.expiresAt), isActive: promo.isActive });
    setFormError(''); setFieldErrors({}); setEditorOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true); setFormError(''); setFieldErrors({}); setNotice('');
    const payload = { ...form, code: form.code.trim().toUpperCase(), discountValue: Number(form.discountValue), maxTotalUses: form.maxTotalUses || null, maxUsesPerCustomer: form.maxUsesPerCustomer || null, minOrderAmount: Number(form.minOrderAmount || 0), startsAt: form.startsAt || null, expiresAt: form.expiresAt || null };
    try {
      if (editing) await adminApi.updatePromoCode({ id: editing.id, ...payload });
      else await adminApi.createPromoCode(payload);
      setEditing(null); setEditorOpen(false); setNotice(editing ? 'Promo code updated.' : 'Promo code created.');
      await load();
    } catch (cause) {
      if (cause instanceof ApiError && cause.details && typeof cause.details === 'object') {
        setFieldErrors(cause.details as Record<string, string>);
      }
      setFormError(cause instanceof Error ? cause.message : 'Could not save this promo code.');
    } finally { setSaving(false); }
  };

  const toggle = async (promo: Promo) => {
    setBusyId(promo.id); setNotice('');
    try { await adminApi.setPromoCodeStatus(promo.id, !promo.isActive); setNotice(!promo.isActive ? 'Promo code activated.' : 'Promo code deactivated.'); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not change promo code status.'); }
    finally { setBusyId(null); }
  };

  const remove = async (promo: Promo) => {
    if (!window.confirm(`Archive promo code ${promo.code}? Historical order discounts will be preserved.`)) return;
    setBusyId(promo.id); setNotice('');
    try { await adminApi.deletePromoCode(promo.id); setNotice(`${promo.code} was archived; its redemption history was preserved.`); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not archive this promo code.'); }
    finally { setBusyId(null); }
  };

  const field = (key: keyof PromoForm, label: string, input: React.ReactNode) => <label className="admin-promo-field" key={key}><span>{label}</span>{input}{fieldErrors[key] && <small role="alert">{fieldErrors[key]}</small>}</label>;
  const statusLabel = (promo: Promo) => promo.status === 'active' ? 'Active' : promo.status === 'scheduled' ? 'Scheduled' : promo.status === 'expired' ? 'Expired' : 'Inactive';

  return <AdminLocalized locale={locale}><section className="admin-view-enter admin-promo-page">
    <header className="admin-promo-heading"><div><p className="admin-eyebrow admin-eyebrow-accent"><Tag size={13}/> PROMOTION CONTROL</p><h1>Promo Codes <em>Management</em></h1><p>Create and manage checkout discounts. Usage and discounts are recorded with completed orders.</p></div><button type="button" className="admin-add-product" onClick={openCreate}><Plus size={15}/> Create promo code</button></header>
    <section className="admin-promo-summary" aria-label="Promo code summary">
      <article><span>Total promo codes</span><b><Hash size={17}/>{summary.total}</b></article>
      <article><span>Active promo codes</span><b><BadgeCheck size={17}/>{summary.active}</b></article>
      <article><span>Total uses</span><b><ShoppingBag size={17}/>{summary.totalUses}</b></article>
      <article><span>Total discounts given</span><b><Wallet size={17}/>{mad(summary.totalDiscounts)} <small>MAD</small></b></article>
    </section>
    {notice && <p className="admin-promo-notice" role="status"><Check size={14}/>{notice}<button type="button" onClick={() => setNotice('')} aria-label="Dismiss message"><X size={13}/></button></p>}
    {error && <p className="admin-promo-error" role="alert"><CircleAlert size={15}/>{error}<button type="button" onClick={() => void load()}>Retry</button></p>}
    <section className="admin-panel admin-promo-panel">
      <div className="admin-promo-toolbar"><label className="admin-promo-search"><Search size={15}/><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search promo codes" aria-label="Search promo codes"/></label><select value={filter} onChange={(event) => { setFilter(event.target.value as typeof filter); setPage(1); }} aria-label="Filter promo codes"><option value="all">All codes</option><option value="active">Active</option><option value="inactive">Inactive, scheduled, or expired</option></select><button type="button" className="admin-order-refresh" onClick={() => void load()} disabled={loading}><RefreshCw size={14} className={loading ? 'animate-spin' : ''}/> Refresh</button></div>
      {loading ? <div className="admin-promo-empty" role="status"><RefreshCw size={17} className="animate-spin"/> Loading promo codes…</div> : !error && pageRows.length === 0 ? <div className="admin-promo-empty"><Tag size={20}/><b>{promos.length ? 'No promo codes match these filters' : 'No promo codes yet'}</b><span>{promos.length ? 'Clear the search or choose another status.' : 'Create a code to make it available for eligible storefront orders.'}</span>{promos.length === 0 && <button type="button" className="admin-text-link" onClick={openCreate}>Create the first code <Plus size={13}/></button>}</div> : <div className="admin-promo-table-wrap"><table className="admin-promo-table"><thead><tr><th>Promo code</th><th>Discount</th><th>Usage</th><th>Per customer</th><th>Start date</th><th>Expiration</th><th>Minimum order</th><th>Status</th><th>Actions</th></tr></thead><tbody>{pageRows.map((promo) => <tr key={promo.id}>
        <td><b className="admin-promo-code">{promo.code}</b><small>{promo.maxTotalUses === null ? 'Unlimited total uses' : `${promo.usageCount} / ${promo.maxTotalUses} uses`}</small></td>
        <td>{promo.discountType === 'percentage' ? `${promo.discountValue}%` : `${mad(promo.discountValue)} MAD`}</td>
        <td><b>{promo.usageCount}</b><small>{mad(promo.totalDiscount)} MAD given</small></td>
        <td>{promo.maxUsesPerCustomer ?? 'Unlimited'}</td>
        <td>{promo.startsAt ? dateInput(promo.startsAt) : '—'}</td><td>{promo.expiresAt ? dateInput(promo.expiresAt) : 'No expiry'}</td>
        <td>{promo.minOrderAmount ? `${mad(promo.minOrderAmount)} MAD` : 'None'}</td>
        <td><span className={`admin-promo-status is-${promo.status}`}>{statusLabel(promo)}</span></td>
        <td><div className="admin-promo-actions"><button type="button" className="admin-icon-button" onClick={() => openEdit(promo)} aria-label={`Edit ${promo.code}`}><Pencil size={14}/></button><button type="button" className="admin-icon-button" disabled={busyId === promo.id} onClick={() => void toggle(promo)} aria-label={`${promo.isActive ? 'Deactivate' : 'Activate'} ${promo.code}`}>{promo.isActive ? <X size={14}/> : <Check size={14}/>}</button><button type="button" className="admin-icon-button is-danger" disabled={busyId === promo.id} onClick={() => void remove(promo)} aria-label={`Archive ${promo.code}`}><Trash2 size={14}/></button></div></td>
      </tr>)}</tbody></table></div>}
      {!loading && filtered.length > 10 && <div className="admin-promo-pagination"><span>{Math.min(pageRows.length + (page - 1) * 10, filtered.length)} of {filtered.length} promo codes</span><div><button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1}>Previous</button><b>Page {Math.min(page, pageCount)} of {pageCount}</b><button type="button" onClick={() => setPage((value) => Math.min(pageCount, value + 1))} disabled={page >= pageCount}>Next</button></div></div>}
    </section>

    {editorOpen ? <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setEditorOpen(false); }}><section className="admin-modal admin-promo-modal" role="dialog" aria-modal="true" aria-labelledby="promo-form-title"><header className="admin-modal-header"><div><p className="admin-eyebrow admin-eyebrow-accent">PROMOTION SETUP</p><h2 id="promo-form-title">{editing ? 'Edit promo code' : 'Create promo code'}</h2></div><button type="button" className="admin-icon-button" onClick={() => setEditorOpen(false)} disabled={saving} aria-label="Close promo editor"><X size={16}/></button></header>
      <form className="admin-promo-form" onSubmit={(event) => void save(event)}>
        {formError && <p className="admin-promo-error" role="alert"><CircleAlert size={14}/>{formError}</p>}
        {field('code','Promo code',<input autoFocus maxLength={32} autoComplete="off" value={form.code} onChange={(event) => setForm((current) => ({ ...current, code: event.target.value.toUpperCase() }))} placeholder="VYRO20" required/>)}
        <div className="admin-promo-form-row">{field('discountType','Discount type',<select value={form.discountType} onChange={(event) => setForm((current) => ({ ...current, discountType: event.target.value as PromoForm['discountType'] }))}><option value="percentage">Percentage</option><option value="fixed">Fixed amount (MAD)</option></select>)}{field('discountValue',form.discountType === 'percentage' ? 'Discount percentage' : 'Discount amount (MAD)',<input type="number" min="0.01" max={form.discountType === 'percentage' ? 100 : undefined} step={form.discountType === 'percentage' ? '0.01' : '1'} value={form.discountValue} onChange={(event) => setForm((current) => ({ ...current, discountValue: event.target.value }))} required/>)}</div>
        <div className="admin-promo-form-row">{field('maxTotalUses','Maximum total uses (optional)',<input type="number" min="1" step="1" value={form.maxTotalUses} onChange={(event) => setForm((current) => ({ ...current, maxTotalUses: event.target.value }))} placeholder="Unlimited"/>)}{field('maxUsesPerCustomer','Maximum uses per customer',<input type="number" min="1" step="1" value={form.maxUsesPerCustomer} onChange={(event) => setForm((current) => ({ ...current, maxUsesPerCustomer: event.target.value }))} placeholder="Unlimited"/>)}</div>
        {field('minOrderAmount','Minimum order amount (MAD)',<input type="number" min="0" step="1" value={form.minOrderAmount} onChange={(event) => setForm((current) => ({ ...current, minOrderAmount: event.target.value }))} required/>)}
        <div className="admin-promo-form-row">{field('startsAt','Start date (optional)',<span className="admin-promo-date"><CalendarDays size={14}/><input type="date" value={form.startsAt} onChange={(event) => setForm((current) => ({ ...current, startsAt: event.target.value }))}/></span>)}{field('expiresAt','Expiration date (optional)',<span className="admin-promo-date"><CalendarDays size={14}/><input type="date" value={form.expiresAt} onChange={(event) => setForm((current) => ({ ...current, expiresAt: event.target.value }))}/></span>)}</div>
        <label className="admin-promo-active"><input type="checkbox" checked={form.isActive} onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))}/><span><b>Active</b><small>Customers can use this code while it is within its date window and other limits.</small></span></label>
        <footer className="admin-promo-form-footer"><button type="button" className="admin-order-refresh" onClick={() => setEditorOpen(false)} disabled={saving}>Cancel</button><button type="submit" className="admin-add-product" disabled={saving}>{saving ? <RefreshCw size={14} className="animate-spin"/> : <Check size={14}/>} {saving ? 'Saving…' : editing ? 'Save changes' : 'Create code'}</button></footer>
      </form></section></div> : null}
  </section></AdminLocalized>;
}
