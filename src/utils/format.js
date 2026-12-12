/**
 * src/utils/format.js
 * ------------------------------------------------------------------
 * Presentation helpers. Kept in one place so prices and dates look the
 * same on the home page, in the cart and in the order history.
 */

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
})

/** 1299 -> "₹1,299.00" */
export function formatPrice(value) {
  const amount = Number(value ?? 0)
  if (Number.isNaN(amount)) return inr.format(0)
  return inr.format(amount)
}

/** "2026-09-27T14:05:12" -> "27 Sep 2026, 2:05 pm" */
export function formatDate(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** First usable product photo, whether the API sent an array or a single path. */
export function productImageSrc(product) {
  if (!product) return null
  if (typeof product.primaryImage === 'string' && product.primaryImage) {
    return product.primaryImage
  }
  const images = product.images
  if (Array.isArray(images)) {
    const first = images.find((url) => typeof url === 'string' && url)
    return first ?? null
  }
  if (typeof images === 'string' && images) return images
  return null
}

export function productImageList(product) {
  const images = product?.images
  if (Array.isArray(images) && images.length) {
    return images.filter((url) => typeof url === 'string' && url)
  }
  const primary = productImageSrc(product)
  return primary ? [primary] : []
}

/** Trims long descriptions for a card without cutting mid-word. */
export function truncate(text, max = 96) {
  if (!text) return ''
  if (text.length <= max) return text
  const slice = text.slice(0, max)
  const lastSpace = slice.lastIndexOf(' ')
  return `${slice.slice(0, lastSpace > 40 ? lastSpace : max)}…`
}
