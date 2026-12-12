/**
 * src/components/ScrollToTop.jsx
 * ------------------------------------------------------------------
 * Restores the scroll position on navigation.
 *
 * WITHOUT THIS
 *   A router swaps the page component in place; the browser never
 *   "navigates" in the document sense, so the scroll offset from the
 *   previous page is kept. You click "Cart" from halfway down the
 *   product grid and land halfway down the cart page. On mobile, where
 *   the grid is many screens long, that reads as a blank page.
 *
 * HASH ANCHORS
 *   The header links to /#categories and /#collection. Those are
 *   same-page anchors, and pushState navigation does not make the browser
 *   scroll to a fragment, so the same rule would leave the visitor at the
 *   top staring at the hero instead of the section they asked for. Hence:
 *   jump to the element when the URL names one, go to the top when it
 *   does not.
 */
import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

export default function ScrollToTop() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) {
      // The target may not exist yet on the first paint of a new route, so
      // this runs after the browser has laid the new page out.
      const target = document.querySelector(hash)
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return
      }
    }

    window.scrollTo(0, 0)
  }, [pathname, hash])

  return null
}
