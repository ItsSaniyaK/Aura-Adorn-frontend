/**
 * src/pages/ProductDetail.jsx
 * ------------------------------------------------------------------
 * One product: images, price, quantity, add to cart, and a few
 * suggestions from the same category.
 */
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { productApi } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import ProductCard from '../components/ProductCard'
import Spinner from '../components/Spinner'
import { formatPrice, productImageList } from '../utils/format'

export default function ProductDetail() {
  const { id } = useParams()
  const { isAuthenticated } = useAuth()
  const { addItem, busy } = useCart()
  const toast = useToast()

  const [product, setProduct] = useState(null)
  const [related, setRelated] = useState([])
  const [quantity, setQuantity] = useState(1)
  const [activeImage, setActiveImage] = useState(0)
  const [adding, setAdding] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await productApi.getById(id)
      setProduct(data)
      setQuantity(1)
      setActiveImage(0)
    } catch (err) {
      setError(err.message)
      setProduct(null)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!id) return
    productApi
      .related(id, 4)
      .then((data) => setRelated(Array.isArray(data) ? data : []))
      .catch(() => setRelated([]))
  }, [id])

  async function handleAdd() {
    if (!isAuthenticated) {
      toast.info('Please sign in to start a cart.')
      return
    }
    setAdding(true)
    const result = await addItem(product.pid, quantity)
    setAdding(false)
    if (result.ok) {
      toast.success(`${quantity} × ${product.pname} added to cart.`)
    } else {
      toast.error(result.message)
    }
  }

  if (loading) {
    return (
      <div className="page-loading">
        <Spinner label="Loading this piece…" />
      </div>
    )
  }

  if (error || !product) {
    return (
      <div className="container narrow">
        <div className="panel panel--center">
          <h1 className="panel__title">We could not find that piece</h1>
          <p className="panel__text">{error}</p>
          <Link to="/" className="btn btn--primary">
            Back to the collection
          </Link>
        </div>
      </div>
    )
  }

  const images = productImageList(product)
  const current = images[activeImage] ?? images[0]

  return (
    <div className="container detail">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span aria-hidden="true">/</span>
        {product.categoryName ? (
          <>
            <span>{product.categoryName}</span>
            <span aria-hidden="true">/</span>
          </>
        ) : null}
        <span aria-current="page">{product.pname}</span>
      </nav>

      <div className="detail__layout">
        <div className="detail__gallery">
          <div className="detail__main">
            {current ? (
              <img src={current} alt={product.pname} className="detail__image" />
            ) : (
              <div className="detail__image detail__image--placeholder" aria-hidden="true" />
            )}
          </div>

          {images.length > 1 && (
            <div className="detail__thumbs">
              {images.map((src, index) => (
                <button
                  key={src}
                  type="button"
                  className={`detail__thumb ${index === activeImage ? 'detail__thumb--active' : ''}`}
                  onClick={() => setActiveImage(index)}
                  aria-label={`View image ${index + 1} of ${images.length}`}
                >
                  <img src={src} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="detail__info">
          {product.categoryName && (
            <p className="detail__eyebrow">{product.categoryName}</p>
          )}
          <h1 className="detail__title">{product.pname}</h1>
          <p className="detail__price">{formatPrice(product.pprice)}</p>

          {product.pdescription && <p className="detail__text">{product.pdescription}</p>}

          <ul className="detail__specs">
            <li>
              <span>Category</span>
              <strong>{product.categoryName ?? 'Earrings'}</strong>
            </li>
            <li>
              <span>Photos</span>
              <strong>{images.length || 'None yet'}</strong>
            </li>
            <li>
              <span>Dispatch</span>
              <strong>2–4 working days</strong>
            </li>
          </ul>

          <div className="detail__actions">
            <div className="quantity">
              <span className="quantity__label">Quantity</span>
              <div className="quantity__control">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  aria-label="Decrease quantity"
                >
                  &minus;
                </button>
                <span aria-live="polite">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                  disabled={quantity >= 10}
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
            </div>

            <button
              type="button"
              className="btn btn--primary btn--lg"
              onClick={handleAdd}
              disabled={adding || busy}
            >
              {adding ? 'Adding…' : 'Add to Cart'}
            </button>
          </div>

          <ul className="detail__assurances">
            <li>Free shipping on orders over &#8377;999</li>
            <li>7-day returns on unworn pieces</li>
            <li>Cash on delivery is not available; payment is by Razorpay</li>
          </ul>
        </div>
      </div>

      {related.length > 0 && (
        <section className="section">
          <div className="section__head">
            <h2 className="section__title">You may also like</h2>
          </div>
          <div className="product-grid">
            {related.map((item) => (
              <ProductCard key={item.pid} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
