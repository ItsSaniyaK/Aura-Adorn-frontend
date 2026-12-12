/**
 * src/context/CheckoutContext.jsx
 * ------------------------------------------------------------------
 * The checkout sequence, owned in one place so the button that starts it
 * and the panel that reports its progress cannot disagree:
 *
 *   1. POST /api/orders/create         cart  -> order, status CREATED
 *   2. POST /api/payment/create-order  order -> Razorpay order
 *   3. open the Razorpay popup          customer pays
 *   4. POST /api/payment/verify         server recomputes the signature
 *        verified     -> order SUCCESS, cart emptied by the backend
 *        not verified -> order FAILED, cart kept so they can retry
 *
 * Step 4 is the ONLY thing that reports success. A closed popup is not a
 * payment, and the browser's own claim is never trusted.
 */
import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { orderApi, paymentApi, RAZORPAY_KEY_ID } from '../services/api'
import { useAuth } from './AuthContext'
import { useCart } from './CartContext'
import { useToast } from './ToastContext'
import { useRazorpay } from '../hooks/useRazorpay'

export const CHECKOUT_STEPS = {
  IDLE: 'idle',
  CREATING_ORDER: 'creating-order',
  STARTING_PAYMENT: 'starting-payment',
  AWAITING_PAYMENT: 'awaiting-payment',
  VERIFYING: 'verifying',
  SUCCESS: 'success',
  FAILED: 'failed',
}

const STEP_TEXT = {
  [CHECKOUT_STEPS.CREATING_ORDER]: 'Creating your order…',
  [CHECKOUT_STEPS.STARTING_PAYMENT]: 'Opening secure checkout…',
  [CHECKOUT_STEPS.VERIFYING]: 'Verifying your payment…',
}

const CheckoutContext = createContext(null)

export function CheckoutProvider({ children }) {
  const { isAuthenticated, user } = useAuth()
  const { refresh } = useCart()
  const toast = useToast()
  const { openCheckout, opening, setOrderContext } = useRazorpay()

  const [step, setStep] = useState(CHECKOUT_STEPS.IDLE)
  const [orderId, setOrderId] = useState(null)
  const [error, setError] = useState(null)

  const reset = useCallback(() => {
    setStep(CHECKOUT_STEPS.IDLE)
    setOrderId(null)
    setError(null)
  }, [])

  const checkout = useCallback(async () => {
    if (!isAuthenticated) {
      toast.info('Please sign in to check out.')
      return
    }
    if (opening) return

    setError(null)

    try {
      // 1. cart -> order
      setStep(CHECKOUT_STEPS.CREATING_ORDER)
      const order = await orderApi.create()
      setOrderId(order.orderId)
      setOrderContext({ orderId: order.orderId, username: user?.username, email: user?.email })

      // 2. order -> Razorpay order. The backend reads the amount itself,
      //    so the browser cannot influence what is charged.
      setStep(CHECKOUT_STEPS.STARTING_PAYMENT)
      const razorpay = await paymentApi.createOrder(order.orderId)

      const keyId = razorpay?.razorpayKeyId || RAZORPAY_KEY_ID
      if (!keyId) {
        throw new Error('Payments are not configured yet. Please contact support.')
      }

      setStep(CHECKOUT_STEPS.AWAITING_PAYMENT)

      // 3. hand control to Razorpay
      await openCheckout(
        {
          razorpayOrderId: razorpay.razorpayOrderId,
          razorpayKeyId: keyId,
          amount: razorpay.amount,
          currency: razorpay.currency,
          brandName: razorpay.brandName,
          receipt: razorpay.receipt,
        },

        // ---- Razorpay says the customer paid ----
        async (response) => {
          setStep(CHECKOUT_STEPS.VERIFYING)
          try {
            const result = await paymentApi.verify(response)
            if (result?.verified) {
              setStep(CHECKOUT_STEPS.SUCCESS)
              toast.success(result.message ?? 'Payment successful.')
            } else {
              setStep(CHECKOUT_STEPS.FAILED)
              const message = result?.message ?? 'Payment failed. Please try again.'
              setError(message)
              toast.error(message)
            }
          } catch (err) {
            setStep(CHECKOUT_STEPS.FAILED)
            setError(err.message)
            toast.error(err.message)
          } finally {
            // The backend empties the cart on SUCCESS; re-read it so the
            // header badge and the banner are right immediately.
            await refresh()
          }
        },

        // ---- payment failed, or the popup was closed ----
        async (failure) => {
          const cancelled = failure?.code === 'CANCELLED'
          setStep(CHECKOUT_STEPS.FAILED)
          setError(
            cancelled
              ? 'Checkout was cancelled. Your cart is unchanged.'
              : failure?.description ?? 'Payment failed. Please try again.'
          )
          if (!cancelled) {
            toast.error(failure?.description ?? 'Payment failed. Please try again.')
          }
          // The order stays CREATED and the cart is untouched, so the
          // customer can simply press Checkout again.
          await refresh()
        }
      )
    } catch (err) {
      setStep(CHECKOUT_STEPS.FAILED)
      setError(err.message)
      toast.error(err.message)
      await refresh()
    }
  }, [isAuthenticated, opening, openCheckout, setOrderContext, toast, refresh, user])

  const value = useMemo(
    () => ({
      step,
      orderId,
      error,
      stepText: STEP_TEXT[step] ?? '',
      isWorking:
        step === CHECKOUT_STEPS.CREATING_ORDER ||
        step === CHECKOUT_STEPS.STARTING_PAYMENT ||
        step === CHECKOUT_STEPS.VERIFYING,
      isBusy: opening,
      isSuccess: step === CHECKOUT_STEPS.SUCCESS,
      isFailed: step === CHECKOUT_STEPS.FAILED,
      isActive: step !== CHECKOUT_STEPS.IDLE,
      checkout,
      reset,
    }),
    [step, orderId, error, opening, checkout, reset]
  )

  return <CheckoutContext.Provider value={value}>{children}</CheckoutContext.Provider>
}

export function useCheckout() {
  const context = useContext(CheckoutContext)
  if (!context) {
    throw new Error('useCheckout must be used inside <CheckoutProvider>')
  }
  return context
}
