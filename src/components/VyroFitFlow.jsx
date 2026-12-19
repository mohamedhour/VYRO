import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, ImagePlus, Info, ShoppingBag, Trash2, Upload, X } from 'lucide-react'
import { useLocale } from '@/context/locale'
import { slotKeyForProduct } from '@/lib/tryonSlots'

const MAX_PHOTO_SIZE = 8 * 1024 * 1024
const FILTERS = ['all', 'top', 'bottom', 'shoes', 'accessories']

function copyFor(locale) {
  if (locale === 'fr') return {
    subtitle: 'Votre style. Votre sélection.', tagline: 'Composez votre tenue, visualisez votre sélection.',
    photo: 'Votre photo', upload: 'Ajouter une photo', change: 'Changer', remove: 'Supprimer',
    outfit: 'Choisir votre tenue', collection: 'Choisissez parmi la collection VYRO', summary: 'Résumé de la tenue',
    review: 'Vérifiez votre sélection', all: 'Tout', top: 'Hauts', bottom: 'Pantalons', shoes: 'Chaussures', accessories: 'Accessoires',
    add: 'Ajouter', added: 'Ajouté', size: 'Taille', color: 'Couleur', empty: 'Choisissez des articles pour composer votre tenue.',
    total: 'Total', note: 'Aperçu des articles sélectionnés. Ceci ne simule pas leur apparence une fois portés.',
    bag: 'Ajouter au panier', noProducts: 'Aucun article disponible dans cette catégorie.',
    photoHint: 'Votre photo reste sur cet appareil et n’est pas envoyée.', invalidType: 'Choisissez une image JPG, PNG ou WebP.', invalidSize: 'L’image doit faire moins de 8 Mo.',
  }
  if (locale === 'ar' || locale === 'ary') return {
    subtitle: locale === 'ary' ? 'الستايل ديالك. الاختيار ديالك.' : 'أسلوبك. اختيارك.',
    tagline: locale === 'ary' ? 'ركّب اللوك ديالك وشوف القطع اللي اخترتي.' : 'نسّق إطلالتك وشاهد القطع التي اخترتها.',
    photo: locale === 'ary' ? 'تصويرتك' : 'صورتك', upload: locale === 'ary' ? 'زيد تصويرتك' : 'أضف صورتك', change: locale === 'ary' ? 'بدّل' : 'تغيير', remove: locale === 'ary' ? 'حيد' : 'إزالة',
    outfit: locale === 'ary' ? 'اختار اللوك' : 'اختر إطلالتك', collection: locale === 'ary' ? 'اختار من كوليكسيون VYRO' : 'اختر من مجموعة VYRO', summary: locale === 'ary' ? 'ملخص اللوك' : 'ملخص الإطلالة',
    review: locale === 'ary' ? 'راجع الاختيارات ديالك' : 'راجع اختياراتك', all: locale === 'ary' ? 'الكل' : 'الكل', top: locale === 'ary' ? 'الفوقانيات' : 'القمصان', bottom: locale === 'ary' ? 'السراول' : 'السراويل', shoes: locale === 'ary' ? 'الصبابط' : 'الأحذية', accessories: locale === 'ary' ? 'إكسسوارات' : 'الإكسسوارات',
    add: locale === 'ary' ? 'زيد' : 'أضف', added: locale === 'ary' ? 'تزادت' : 'تمت الإضافة', size: locale === 'ary' ? 'المقاس' : 'المقاس', color: locale === 'ary' ? 'اللون' : 'اللون', empty: locale === 'ary' ? 'اختار شي قطع باش تركّب اللوك.' : 'اختر قطعًا لتنسيق إطلالتك.',
    total: locale === 'ary' ? 'المجموع' : 'الإجمالي', note: locale === 'ary' ? 'هاد المعاينة كتبيّن غير القطع اللي اخترتي، وما كتصورش كيفاش غادي يبانوا ملي تلبسهم.' : 'هذه معاينة للقطع المختارة فقط، وليست محاكاة لمظهرها عند ارتدائها.',
    bag: locale === 'ary' ? 'زيد للقفة' : 'أضف إلى السلة', noProducts: locale === 'ary' ? 'ما كايناش منتجات فهاد الفئة.' : 'لا توجد منتجات في هذه الفئة.',
    photoHint: locale === 'ary' ? 'التصويرة كتبقى غير فهاد الجهاز وما كتترسلش.' : 'تبقى الصورة على هذا الجهاز ولا يتم إرسالها.', invalidType: 'اختار صورة JPG أو PNG أو WebP.', invalidSize: 'خاص الصورة تكون أقل من 8 ميغابايت.',
  }
  return {
    subtitle: 'Your style. Your selection.', tagline: 'Build your outfit, see your look.',
    photo: 'Upload your photo', upload: 'Choose photo', change: 'Change photo', remove: 'Remove',
    outfit: 'Choose your outfit', collection: 'Select from the VYRO collection', summary: 'Outfit summary',
    review: 'Review your selection', all: 'All', top: 'Tops', bottom: 'Pants', shoes: 'Shoes', accessories: 'Accessories',
    add: 'Add', added: 'Added', size: 'Size', color: 'Color', empty: 'Choose items to build your outfit.',
    total: 'Total', note: 'Preview of your selected items, not a simulation of how they look when worn.',
    bag: 'Add to bag', noProducts: 'No products are available in this category.',
    photoHint: 'Your photo stays on this device and is not uploaded.', invalidType: 'Choose a JPG, PNG, or WebP image.', invalidSize: 'Choose an image smaller than 8 MB.',
  }
}

