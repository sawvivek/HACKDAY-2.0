export default function NetraGraphLogo({ className = 'h-6 w-6' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Cyber-eye & connected bank network mark */}
      <path
        d="M8 32C14.5 20.5 22.4 16 32 16C41.6 16 49.5 20.5 56 32C49.5 43.5 41.6 48 32 48C22.4 48 14.5 43.5 8 32Z"
        fill="rgba(5, 11, 36, 0.35)"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path
        d="M18 32L32 22L46 32L32 42L18 32Z"
        stroke="#a5f3fc"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="32" r="3.4" fill="#67e8f9" />
      <circle cx="46" cy="32" r="3.4" fill="#e9d5ff" />
      <circle
        cx="32"
        cy="32"
        r="6.2"
        fill="#22d3ee"
        stroke="#ffffff"
        strokeWidth="2"
      />
      <circle cx="32" cy="32" r="2.2" fill="#040817" />
    </svg>
  );
}
