import { useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, Boxes, Check, FolderPlus, Pencil, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { adminApi } from '../lib/adminApi';
import { useLocale } from '../context/locale';
import AdminLocalized from './AdminLocalized';

type Category = { id: number; name: string; slug: string };
type Product = { categoryId: number; category: string; categorySlug?: string };

type Props = {
  categories: Category[];
  products: Product[];
  loading: boolean;
  onCategoriesChanged: (categories: Category[]) => void;
  refresh: () => void;
};

export default function CategoriesManagement({ categories, products, loading, onCategoriesChanged, refresh }: Props) {
  const { locale } = useLocale();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const catalogCategories = useMemo(() => {
    const inferred = new Map<number, Category>();
    for (const product of products) {
      const id = Number(product.categoryId);
      const name = product.category.trim();
      if (Number.isSafeInteger(id) && id > 0 && name && !inferred.has(id)) {
        inferred.set(id, { id, name, slug: product.categorySlug || '' });
      }
    }
    return [...inferred.values()];
  }, [products]);
  const categoryDirectoryMismatch = categories.length === 0 && catalogCategories.length > 0;
  const visibleCategories = categories.length ? categories : catalogCategories;
  const filtered = useMemo(() => visibleCategories.filter((category) =>
    `${category.name} ${category.slug}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  ).sort((a, b) => a.name.localeCompare(b.name)), [visibleCategories, query]);
  const assignedCount = (categoryId: number) => products.filter((product) => Number(product.categoryId) === categoryId).length;

  const startCreate = () => { setEditing(null); setName(''); setError(''); setNotice(''); };
  const startEdit = (category: Category) => { setEditing(category); setName(category.name); setError(''); setNotice(''); };
  const saveCategory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName || cleanName.length > 100) { setError('Enter a category name between 1 and 100 characters.'); return; }
    setSaving(true); setError(''); setNotice('');
    try {
      const result = editing
        ? await adminApi.updateCategory(editing.id, cleanName)
        : await adminApi.createCategory(cleanName);
      const saved = result.category as Category;
      const next = editing
        ? visibleCategories.map((category) => category.id === saved.id ? saved : category)
        : [...visibleCategories, saved];
      onCategoriesChanged(next);
      setEditing(null); setName('');
      setNotice(editing ? 'Category updated.' : 'Category created.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this category.');
    } finally { setSaving(false); }
  };
  const deleteCategory = async () => {
    if (!deleting) return;
    setSaving(true); setError('');
    try {
      await adminApi.deleteCategory(deleting.id);
      onCategoriesChanged(categories.filter((category) => category.id !== deleting.id));
      setNotice(`${deleting.name} was deleted.`); setDeleting(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete this category.');
    } finally { setSaving(false); }
  };

  return <AdminLocalized locale={locale}><section className="admin-view-enter admin-categories-page">
    <header className="admin-categories-heading">
      <div><p className="admin-eyebrow admin-eyebrow-accent"><Boxes size={13}/> CATALOG CONTROL</p><h1>Categories <em>Management</em></h1><p>Organize the VYRO collection and keep product browsing clear.</p></div>
      <button type="button" className="admin-add-product" onClick={startCreate}><Plus size={15}/> Add category</button>
    </header>
    <div className="admin-categories-stats">
      <article className="admin-panel"><span><Boxes size={16}/></span><small>{categoryDirectoryMismatch ? 'Categories in product catalog' : 'Total categories'}</small><b>{visibleCategories.length}</b></article>
      <article className="admin-panel"><span><Check size={16}/></span><small>Products assigned</small><b>{products.filter((product) => visibleCategories.some((category) => category.id === Number(product.categoryId))).length}</b></article>
      <article className="admin-panel"><span><FolderPlus size={16}/></span><small>Unassigned categories</small><b>{visibleCategories.filter((category) => assignedCount(category.id) === 0).length}</b></article>
    </div>
    {categoryDirectoryMismatch && <div className="admin-category-message is-error" role="alert"><AlertCircle size={15}/><span>The category directory is unavailable or returned no categories. Showing categories linked to existing products; retry or verify the category API before relying on the full category list.</span><button type="button" onClick={refresh} disabled={loading} aria-label="Retry category list"><RefreshCw size={14}/></button></div>}
    {(error || notice) && <div className={`admin-category-message ${error ? 'is-error' : ''}`} role={error ? 'alert' : 'status'}>{error ? <AlertCircle size={15}/> : <Check size={15}/>}<span>{error || notice}</span>{error && <button type="button" onClick={() => setError('')} aria-label="Dismiss error"><X size={14}/></button>}</div>}
    <div className="admin-categories-content">
      <form className="admin-panel admin-category-form" onSubmit={(event) => void saveCategory(event)}>
        <div className="admin-panel-heading"><div><p className="admin-eyebrow">CATEGORY EDITOR</p><h3>{editing ? 'Edit category' : 'Create a category'}</h3></div>{editing && <button type="button" className="admin-category-cancel" onClick={startCreate} aria-label="Cancel editing"><X size={15}/></button>}</div>
        <label className="admin-form-field">Category name<input className="admin-form-input" value={name} maxLength={100} onChange={(event) => setName(event.target.value)} placeholder="e.g. Outerwear" aria-label="Category name" /></label>
        <p className="admin-category-help">The storefront URL identifier is generated automatically from the name.</p>
        <button type="submit" className="admin-add-product" disabled={saving}>{saving ? <><RefreshCw size={14} className="animate-spin"/> Saving…</> : editing ? <><Check size={14}/> Save changes</> : <><Plus size={14}/> Create category</>}</button>
      </form>
      <section className="admin-panel admin-categories-list">
        <div className="admin-categories-toolbar"><div><p className="admin-eyebrow">STORE TAXONOMY</p><h3>All categories <span>{filtered.length}</span></h3></div><div><label className="admin-categories-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search categories" aria-label="Search categories"/></label><button type="button" onClick={refresh} disabled={loading} className="admin-category-refresh" aria-label="Refresh categories"><RefreshCw size={14} className={loading ? 'animate-spin' : ''}/></button></div></div>
        {loading && !visibleCategories.length ? <div className="admin-chart-empty"><p>Loading categories…</p></div> : filtered.length ? <div className="admin-categories-table-wrap"><table className="admin-categories-table"><thead><tr><th>Category</th><th>Store slug</th><th>Products</th><th>Actions</th></tr></thead><tbody>{filtered.map((category) => <tr key={category.id}><td><b>{category.name}</b></td><td><code>{category.slug}</code></td><td><span className="admin-category-count">{assignedCount(category.id)}</span></td><td><div className="admin-category-actions"><button type="button" onClick={() => startEdit(category)} aria-label={`Edit ${category.name}`}><Pencil size={14}/><span>Edit</span></button><button type="button" onClick={() => { setDeleting(category); setError(''); }} aria-label={`Delete ${category.name}`}><Trash2 size={14}/><span>Delete</span></button></div></td></tr>)}</tbody></table></div> : <div className="admin-empty-illustration"><span><Boxes size={20}/></span><b>{visibleCategories.length ? 'No matching categories' : 'No categories yet'}</b><small>{visibleCategories.length ? 'Try another search term.' : 'Create your first category to organize products in the store.'}</small>{visibleCategories.length > 0 && <button type="button" onClick={() => setQuery('')}>Clear search</button>}</div>}
      </section>
    </div>
    {deleting && <div className="admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setDeleting(null); }}><section className="admin-modal admin-panel admin-category-delete" role="alertdialog" aria-modal="true" aria-labelledby="category-delete-title"><p className="admin-eyebrow admin-eyebrow-accent">CATEGORY CONTROL</p><h2 id="category-delete-title">Delete {deleting.name}?</h2><p>{assignedCount(deleting.id) ? `${assignedCount(deleting.id)} products use this category. Reassign them before deleting.` : 'This category will be removed from the store.'}</p>{error && <div className="admin-category-message is-error" role="alert"><AlertCircle size={15}/>{error}</div>}<footer><button type="button" className="admin-form-cancel" onClick={() => { setDeleting(null); setError(''); }} disabled={saving}>Cancel</button><button type="button" className="admin-delete-confirm" onClick={() => void deleteCategory()} disabled={saving || assignedCount(deleting.id) > 0}>{saving ? 'Deleting…' : 'Delete category'}</button></footer></section></div>}
  </section></AdminLocalized>;
}
