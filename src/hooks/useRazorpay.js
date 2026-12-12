/**
 * src/hooks/useRazorpay.js
 * ------------------------------------------------------------------
 * Loads Razorpay's checkout script on demand and opens the popup.
 *
 * The script is fetched from Razorpay's CDN, which is the officially
 * supported way to use Checkout. It is added to the page the first time a
 * customer actually reaches checkout, not on every page load, so visitors
 * who only browse never download it.
 *
 * WHAT IS PASSED TO window.Razorpay
 *   key            the PUBLIC key id
 *   amount         in PAISE (the backend already converted rupees)
 *   order_id       the Razorpay order id
 *   handler        receives razorpay_payment_id + razorpay_signature and
 *                  hands them to the backend for verification
 *
 * The `key_secret` is never needed here, never sent to this module, and
 * is not in any VITE_ variable. The browser cannot produce a valid
 * signature, which is exactly why the server recomputes it.
 */
import { useCallback, useRef, useState } from 'react'

const SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js'

let scriptPromise = null

/** Loads the checkout script once and resolves when window.Razorpay exists. */
function loadCheckoutScript() {
  if (window.Razorpay) {
    return Promise.resolve(true)
  }
  if (scriptPromise) {
    return scriptPromise
  }

  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_SRC
    script.async = true
    script.onload = () => resolve(true)
    script.onerror = () => {
      // Allow a retry: a flaky network should not permanently break
      // checkout for the rest of the session.
      scriptPromise = null
      reject(new Error('We could not load the secure checkout. Please try again.'))
    }
    document.body.appendChild(script)
  })

  return scriptPromise
}

export function useRazorpay() {
  const [opening, setOpening] = useState(false)
  // Kept in a ref so a re-render mid-checkout cannot lose the order id.
  const activeOrder = useRef(null)

  const openCheckout = useCallback(async ({ razorpayOrderId, razorpayKeyId, amount, currency, brandName, receipt }, onSuccess, onFailure) => {
    setOpening(true)
    try {
      await loadCheckoutScript()

      if (!window.Razorpay) {
        throw new Error('Secure checkout is unavailable right now. Please try again.')
      }

      const razorpay = new window.Razorpay({
        key: razorpayKeyId,
        amount: Math.round(Number(amount) * 100), // convert rupees from backend to paise
        currency: currency ?? 'INR',
        name: brandName ?? 'Aura Adorn',
        description: `Order ${receipt ?? razorpayOrderId}`,
        order_id: razorpayOrderId,
        prefill: {
          name: activeOrder.current?.username ?? '',
          email: activeOrder.current?.email ?? '',
        },
        notes: {
          order_id: activeOrder.current?.orderId ?? '',
        },
        theme: {
          color: '#b08d57',
        },
        modal: {
          // Closing the popup without paying is not an error, so
          // ondismiss simply reports "cancelled" and the order stays
          // CREATED until the customer tries again.
          ondismiss: () => {
            setOpening(false)
            onFailure?.({ code: 'CANCELLED', description: 'Payment was cancelled.' })
          },
        },
        handler: (response) => {
          setOpening(false)
          onSuccess?.({
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
          })
        },
      })

      razorpay.on('payment.failed', (response) => {
        setOpening(false)
        onFailure?.({
          code: response?.error?.code ?? 'PAYMENT_FAILED',
          description:
            response?.error?.description ?? 'The payment did not go through. Please try again.',
        })
      })

      razorpay.open()
      return true
    } catch (err) {
      setOpening(false)
      onFailure?.({ code: 'CHECKOUT_UNAVAILABLE', description: err.message })
      return false
    }
  }, [])

  return { openCheckout, opening, setOrderContext: (ctx) => (activeOrder.current = ctx) }
}
