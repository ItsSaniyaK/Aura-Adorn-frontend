/**
 * src/components/EmptyState.jsx
 * Shared "nothing here yet" panel, so every empty list looks the same.
 */
export default function EmptyState({ title, message, action }) {
  return (
    <div className="empty">
      <span className="empty__glyph" aria-hidden="true">
        &#9670;
      </span>
      <h2 className="empty__title">{title}</h2>
      {message && <p className="empty__message">{message}</p>}
      {action}
    </div>
  )
}
