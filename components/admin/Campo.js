export default function Campo({
  id,
  etiqueta,
  ayuda,
  error,
  className = "",
  children
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{etiqueta}</label>
      {children}
      {ayuda && !error && <p className="help">{ayuda}</p>}
      {error && (
        <p
          id={id ? `${id}-error` : undefined}
          role="alert"
          className="mt-1.5 text-xs font-medium text-red-700"
        >
          {error}
        </p>
      )}
    </div>
  );
}
