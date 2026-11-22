import { useId } from "react";

/**
 * Icon SVG thương hiệu riêng biệt cho PhoBERT Grader.
 * Biểu trưng: Khung câu hỏi + 3 cột mức độ khó (Dễ / Trung bình / Khó) + tia AI NLP.
 */
export function BrandLogo({ className = "h-9 w-9" }) {
  const uid = useId().replace(/:/g, "");
  const bgId = `pg-bg-${uid}`;
  const shineId = `pg-shine-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      role="img"
      aria-label="Biểu trưng đánh giá độ khó"
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="55%" stopColor="#4338CA" />
          <stop offset="100%" stopColor="#312E81" />
        </linearGradient>
        <linearGradient id={shineId} x1="10" y1="6" x2="48" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
      <rect
        x="2.75"
        y="2.75"
        width="58.5"
        height="58.5"
        rx="15.25"
        stroke={`url(#${shineId})`}
        strokeWidth="1.5"
      />
      <path
        d="M15 18C15 14.6863 17.6863 12 21 12H43C46.3137 12 49 14.6863 49 18V36C49 39.3137 46.3137 42 43 42H29.5L21.5 49.5C20.55 50.39 19 49.72 19 48.42V42H21C17.6863 42 15 39.3137 15 36V18Z"
        fill="#FFFFFF"
        fillOpacity="0.12"
        stroke="#E0E7FF"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <rect x="21.5" y="29" width="5.5" height="8" rx="2.75" fill="#34D399" />
      <rect x="29.25" y="24" width="5.5" height="13" rx="2.75" fill="#FBBF24" />
      <rect x="37" y="18.5" width="5.5" height="18.5" rx="2.75" fill="#FB7185" />
      <path
        d="M49.5 10.5L50.85 13.65L54 15L50.85 16.35L49.5 19.5L48.15 16.35L45 15L48.15 13.65L49.5 10.5Z"
        fill="#FDE68A"
      />
    </svg>
  );
}