function getSizes(product) {
  const sizes = Array.isArray(product.sizes) && product.sizes.length ? product.sizes : ['One Size']
  if (product.stock === 0) return []
  const bySize = product.stockBySize
  if (!bySize || typeof bySize !== 'object') return sizes
  const known = sizes.filter((size) => Object.prototype.hasOwnProperty.call(bySize, size))
  return known.length ? known.filter((size) => Number(bySize[size]) > 0) : sizes
}

function itemImage(product, colorName) {
  return product.colors?.find((color) => color.name === colorName)?.imageUrl || product.imageUrl || product.image || ''
}

function priceOf(product) {
  return Number(product.priceMad ?? product.priceValue ?? 0) || 0
}

export default function VyroFitFlow({ products = [], onClose, onAddLookToCart }) {
  const { locale } = useLocale()
  const copy = copyFor(locale)
  const photoInput = useRef(null)
  const closeRef = useRef(onClose)
  const [photo, setPhoto] = useState(null)
  const [photoError, setPhotoError] = useState('')
  const [filter, setFilter] = useState('all')
  const [selected, setSelected] = useState({})
  const [variants, setVariants] = useState({})
  const [added, setAdded] = useState(false)

  useEffect(() => { closeRef.current = onClose }, [onClose])
  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event) => { if (event.key === 'Escape') closeRef.current?.() }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
      if (photo?.url) URL.revokeObjectURL(photo.url)
    }
  }, [photo?.url])

  const visibleProducts = useMemo(() => products.filter((product) => filter === 'all' || (filter === 'top' ? ['top', 'jacket'].includes(slotKeyForProduct(product)) : slotKeyForProduct(product) === filter)), [products, filter])
  const selectedItems = Object.values(selected)
  const total = selectedItems.reduce((sum, item) => sum + priceOf(item.product), 0)
  const arabic = locale === 'ar' || locale === 'ary'

  const updateItem = (product, changes) => {
    const id = String(product.id)
    const sizes = getSizes(product)
    const colors = Array.isArray(product.colors) ? product.colors : []
    setVariants((current) => ({
      ...current,
      [id]: { size: current[id]?.size || sizes[0] || 'One Size', colorName: current[id]?.colorName || colors[0]?.name || 'Default', ...changes },
    }))
    setSelected((current) => {
      const existing = current[id]
      if (!existing) return current
      return { ...current, [id]: { ...existing, ...changes } }
    })
    setAdded(false)
  }

  const choosePhoto = (file) => {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setPhotoError(copy.invalidType); return }
    if (file.size > MAX_PHOTO_SIZE) { setPhotoError(copy.invalidSize); return }
    setPhotoError('')
    const nextPhoto = { url: URL.createObjectURL(file), name: file.name }
    setPhoto((current) => { if (current?.url) URL.revokeObjectURL(current.url); return nextPhoto })
  }

  const toggleProduct = (product) => {
    const id = String(product.id)
    setSelected((current) => {
      if (current[id]) {
        const next = { ...current }
        delete next[id]
        return next
      }
      const colors = Array.isArray(product.colors) ? product.colors : []
      const sizes = getSizes(product)
      if (!sizes.length) return current
      const variant = variants[id] || { size: sizes[0], colorName: colors[0]?.name || 'Default' }
      return { ...current, [id]: { product, ...variant } }
    })
    setAdded(false)
  }

  const handleAddToBag = () => {
    if (!selectedItems.length) return
    onAddLookToCart(selectedItems.map(({ product, size, colorName }) => ({ product, size, colorName })))
    setAdded(true)
  }

  return (
    <div className="vyro-fit-flow fixed inset-x-0 bottom-0 top-14 z-[80] overflow-y-auto bg-black/75 px-3 py-3 backdrop-blur-md sm:top-16 sm:px-5 sm:py-5" dir={arabic ? 'rtl' : 'ltr'} role="dialog" aria-modal="true" aria-label="VYRO Fit" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="relative mx-auto min-h-full w-full max-w-[1640px] overflow-hidden rounded-2xl border border-[#d9b48c]/25 bg-[#080807] text-white shadow-[0_28px_100px_rgba(0,0,0,.75)]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_65%_15%,rgba(192,147,103,.14),transparent_34%),linear-gradient(135deg,transparent_55%,rgba(192,147,103,.05))]" />
        <button type="button" onClick={onClose} aria-label="Close VYRO Fit" className="absolute right-4 top-4 z-20 grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-black/60 text-white/75 transition hover:border-[#d9b48c] hover:text-[#f0c89f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9b48c]"><X size={19}/></button>

        <main className="relative flex min-h-[inherit] flex-col p-4 sm:p-6 lg:p-8">
          <header className="mb-6 flex flex-col justify-between gap-4 border-b border-white/10 pb-5 pr-12 sm:flex-row sm:items-end sm:pr-14">
            <div><p className="text-xs font-semibold uppercase tracking-[.32em] text-[#e8bd94]">VYRO FIT</p><h1 className="mt-1 font-display text-3xl font-bold tracking-tight sm:text-4xl">{copy.subtitle}</h1></div>
            <p className="max-w-sm text-sm text-white/65 sm:text-right">{copy.tagline}</p>
          </header>

          <div className="grid flex-1 items-stretch gap-4 xl:grid-cols-[minmax(230px,.86fr)_minmax(480px,1.75fr)_minmax(265px,.9fr)]">
            <section className="flex min-h-[420px] flex-col rounded-2xl border border-[#d9b48c]/25 bg-white/[.025] p-4 sm:p-5" aria-labelledby="fit-photo-title">
              <div className="mb-4 flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-full bg-[#e8bd94] font-bold text-[#17100a]">1</span><div><h2 id="fit-photo-title" className="font-display text-lg font-semibold">{copy.photo}</h2><p className="text-xs text-white/55">{copy.photoHint}</p></div></div>
              <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => { choosePhoto(event.target.files?.[0]); event.target.value = '' }}/>
              {photo ? <div className="relative flex-1 overflow-hidden rounded-xl border border-white/10 bg-black/30"><img src={photo.url} alt={copy.photo} className="h-full min-h-[310px] w-full object-cover"/><div className="absolute inset-x-3 bottom-3 flex gap-2"><button type="button" onClick={() => photoInput.current?.click()} className="flex flex-1 items-center justify-center gap-2 rounded-full border border-white/20 bg-black/75 px-3 py-2 text-xs font-medium hover:border-[#e8bd94]"><Upload size={14}/>{copy.change}</button><button type="button" onClick={() => setPhoto(null)} className="flex items-center justify-center gap-2 rounded-full border border-white/20 bg-black/75 px-3 py-2 text-xs font-medium hover:border-rose-400"><Trash2 size={14}/>{copy.remove}</button></div></div> : <button type="button" onClick={() => photoInput.current?.click()} className="flex min-h-[310px] flex-1 flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-[#d9b48c]/40 bg-black/25 px-5 text-center transition hover:border-[#e8bd94] hover:bg-[#e8bd94]/[.04]"><span className="grid h-14 w-14 place-items-center rounded-2xl border border-[#d9b48c]/30 bg-[#d9b48c]/[.08] text-[#e8bd94]"><ImagePlus size={25}/></span><span className="font-semibold">{copy.upload}</span><span className="text-xs text-white/45">JPG, PNG, WebP · 8 MB</span></button>}
              {photoError && <p role="alert" className="mt-3 text-xs text-rose-300">{photoError}</p>}
              <p className="mt-4 text-xs leading-5 text-white/45">{copy.photoHint}</p>
            </section>

            <section className="flex min-h-[420px] flex-col rounded-2xl border border-[#d9b48c]/25 bg-white/[.025] p-4 sm:p-5" aria-labelledby="fit-outfit-title">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-4"><div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-full bg-[#e8bd94] font-bold text-[#17100a]">2</span><div><h2 id="fit-outfit-title" className="font-display text-lg font-semibold">{copy.outfit}</h2><p className="text-xs text-white/55">{copy.collection}</p></div></div><span className="text-xs text-white/45">{visibleProducts.length} {locale === 'fr' ? 'articles' : locale === 'ary' ? 'منتوج' : 'items'}</span></div>
              <div className="mb-4 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Product categories">{FILTERS.map((key) => <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-medium transition ${filter === key ? 'border-[#e8bd94] bg-[#e8bd94] text-[#17100a]' : 'border-white/10 bg-white/[.035] text-white/65 hover:border-[#d9b48c]/50 hover:text-white'}`}>{copy[key]}</button>)}</div>
              <div className="grid flex-1 grid-cols-2 content-start gap-3 sm:grid-cols-3 2xl:grid-cols-4">
                {visibleProducts.map((product) => {
                  const id = String(product.id)
                  const chosen = selected[id]
                  const sizes = getSizes(product)
                  const colors = Array.isArray(product.colors) ? product.colors : []
                  const variant = variants[id] || { size: sizes[0] || '', colorName: colors[0]?.name || 'Default' }
                  const colorName = variant.colorName
                  const image = itemImage(product, colorName)
                  const soldOut = !sizes.length
                  return <article key={id} className={`flex min-w-0 flex-col overflow-hidden rounded-xl border bg-black/25 transition ${chosen ? 'border-[#e8bd94]/75 shadow-[0_0_22px_rgba(232,189,148,.08)]' : 'border-white/10 hover:border-white/25'}`}>
                    <div className="relative aspect-[4/4.6] overflow-hidden bg-[#11110f]"><img src={image} alt={product.name} loading="lazy" className="h-full w-full object-cover transition duration-500 hover:scale-[1.03]"/>{chosen && <span className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-[#e8bd94] text-black"><Check size={15}/></span>}{soldOut && <span className="absolute inset-x-2 bottom-2 rounded-md bg-black/80 px-2 py-1 text-center text-[10px] text-rose-200">{locale === 'fr' ? 'Épuisé' : arabic ? 'نفد المخزون' : 'Out of stock'}</span>}</div>
                    <div className="flex flex-1 flex-col gap-2.5 p-3"><div className="min-w-0"><h3 className="truncate text-sm font-semibold">{product.name}</h3><p className="mt-0.5 truncate text-[11px] text-white/45">{product.category}</p></div>
                      {colors.length > 0 && <div><span className="text-[10px] uppercase tracking-wide text-white/45">{copy.color}: {colorName}</span><div className="mt-1.5 flex flex-wrap gap-1.5">{colors.map((color) => <button key={color.name} type="button" aria-label={`${copy.color}: ${color.name}`} aria-pressed={colorName === color.name} onClick={() => updateItem(product, { colorName: color.name })} className={`h-5 w-5 rounded-full border-2 ${colorName === color.name ? 'border-[#e8bd94]' : 'border-white/25'}`} style={{ backgroundColor: color.hex || '#555' }}/>)}</div></div>}
                      <div className="flex items-center justify-between gap-2"><label className="sr-only" htmlFor={`fit-size-${id}`}>{copy.size} — {product.name}</label><select id={`fit-size-${id}`} disabled={soldOut} value={chosen?.size || variant.size} onChange={(event) => updateItem(product, { size: event.target.value })} className="min-w-0 rounded-md border border-white/15 bg-[#131310] px-2 py-1.5 text-xs text-white outline-none focus:border-[#e8bd94]">{(sizes.length ? sizes : ['—']).map((size) => <option key={size} value={size} disabled={!sizes.length}>{size}</option>)}</select><strong className="whitespace-nowrap text-sm text-[#f0c89f]">{priceOf(product).toLocaleString('en-US')} MAD</strong></div>
                      <button type="button" disabled={soldOut} onClick={() => toggleProduct(product)} aria-pressed={Boolean(chosen)} className={`mt-auto flex w-full items-center justify-center gap-2 rounded-lg border px-2 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${chosen ? 'border-[#e8bd94] bg-[#e8bd94]/10 text-[#f0c89f]' : 'border-[#d9b48c]/45 text-[#f0c89f] hover:bg-[#e8bd94] hover:text-[#17100a]'}`}>{chosen ? <><Check size={14}/>{copy.added}</> : <>{copy.add}<span aria-hidden="true">+</span></>}</button>
                    </div>
                  </article>
                })}
                {!visibleProducts.length && <p className="col-span-full py-12 text-center text-sm text-white/50">{copy.noProducts}</p>}
              </div>
            </section>

            <section className="flex min-h-[420px] flex-col rounded-2xl border border-[#d9b48c]/25 bg-white/[.025] p-4 sm:p-5" aria-labelledby="fit-summary-title">
              <div className="mb-4 flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-full bg-[#e8bd94] font-bold text-[#17100a]">3</span><div><h2 id="fit-summary-title" className="font-display text-lg font-semibold">{copy.summary}</h2><p className="text-xs text-white/55">{copy.review}</p></div></div>
              <div className="flex-1 space-y-2 overflow-y-auto xl:max-h-[min(54vh,620px)]">{selectedItems.length ? selectedItems.map(({ product, size, colorName }) => <div key={String(product.id)} className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/25 p-2.5"><img src={itemImage(product, colorName)} alt="" className="h-[68px] w-[58px] shrink-0 rounded-lg bg-[#111] object-cover"/><div className="min-w-0 flex-1"><h3 className="truncate text-sm font-medium">{product.name}</h3><p className="truncate text-xs text-white/55">{colorName} · {size}</p><p className="mt-1 text-xs font-semibold text-[#f0c89f]">{priceOf(product).toLocaleString('en-US')} MAD</p></div><button type="button" onClick={() => toggleProduct(product)} aria-label={`${copy.remove} ${product.name}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-white/50 transition hover:bg-rose-500/10 hover:text-rose-300"><X size={16}/></button></div>) : <div className="flex min-h-40 items-center justify-center rounded-xl border border-dashed border-white/15 px-5 text-center text-sm text-white/45">{copy.empty}</div>}</div>
              <div className="my-4 flex items-center justify-between border-t border-white/10 pt-4"><span className="font-semibold">{copy.total}</span><strong className="font-display text-xl text-[#f0c89f]">{total.toLocaleString('en-US')} MAD</strong></div>
              <div className="mb-4 flex gap-2.5 rounded-xl border border-[#d9b48c]/15 bg-[#d9b48c]/[.07] p-3 text-xs leading-5 text-white/65"><Info size={17} className="mt-0.5 shrink-0 text-[#e8bd94]"/><p>{copy.note}</p></div>
              <button type="button" disabled={!selectedItems.length} onClick={handleAddToBag} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#caa17a] to-[#f0c89f] px-4 py-3.5 font-semibold text-[#17100a] shadow-[0_8px_24px_rgba(202,161,122,.18)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40">{added ? <Check size={18}/> : <ShoppingBag size={18}/>}<span>{copy.bag}</span><ArrowRight size={16}/></button>
            </section>
          </div>
        </main>
      </div>
    </div>
  )
}
