/**
 * src/pages/NotFound.jsx
 * Shown for any URL that does not exist. A dead end with a way out, rather
 * than a browser error page.
 */
import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="container narrow">
      <div className="panel panel--center">
        <p className="panel__eyebrow">404</p>
        <h1 className="panel__title">We could not find that page</h1>
        <p className="panel__text">
          The link may be old, or the piece may have been retired from the collection.
        </p>
        <div className="panel__actions">
          <Link to="/" className="btn btn--primary">
            Back to the shop
          </Link>
          <Link to="/#collection" className="btn btn--ghost">
            Browse the collection
          </Link>
        </div>
      </div>
    </div>
  )
}
