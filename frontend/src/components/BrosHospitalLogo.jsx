// Logo resmi BROS Hospital (RSU Bali Royal).
import { useState } from 'react';

export default function BrosHospitalLogo({ size = 'md', className = '' }) {
  const [imgFailed, setImgFailed] = useState(false);

  const dimensions =
    size === 'sm'
      ? 'h-9 w-auto'
      : size === 'lg'
      ? 'h-20 sm:h-24 w-auto'
      : 'h-12 w-auto';

  if (!imgFailed) {
    return (
      <img
        src="/rs-bali-royal20220211.jpeg"
        alt="Logo BROS Hospital - RSU Bali Royal"
        onError={() => setImgFailed(true)}
        className={`${dimensions} object-contain select-none ${className}`}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 340 185"
      className={`${dimensions} select-none ${className}`}
      role="img"
      aria-label="Logo BROS Hospital"
    >
      <text
        x="14"
        y="94"
        fill="#2e7d5b"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontStyle="italic"
        fontWeight="700"
        fontSize="94"
      >
        B
      </text>
      <text
        x="79"
        y="94"
        fill="#2e7d5b"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontStyle="italic"
        fontWeight="700"
        fontSize="94"
      >
        R
      </text>

      <g transform="translate(198, 54)">
        <circle cx="0" cy="0" r="43" fill="#c59b5f" />
        <path
          d="M -31 24 C -36 -8, -8 -34, 34 -26 C 14 -18, 22 14, -4 34 C -15 39, -25 34, -31 24 Z"
          fill="#2e7d5b"
        />
        <path
          d="M -27 16 C -14 -4, 4 -14, 32 -23"
          fill="none"
          stroke="#c59b5f"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <path
          d="M -12 22 C -14 11, -3 6, 4 12 C 9 16, 4 24, -1 21 C -4 19, -2 14, 1 15"
          fill="none"
          stroke="#ffffff"
          strokeWidth="3.6"
          strokeLinecap="round"
        />
        <circle cx="-6" cy="27" r="3" fill="#ffffff" />
      </g>

      <text
        x="252"
        y="94"
        fill="#2e7d5b"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontStyle="italic"
        fontWeight="700"
        fontSize="94"
      >
        S
      </text>

      <path
        d="M 118 116 Q 168 103 218 116 T 296 112"
        fill="none"
        stroke="#2e7d5b"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M 134 125 Q 182 113 228 125 T 286 121"
        fill="none"
        stroke="#c59b5f"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M 148 134 Q 192 123 236 134 T 274 131"
        fill="none"
        stroke="#2e7d5b"
        strokeWidth="3.8"
        strokeLinecap="round"
      />

      <text
        x="170"
        y="170"
        textAnchor="middle"
        fill="#2e7d5b"
        fontFamily="Arial, Helvetica, sans-serif"
        fontWeight="600"
        fontSize="24"
        letterSpacing="16"
      >
        HOSPITAL
      </text>
    </svg>
  );
}
