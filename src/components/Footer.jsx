/**
 * src/components/Footer.jsx
 */
import { Link } from 'react-router-dom'

export default function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="footer">
      <div className="container footer__inner">
        <div className="footer__brand">
          <span className="brand__name">Aura Adorn</span>
          <p>
            Handcrafted earrings in gold, kundan and pearls. Designed in Jaipur,
            made to be worn every day and remembered for years.
          </p>
        </div>

        <div className="footer__column">
          <h3 className="footer__heading">Shop</h3>
          <Link to="/#collection">All earrings</Link>
          <Link to="/#categories">Categories</Link>
          <Link to="/cart">Your cart</Link>
          <Link to="/orders">Order history</Link>
        </div>

        <div className="footer__column">
          <h3 className="footer__heading">Account</h3>
          <Link to="/login">Sign in</Link>
          <Link to="/signup">Create an account</Link>
          <Link to="/account">Your profile</Link>
        </div>

        <div className="footer__column">
          <h3 className="footer__heading">Care</h3>
          <span>Free shipping over &#8377;999</span>
          <span>Secure checkout by Razorpay</span>
          <span>7-day easy returns</span>
        </div>
      </div>

      <div className="container footer__legal">
        <span>&copy; {year} Aura Adorn Fine Earrings. All rights reserved.</span>
        <span className="footer__note">
          A demonstration project. No real orders are fulfilled.
        </span>
      </div>
    </footer>
  )
}
