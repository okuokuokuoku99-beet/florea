export default function LogoMark({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path d="M32 58V30M32 48C20 39 13 42 8 46c5 9 14 10 24 4M32 43c9-9 17-9 24-5-4 10-13 13-24 11" />
      <path d="M31 33c-10-8-11-18-7-27 9 4 12 13 9 26M34 33c10-8 11-18 7-27-9 4-12 13-9 26" />
      <path d="M29 20c-7-4-8-10-5-16 6 3 9 8 7 15M35 20c7-4 8-10 5-16-6 3-9 8-7 15" />
      <circle cx="32" cy="21" r="2" />
    </svg>
  );
}
