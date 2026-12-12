/**
 * src/components/ProductCard.jsx
 * ------------------------------------------------------------------
 * One product in the grid. Data comes entirely from the product service;
 * nothing about a product is hardcoded in the frontend.
 */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import { formatPrice, productImageSrc } from '../utils/format'

export default function ProductCard({ product }) {
  const { isAuthenticated } = useAuth()
  const { addItem, busy } = useCart()
  const toast = useToast()
  const [adding, setAdding] = useState(false)

  const image = productImageSrc(product)
  const href = `/product/${product.pid}`

  async function handleAdd(event) {
    // The whole card is a link, so without this the button would navigate
    // away instead of adding to the cart.
    event.preventDefault()
    event.stopPropagation()

    if (!isAuthenticated) {
      toast.info('Please sign in to start a cart.')
      return
    }

    setAdding(true)
    const result = await addItem(product.pid, 1)
    setAdding(false)

    if (result.ok) {
      toast.success(`${product.pname} added to cart.`)
    } else {
      toast.error(result.message)
    }
  }

  return (
    <article className="card">
      <Link to={href} className="card__media" aria-label={product.pname}>
        {image ? (
          <img
            src={image}
            alt={product.pname}
            className="card__image"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="card__image card__image--placeholder" aria-hidden="true" />
        )}
        {product.categoryName && (
          <span className="card__badge">{product.categoryName}</span>
        )}
      </Link>

      <div className="card__body">
        <h3 className="card__title">
          <Link to={href}>{product.pname}</Link>
        </h3>

        {product.pdescription && (
          <p className="card__description">{product.pdescription}</p>
        )}

        <div className="card__footer">
          <span className="card__price">{formatPrice(product.pprice)}</span>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={handleAdd}
            disabled={adding || busy}
          >
            {adding ? 'Adding…' : 'Add to Cart'}
          </button>
        </div>
      </div>
    </article>
  )
}
