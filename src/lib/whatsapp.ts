export const DEFAULT_WHATSAPP_NUMBER = '212774570023';

export function whatsAppSupportUrl(locale: string = 'en', orderNumber?: string, whatsAppNumber = DEFAULT_WHATSAPP_NUMBER): string {
  const message = locale === 'ar' || locale === 'ary'
    ? `السلام عليكم VYRO، أحتاج مساعدة بخصوص طلبي${orderNumber ? ` ${orderNumber}` : ''}.`
    : locale === 'fr'
      ? `Bonjour VYRO, j’ai besoin d’aide concernant ma commande${orderNumber ? ` ${orderNumber}` : ''}.`
      : `Hello VYRO, I need help with my order${orderNumber ? ` ${orderNumber}` : ''}.`;
  return `https://wa.me/${whatsAppNumber}?text=${encodeURIComponent(message)}`;
}

export function openWhatsAppOrder(message: string, whatsAppNumber = DEFAULT_WHATSAPP_NUMBER): void {
  window.open(whatsAppOrderUrl(message, whatsAppNumber), '_blank', 'noopener,noreferrer');
}

export function whatsAppOrderUrl(message: string, whatsAppNumber = DEFAULT_WHATSAPP_NUMBER): string {
  return `https://wa.me/${whatsAppNumber}?text=${encodeURIComponent(message)}`;
}

export function productWhatsAppMessage({
  productName,
  colorName,
  size,
  priceMad,
  city,
  fullName,
  phone,
  address,
}: {
  productName: string;
  colorName: string;
  size: string;
  priceMad: number;
  city: string;
  fullName?: string;
  phone?: string;
  address?: string;
}): string {
  return [
    'Salam VYRO FASHION, bghit ndir commande:',
    ...(fullName ? [`• الاسم / Nom: ${fullName}`] : []),
    ...(phone ? [`• التيليفون / Téléphone: ${phone}`] : []),
    `• المنتوج / Produit: ${productName}`,
    `• اللون / Couleur: ${colorName}`,
    `• المقاس / Taille: ${size}`,
    `• الثمن / Prix: ${priceMad} MAD`,
    `• المدينة / Ville: ${city}`,
    ...(address ? [`• العنوان / Adresse: ${address}`] : []),
    'الخلاص ملي توصل السلعة / Paiement à la livraison, merci.',
  ].join('\n');
}
