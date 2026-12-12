/**
 * src/pages/Admin.jsx
 * ------------------------------------------------------------------
 * Administrator console: the catalogue and order reconciliation.
 *
 * Everything here is behind an ADMIN check in the backend, not just in the
 * router -- a customer who edits this URL gets a 403, not the page.
 *
 * An admin can settle an order that is stuck in CREATED, which happens when
 * a customer paid but the browser closed before the verification call came
 * back. That is the one place a human legitimately marks an order paid, and
 * it is recorded as such.
 */
import { useCallback, useEffect, useState } from 'react'
import { categoryApi, orderApi, productApi } from '../services/api'
import { useToast } from '../context/ToastContext'
import Spinner from '../components/Spinner'
import { formatDate, formatPrice } from '../utils/format'

const TABS = [
  { id: 'products', label: 'Products' },
  { id: 'categories', label: 'Categories' },
  { id: 'orders', label: 'Orders' },
]

const EMPTY_PRODUCT = {
  pid: null,
  pname: '',
  pprice: '',
  pdescription: '',
  pcategoryid: '',
  images: '',
}

const EMPTY_CATEGORY = { cid: null, cname: '', cdescription: '' }

export default function Admin() {
  const toast = useToast()
  const [tab, setTab] = useState('products')

  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)

  const [productForm, setProductForm] = useState(EMPTY_PRODUCT)
  const [categoryForm, setCategoryForm] = useState(EMPTY_CATEGORY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [productData, categoryData] = await Promise.all([
        productApi.list({ limit: 100, sort: 'newest' }),
        categoryApi.list(),
      ])
      setProducts(Array.isArray(productData) ? productData : [])
      setCategories(Array.isArray(categoryData) ? categoryData : [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      // The admin listing is a separate endpoint, not the admin's own
      // history: /api/orders returns the caller's orders, so an admin would
      // only ever see theirs. This one is ADMIN-gated on the server.
      const data = await orderApi.adminOrders(100)
      setOrders(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err.message)
      setOrders([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (tab === 'orders') {
      loadOrders()
    } else {
      load()
    }
  }, [tab, load, loadOrders])

  // ---------------------------------------------------------------- products

  function editProduct(product) {
    setProductForm({
      pid: product.pid,
      pname: product.pname,
      pprice: product.pprice,
      pdescription: product.pdescription ?? '',
      pcategoryid: product.categoryId ?? '',
      images: (product.images ?? []).join('\n'),
    })
    setError(null)
  }

  function resetProductForm() {
    setProductForm(EMPTY_PRODUCT)
  }

  async function submitProduct(event) {
    event.preventDefault()
    setError(null)

    const price = Number(productForm.pprice)
    if (!Number.isFinite(price) || price < 1) {
      setError('Please enter a price of at least 1.')
      return
    }
    if (!productForm.pcategoryid) {
      setError('Please choose a category.')
      return
    }

    setSaving(true)
    try {
      const payload = {
        pname: productForm.pname.trim(),
        pprice: price,
        pdescription: productForm.pdescription.trim() || null,
        pcategoryid: Number(productForm.pcategoryid),
        // One URL per line. Blank lines are dropped so a stray newline does
        // not become an empty <img src>.
        images: productForm.images
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
      }

      if (productForm.pid) {
        await productApi.update(productForm.pid, payload)
        toast.success('Product updated.')
      } else {
        await productApi.create(payload)
        toast.success('Product created.')
      }
      resetProductForm()
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function removeProduct(product) {
    if (!window.confirm(`Delete "${product.pname}"? This cannot be undone.`)) {
      return
    }
    try {
      await productApi.remove(product.pid)
      toast.info('Product deleted.')
      if (productForm.pid === product.pid) resetProductForm()
      await load()
    } catch (err) {
      toast.error(err.message)
    }
  }

  // -------------------------------------------------------------- categories

  async function submitCategory(event) {
    event.preventDefault()
    setError(null)
    setSaving(true)
    try {
      const payload = {
        cname: categoryForm.cname.trim(),
        cdescription: categoryForm.cdescription.trim() || null,
      }
      if (categoryForm.cid) {
        await categoryApi.update(categoryForm.cid, payload)
        toast.success('Category updated.')
      } else {
        await categoryApi.create(payload)
        toast.success('Category created.')
      }
      setCategoryForm(EMPTY_CATEGORY)
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function removeCategory(category) {
    if (!window.confirm(`Delete "${category.cname}"?`)) {
      return
    }
    try {
      await categoryApi.remove(category.cid)
      toast.info('Category deleted.')
      await load()
    } catch (err) {
      toast.error(err.message)
    }
  }

  // ------------------------------------------------------------------ orders

  async function settleOrder(order, status) {
    const verb = status === 'SUCCESS' ? 'confirm as paid' : 'mark as failed'
    if (!window.confirm(`Order #${order.oid}: ${verb}?`)) {
      return
    }
    try {
      await orderApi.setStatus(order.oid, status)
      toast.success(`Order #${order.oid} updated.`)
      await loadOrders()
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <div className="container page">
      <h1 className="page__title">Admin console</h1>
      <p className="page__subtitle">
        Catalogue management and payment reconciliation.
      </p>

      <nav className="tabs" aria-label="Admin sections">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`tab ${tab === item.id ? 'tab--active' : ''}`}
            onClick={() => setTab(item.id)}
            aria-current={tab === item.id ? 'page' : undefined}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {error && (
        <div className="alert alert--error" role="alert">
          {error}
        </div>
      )}

      {loading && <Spinner label="Loading…" />}

      {/* ------------------------------------------------------ products tab */}
      {!loading && tab === 'products' && (
        <div className="admin-grid">
          <section className="admin__list">
            <h2 className="admin__heading">Catalogue ({products.length})</h2>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Category</th>
                  <th scope="col">Price</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.pid}>
                    <td>{product.pname}</td>
                    <td>{product.categoryName ?? '—'}</td>
                    <td>{formatPrice(product.pprice)}</td>
                    <td className="table__actions">
                      <button
                        type="button"
                        className="btn btn--text btn--sm"
                        onClick={() => editProduct(product)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn--text btn--sm btn--danger"
                        onClick={() => removeProduct(product)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
                {products.length === 0 && (
                  <tr>
                    <td colSpan={4} className="table__empty">
                      No products yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>

          <aside className="admin__form-wrap">
            <h2 className="admin__heading">
              {productForm.pid ? `Edit product #${productForm.pid}` : 'New product'}
            </h2>

            <form className="form" onSubmit={submitProduct}>
              <label className="form__field">
                <span className="form__label">Name</span>
                <input
                  className="input"
                  type="text"
                  value={productForm.pname}
                  onChange={(e) =>
                    setProductForm((f) => ({ ...f, pname: e.target.value }))
                  }
                  required
                  minLength={2}
                  maxLength={200}
                />
              </label>

              <label className="form__field">
                <span className="form__label">Price (&#8377;)</span>
                <input
                  className="input"
                  type="number"
                  step="0.01"
                  min="1"
                  value={productForm.pprice}
                  onChange={(e) =>
                    setProductForm((f) => ({ ...f, pprice: e.target.value }))
                  }
                  required
                />
              </label>

              <label className="form__field">
                <span className="form__label">Category</span>
                <select
                  className="input"
                  value={productForm.pcategoryid}
                  onChange={(e) =>
                    setProductForm((f) => ({ ...f, pcategoryid: e.target.value }))
                  }
                  required
                >
                  <option value="">Choose…</option>
                  {categories.map((category) => (
                    <option key={category.cid} value={category.cid}>
                      {category.cname}
                    </option>
                  ))}
                </select>
              </label>

              <label className="form__field">
                <span className="form__label">Description</span>
                <textarea
                  className="input input--area"
                  rows={3}
                  value={productForm.pdescription}
                  onChange={(e) =>
                    setProductForm((f) => ({ ...f, pdescription: e.target.value }))
                  }
                  maxLength={1000}
                />
              </label>

              <label className="form__field">
                <span className="form__label">Image URLs (one per line, max 6)</span>
                <textarea
                  className="input input--area"
                  rows={3}
                  value={productForm.images}
                  onChange={(e) =>
                    setProductForm((f) => ({ ...f, images: e.target.value }))
                  }
                  placeholder="https://…"
                />
              </label>

              <div className="form__actions">
                <button type="submit" className="btn btn--primary" disabled={saving}>
                  {saving ? 'Saving…' : productForm.pid ? 'Save changes' : 'Create product'}
                </button>
                {productForm.pid && (
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={resetProductForm}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </aside>
        </div>
      )}

      {/* ---------------------------------------------------- categories tab */}
      {!loading && tab === 'categories' && (
        <div className="admin-grid">
          <section className="admin__list">
            <h2 className="admin__heading">Categories ({categories.length})</h2>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Products</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {categories.map((category) => (
                  <tr key={category.cid}>
                    <td>
                      {category.cname}
                      {category.cdescription && (
                        <span className="table__sub">{category.cdescription}</span>
                      )}
                    </td>
                    <td>{category.productCount}</td>
                    <td className="table__actions">
                      <button
                        type="button"
                        className="btn btn--text btn--sm"
                        onClick={() =>
                          setCategoryForm({
                            cid: category.cid,
                            cname: category.cname,
                            cdescription: category.cdescription ?? '',
                          })
                        }
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn--text btn--sm btn--danger"
                        onClick={() => removeCategory(category)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
                {categories.length === 0 && (
                  <tr>
                    <td colSpan={3} className="table__empty">
                      No categories yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>

          <aside className="admin__form-wrap">
            <h2 className="admin__heading">
              {categoryForm.cid ? `Edit category #${categoryForm.cid}` : 'New category'}
            </h2>
            <form className="form" onSubmit={submitCategory}>
              <label className="form__field">
                <span className="form__label">Name</span>
                <input
                  className="input"
                  type="text"
                  value={categoryForm.cname}
                  onChange={(e) => setCategoryForm((f) => ({ ...f, cname: e.target.value }))}
                  required
                  minLength={2}
                  maxLength={120}
                />
              </label>
              <label className="form__field">
                <span className="form__label">Description</span>
                <textarea
                  className="input input--area"
                  rows={3}
                  value={categoryForm.cdescription}
                  onChange={(e) =>
                    setCategoryForm((f) => ({ ...f, cdescription: e.target.value }))
                  }
                  maxLength={500}
                />
              </label>
              <div className="form__actions">
                <button type="submit" className="btn btn--primary" disabled={saving}>
                  {saving ? 'Saving…' : categoryForm.cid ? 'Save changes' : 'Create category'}
                </button>
                {categoryForm.cid && (
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => setCategoryForm(EMPTY_CATEGORY)}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </aside>
        </div>
      )}

      {/* -------------------------------------------------------- orders tab */}
      {!loading && tab === 'orders' && (
        <section className="admin__list">
          <h2 className="admin__heading">
            Orders awaiting a decision ({orders.filter((o) => o.status === 'CREATED').length}{' '}
            of {orders.length})
          </h2>
          <p className="admin__note">
            An order sits in <code>CREATED</code> when it was placed but the payment was
            never confirmed — usually because the browser closed before Razorpay returned.
            Confirm one only if you have seen the money arrive in the Razorpay dashboard.
          </p>

          <table className="table">
            <thead>
              <tr>
                <th scope="col">Order</th>
                <th scope="col">Customer</th>
                <th scope="col">Placed</th>
                <th scope="col">Total</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.oid}>
                  <td>#{order.oid}</td>
                  <td>#{order.userid}</td>
                  <td>{formatDate(order.createdAt)}</td>
                  <td>{formatPrice(order.totalAmount)}</td>
                  <td>
                    <span
                      className={`status status--${
                        order.status === 'SUCCESS'
                          ? 'success'
                          : order.status === 'FAILED'
                            ? 'error'
                            : 'warning'
                      }`}
                    >
                      {order.status}
                    </span>
                  </td>
                  <td className="table__actions">
                    {order.status === 'CREATED' ? (
                      <>
                        <button
                          type="button"
                          className="btn btn--text btn--sm"
                          onClick={() => settleOrder(order, 'SUCCESS')}
                        >
                          Confirm paid
                        </button>
                        <button
                          type="button"
                          className="btn btn--text btn--sm btn--danger"
                          onClick={() => settleOrder(order, 'FAILED')}
                        >
                          Mark failed
                        </button>
                      </>
                    ) : (
                      <span className="table__sub">Settled</span>
                    )}
                  </td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={6} className="table__empty">
                    No orders to show.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}
