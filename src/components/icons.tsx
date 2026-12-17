export function XLogo({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-5-7.6L5.2 22H2l7.4-8.5L1 2h6.5l4.6 7 6.8-7zm-1.1 18h1.7L6.5 3.9H4.7L17.8 20z" />
    </svg>
  );
}
