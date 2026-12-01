export default function Card({ children, className = "", ...rest }) {
  return (
    <div
      className={`rounded-[1.4rem] bg-white p-5 shadow-[0_1px_2px_rgba(6,48,31,.04)] ring-1 ring-green-dark/[0.04] sm:p-6 ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
