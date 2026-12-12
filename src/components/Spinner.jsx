/**
 * src/components/Spinner.jsx
 * A labelled loading state. `label` matters: an unlabelled spinner tells a
 * screen-reader user nothing about what is happening.
 */
export default function Spinner({ label = 'Loading…', inline = false }) {
  return (
    <div className={inline ? 'spinner spinner--inline' : 'spinner'} role="status">
      <span className="spinner__ring" aria-hidden="true" />
      <span className="spinner__label">{label}</span>
    </div>
  )
}
