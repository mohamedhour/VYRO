'use strict';

function cleanText(value, fallback = '') {
  return typeof value === 'string' ? value.trim() : fallback;
}

function list(value) {
  if (Array.isArray(value)) return value.map((item) => cleanText(item?.name ?? item)).filter(Boolean);
  if (typeof value !== 'string') return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return list(parsed);
  } catch { /* Some older rows may contain comma-separated values. */ }
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function formatProducts(products) {
  return products.map((product) => {
    const sizes = list(product.sizes);
    const colors = list(product.colors);
    const price = Number(product.priceValue ?? String(product.price ?? '').replace(/[^\d.]/g, '')) || 0;
    const details = [cleanText(product.category), `MAD ${price}`, `stock ${Number(product.stock) || 0}`];
    if (sizes.length) details.push(`sizes: ${sizes.join(', ')}`);
    if (colors.length) details.push(`colors: ${colors.join(', ')}`);
    return `• ${cleanText(product.name, 'Product')} — ${details.join(' · ')}`;
  }).join('\n');
}

function isCatalogLookupQuestion(message) {
  const query = normalize(message);
  const catalogIntent = /\b(products?|catalog|catalogue|price|prices|cost|available|availability|in stock|stock|sizes?|colou?rs?)\b|produits?|catalogue|prix|disponible|disponibilite|stock|tailles?|couleurs?|منتوجات|منتجات|الثمن|السعر|أسعار|متوفر|متوفرة|المخزون|مقاسات|المقاس|الألوان|الوان|لون/.test(query);
  return catalogIntent;
}

function buildStylistFallbackReply(message, catalog, locale = 'en') {
  const query = normalize(message);
  const products = Array.isArray(catalog) ? catalog : [];
  const available = products.filter((product) => Number(product.stock) > 0);
  const matched = products.find((product) => {
    const name = normalize(cleanText(product.name));
    return name.length >= 4 && query.includes(name);
  });

  if (/delivery|shipping|livraison|توصيل|التوصيل|خلاص|الدفع|cash on delivery/.test(query)) {
    if (locale === 'fr') return 'La livraison et le paiement à la réception sont disponibles au Maroc. Pour le stock et les tailles, dites-moi quel produit vous intéresse.';
    if (locale === 'ar' || locale === 'ary') return 'التوصيل والخلاص ملي توصل السلعة متوفرين فالمغرب. باش نعطيك المقاسات والمخزون الصحيح، قول ليا شنو المنتوج اللي بغيتي.';
    return 'Delivery and cash on delivery are available across Morocco. Tell me which product you are considering and I can check its current sizes and stock.';
  }

  if (/size|sizes|taille|tailles|color|colors|colour|couleur|couleurs|مقاس|مقاسات|لون|ألوان|الوان/.test(query)) {
    if (matched) {
      const details = formatProducts([matched]);
      if (locale === 'fr') return `Voici les informations disponibles pour ${cleanText(matched.name)} :\n${details}\nLes tailles sont affichées telles qu'elles figurent au catalogue.`;
      if (locale === 'ar' || locale === 'ary') return `ها المعلومات المتوفرة على ${cleanText(matched.name)}:\n${details}\nالمقاسات والألوان منقولة من الكاتالوغ الحالي.`;
      return `Here are the current catalog details for ${cleanText(matched.name)}:\n${details}`;
    }
    if (locale === 'fr') return `Choisissez un produit pour vérifier ses tailles et couleurs. Produits actuellement disponibles :\n${formatProducts(available.slice(0, 5))}`;
    if (locale === 'ar' || locale === 'ary') return `حدد ليا المنتوج اللي مهتم به باش نتحقق من المقاسات والألوان. هادو منتجات متوفرة دابا:\n${formatProducts(available.slice(0, 5))}`;
    return `Tell me the product name and I can check its sizes and colors. Currently available products:\n${formatProducts(available.slice(0, 5))}`;
  }

  if (/product|products|produit|catalog|catalogue|available|disponible|stock|منتوج|منتجات|كاين|متوفر/.test(query)) {
    if (locale === 'fr') return available.length ? `Voici quelques articles actuellement disponibles :\n${formatProducts(available.slice(0, 5))}` : 'Aucun produit en stock ne figure dans le catalogue pour le moment.';
    if (locale === 'ar' || locale === 'ary') return available.length ? `ها بعض المنتوجات المتوفرة حسب الكاتالوغ الحالي:\n${formatProducts(available.slice(0, 5))}` : 'ما كاين حتى منتوج متوفر فالمخزون حسب الكاتالوغ الحالي.';
    return available.length ? `Here are some products currently available in the store catalog:\n${formatProducts(available.slice(0, 5))}` : 'The current catalog has no products marked in stock.';
  }

  if (/age|height|fit|size advice|عمر|سن|طول|المقاس المناسب/.test(query)) {
    if (locale === 'fr') return 'Je peux vous aider à comparer les tailles indiquées sur une fiche produit. Les conseils restent approximatifs sans guide de tailles : quel âge et quelle taille mesure l’enfant ?';
    if (locale === 'ar' || locale === 'ary') return 'نقدر نعاونك تقارن المقاسات اللي باينة فصفحة المنتوج، ولكن بلا دليل قياس خاص النصيحة تبقى تقريبية. شحال فعمر الطفل وشحال الطول ديالو؟';
    return 'I can help compare the sizes listed on a product page, but without a size chart any fit advice is approximate. What is the child’s age and height?';
  }

  if (locale === 'fr') return available.length ? `Je peux vous aider avec le catalogue actuel. Par exemple :\n${formatProducts(available.slice(0, 3))}\nQuel article ou quelle catégorie recherchez-vous ?` : 'Le catalogue est disponible, mais aucun article n’est marqué en stock actuellement.';
  if (locale === 'ar' || locale === 'ary') return available.length ? `نقدر نعاونك بمعلومات الكاتالوغ الحالي. مثلاً:\n${formatProducts(available.slice(0, 3))}\nشنو المنتوج أو الفئة اللي كتقلب عليها؟` : 'الكاتالوغ تقرا، ولكن ما كاين حتى منتوج معلّم متوفر حالياً.';
  return available.length ? `I can help using the live store catalog. Here are a few available items:\n${formatProducts(available.slice(0, 3))}\nWhich item or category are you looking for?` : 'The catalog is available, but no products are currently marked in stock.';
}

module.exports = { buildStylistFallbackReply, isCatalogLookupQuestion };
