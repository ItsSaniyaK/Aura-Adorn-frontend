/**
 * src/context/ToastContext.jsx
 * ------------------------------------------------------------------
 * One small, unobtrusive way to say "Added to cart" or "Payment failed".
 *
 * A single provider owns the queue, so any component can push a message
 * without threading a callback through the tree.
 */
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'

const ToastContext = createContext(null)

const DEFAULT_DURATION = 4000

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  // Monotonic id: two toasts in the same millisecond must not collide.
  const nextId = useRef(1)

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const notify = useCallback(
    (message, type = 'info', duration = DEFAULT_DURATION) => {
      if (!message) return
      const id = nextId.current++
      setToasts((current) => [...current, { id, message, type }])
      if (duration > 0) {
        setTimeout(() => dismiss(id), duration)
      }
    },
    [dismiss]
  )

  const value = useMemo(
    () => ({
      notify,
      dismiss,
      success: (message) => notify(message, 'success'),
      error: (message) => notify(message, 'error', 6000),
      info: (message) => notify(message, 'info'),
    }),
    [notify, dismiss]
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast--${toast.type}`}>
            <span className="toast__message">{toast.message}</span>
            <button
              type="button"
              className="toast__close"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
            >
              &times;
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast must be used inside <ToastProvider>')
  }
  return context
}
