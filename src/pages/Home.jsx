/**
 * src/pages/Home.jsx
 * ------------------------------------------------------------------
 * Hero -> categories -> product grid -> cart banner.
 *
 * Products and categories come from product-service. The filters here are
 * a convenience; the same results are reachable by reloading, and the
 * service does the actual filtering and sorting, so the grid never
 * disagrees with the database.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { categoryApi, productApi } from '../services/api'
import ProductCard from '../components/ProductCard'
import CartBanner from '../components/CartBanner'
import Spinner from '../components/Spinner'
import EmptyState from '../components/EmptyState'
import CheckoutOverlay from '../components/CheckoutOverlay'
import { useCart } from '../context/CartContext'

const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'name', label: 'Name A–Z' },
]

export default function Home() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [category, setCategory] = useState('')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('newest')
  const [loading, setLoading] = useState(true)
  const [categoriesLoading, setCategoriesLoading] = useState(true)
  const [error, setError] = useState(null)
  const { refresh: refreshCart } = useCart()

  useEffect(() => {
    setCategoriesLoading(true)
    categoryApi
      .list()
      .then((data) => setCategories(Array.isArray(data) ? data : []))
      .catch(() => setCategories([]))
      .finally(() => setCategoriesLoading(false))
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await productApi.list({ category, search, sort, limit: 60 })
      setProducts(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err.message)
      setProducts([])
    } finally {
      setLoading(false)
    }
  }, [category, search, sort])

  useEffect(() => {
    // Small debounce: typing should not fire a request per keystroke.
    const timer = setTimeout(load, search ? 300 : 0)
    return () => clearTimeout(timer)
  }, [load, search])

  // Keep the header badge honest after a successful payment elsewhere.
  useEffect(() => {
    refreshCart()
  }, [refreshCart])

  const heading = useMemo(() => {
    if (search) return `Results for “${search}”`
    const selected = categories.find((c) => String(c.cid) === String(category))
    return selected?.cname ?? 'The collection'
  }, [search, category, categories])

  return (
    <>
      <section className="hero">
        <div className="container hero__inner">
          <div className="hero__copy">
            <p className="hero__eyebrow">Handcrafted in Jaipur</p>
            <h1 className="hero__title">
              Earrings worth
              <br />
              <em>keeping</em>
            </h1>
            <p className="hero__text">
              Gold, kundan and freshwater pearl earrings made in small batches by
              karigars whose families have worked in silver for four generations.
            </p>
            <div className="hero__actions">
              <a href="#collection" className="btn btn--primary">
                Shop the collection
              </a>
              <a href="#categories" className="btn btn--ghost">
                Browse by category
              </a>
            </div>
            <ul className="hero__points">
              <li>Free shipping over &#8377;999</li>
              <li>7-day returns</li>
              <li>Secure Razorpay checkout</li>
            </ul>
          </div>
          <div className="hero__art">
            <div className="hero__disc">
              <img
                src="/images/hero-earring.jpg"
                alt="Aura Adorn handcrafted gold and pearl earrings"
                className="hero__img"
                loading="eager"
              />
            </div>
            <div className="hero__ring hero__ring--one" aria-hidden="true" />
            <div className="hero__ring hero__ring--two" aria-hidden="true" />
          </div>
        </div>
      </section>

      <section className="section" id="categories">
        <div className="container">
          <div className="section__head">
            <h2 className="section__title">Shop by category</h2>
            <p className="section__subtitle">
              Every style, from barely-there studs to wedding-weight chandeliers.
            </p>
          </div>

          {categoriesLoading ? (
            <Spinner label="Loading categories…" />
          ) : (
            <div className="category-grid">
              <button
                type="button"
                className={`category-card ${category === '' ? 'category-card--active' : ''}`}
                onClick={() => setCategory('')}
              >
                <span className="category-card__name">All</span>
                <span className="category-card__hint">Everything in the shop</span>
              </button>
              {categories.map((c) => (
                <button
                  key={c.cid}
                  type="button"
                  className={`category-card ${
                    String(c.cid) === String(category) ? 'category-card--active' : ''
                  }`}
                  onClick={() => setCategory(c.cid)}
                >
                  <span className="category-card__name">{c.cname}</span>
                  {c.cdescription && (
                    <span className="category-card__hint">{c.cdescription}</span>
                  )}
                  <span className="category-card__count">
                    {c.productCount} piece{c.productCount === 1 ? '' : 's'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="section section--tinted" id="collection">
        <div className="container">
          <div className="section__head section__head--row">
            <div>
              <h2 className="section__title">{heading}</h2>
              <p className="section__subtitle">
                {loading ? 'Fetching the latest pieces…' : `${products.length} piece(s) available`}
              </p>
            </div>

            <div className="filters">
              <label className="filters__field">
                <span className="sr-only">Search products</span>
                <input
                  type="search"
                  className="input"
                  placeholder="Search earrings…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>

              <label className="filters__field">
                <span className="sr-only">Sort products</span>
                <select
                  className="input"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  {SORTS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              {category !== '' && (
                <button
                  type="button"
                  className="btn btn--text"
                  onClick={() => setCategory('')}
                >
                  Clear category
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <Spinner label="Loading products…" />
          ) : error ? (
            <div className="panel panel--center">
              <h3 className="panel__title">We could not load the collection</h3>
              <p className="panel__text">{error}</p>
              <button type="button" className="btn btn--primary" onClick={load}>
                Try again
              </button>
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              title="Nothing matches that yet"
              message="Try a different search, or clear the filters to see the whole collection."
              action={
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => {
                    setSearch('')
                    setCategory('')
                  }}
                >
                  Reset filters
                </button>
              }
            />
          ) : (
            <div className="product-grid">
              {products.map((product) => (
                <ProductCard key={product.pid} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="section section--promise">
        <div className="container promise-grid">
          <div className="promise">
            <h3 className="promise__title">Made by hand</h3>
            <p className="promise__text">
              Each pair takes two to three days at a single workstation. Small
              variations are a signature, not a defect.
            </p>
          </div>
          <div className="promise">
            <h3 className="promise__title">Skin friendly</h3>
            <p className="promise__text">
              Nickel-free posts and 18k gold or sterling silver plating, so you can
              wear them all day.
            </p>
          </div>
          <div className="promise">
            <h3 className="promise__title">Easy returns</h3>
            <p className="promise__text">
              Seven days to change your mind, unworn and in the box. We pay the
              return pickup.
            </p>
          </div>
        </div>
      </section>

      <CartBanner />
      <CheckoutOverlay />
    </>
  )
}
