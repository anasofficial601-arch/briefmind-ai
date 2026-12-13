export default function BrandMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-md bg-[#18181B] text-white ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 20 20"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-4 w-4"
      >
        <rect
          x="3.5"
          y="3.5"
          width="13"
          height="13"
          rx="2"
          stroke="currentColor"
          strokeWidth="1.75"
        />
        <path
          d="M6.75 7.5H13.25M6.75 10.5H13.25M6.75 13.25H10.5"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
