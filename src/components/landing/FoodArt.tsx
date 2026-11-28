export type FoodName =
  | 'pizza'
  | 'biryani'
  | 'pasta'
  | 'tacos'
  | 'sushi'
  | 'salad'
  | 'padthai'
  | 'avocado'
  | 'yogurt'
  | 'burger';

/**
 * A single, consistent food illustration set. Using one SVG family instead of
 * platform emoji keeps the landing page looking the same on every device.
 */
export function FoodArt({
  name,
  size = 28,
  className = '',
}: {
  name: FoodName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={`food-art food-art-${name} ${className}`.trim()}
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="32" cy="56" rx="21" ry="4.5" fill="rgba(20, 33, 29, 0.12)" />
      {name === 'pizza' && (
        <g>
          <circle cx="32" cy="31" r="24" fill="#f1c98d" />
          <circle cx="32" cy="31" r="19.5" fill="#e86f45" />
          <circle cx="32" cy="31" r="15.5" fill="#f6c667" />
          <circle cx="25" cy="25" r="4.3" fill="#d95532" opacity="0.72" />
          <circle cx="38" cy="23" r="3.4" fill="#d95532" opacity="0.72" />
          <circle cx="39" cy="37" r="4.1" fill="#d95532" opacity="0.72" />
          <circle cx="26" cy="38" r="3" fill="#d95532" opacity="0.62" />
          <path d="M22 33c3-4 7-3 8 0-3 3-6 3-8 0Z" fill="#3c9b6d" />
          <path d="M34 28c3-3 6-2 7 1-2 3-5 2-7-1Z" fill="#3c9b6d" />
          <path d="M31 39c2-3 5-3 6 0-2 2-4 2-6 0Z" fill="#4aab77" />
        </g>
      )}
      {name === 'biryani' && (
        <g>
          <path d="M8 28h48l-5 20a7 7 0 0 1-7 6H20a7 7 0 0 1-7-6L8 28Z" fill="#f2e7d7" />
          <path d="M10 28h44l-2 6H12l-2-6Z" fill="#fffaf0" />
          <path d="M17 30c2-9 9-14 16-14 9 0 15 6 17 14H17Z" fill="#f8d9a8" />
          <circle cx="23" cy="29" r="3" fill="#e9b96e" opacity="0.8" />
          <circle cx="33" cy="24" r="3.4" fill="#d9954f" />
          <circle cx="41" cy="29" r="2.7" fill="#e9b96e" opacity="0.8" />
          <circle cx="29" cy="31" r="2" fill="#4a9d64" />
          <circle cx="38" cy="25" r="1.7" fill="#4a9d64" />
          <path d="M28 17c2-2 5-2 7 0" stroke="#f7eddc" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {name === 'pasta' && (
        <g>
          <path d="M9 32h46l-5 16a7 7 0 0 1-7 6H21a7 7 0 0 1-7-6L9 32Z" fill="#f5eadc" />
          <path d="M12 32h40l-2 7H14l-2-7Z" fill="#fffaf1" />
          <path d="M18 28c1-6 4-9 7-6 2 2 0 5 3 7s5-5 8-4 1 6 4 7 4-4 6-2" fill="none" stroke="#efc46f" strokeWidth="4.4" strokeLinecap="round" />
          <circle cx="24" cy="24" r="4.4" fill="#c96843" />
          <circle cx="41" cy="21" r="4.8" fill="#c96843" />
          <path d="M37 29c2-3 5-2 5 1-2 2-4 1-5-1Z" fill="#4a9d64" />
        </g>
      )}
      {name === 'tacos' && (
        <g>
          <path d="M7 43c2-19 13-31 25-31s23 12 25 31H7Z" fill="#f0c478" />
          <path d="M12 40c2-14 10-23 20-23s18 9 20 23H12Z" fill="#f9db9e" />
          <path d="M13 34c8-5 15-6 22-4 4 1 7 1 10 0l3 7c-8 4-17 3-23 0-4-2-8-1-12 1v-4Z" fill="#d76b42" />
          <path d="M18 30c2-4 6-5 9-2l-3 5-6-3Z" fill="#4a9d64" />
          <path d="M34 27c3-3 7-2 8 1l-5 4-3-5Z" fill="#5caf78" />
          <circle cx="28" cy="33" r="2.4" fill="#f6d97d" />
          <circle cx="41" cy="35" r="2" fill="#f6d97d" />
        </g>
      )}
      {name === 'sushi' && (
        <g>
          <path d="M8 43c3-8 11-12 24-12s21 4 24 12H8Z" fill="#e8e3d7" />
          <rect x="14" y="27" width="17" height="13" rx="6" fill="#fffdf6" />
          <rect x="14" y="24" width="17" height="8" rx="4" fill="#ff8a64" />
          <rect x="33" y="31" width="17" height="12" rx="5.5" fill="#fffdf6" />
          <rect x="33" y="28" width="17" height="8" rx="4" fill="#f5c96b" />
          <path d="M17 25c2-1 4-1 6 0M36 29c2-1 4-1 6 0" stroke="#ffc3ad" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M44 19c4 2 6 5 6 9" stroke="#4a9d64" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {name === 'salad' && (
        <g>
          <path d="M9 30h46l-5 19a7 7 0 0 1-7 5H21a7 7 0 0 1-7-5L9 30Z" fill="#e9f1e7" />
          <path d="M13 31c1-7 7-12 14-11 2-5 8-7 12-3 6-1 10 4 10 9 4 1 5 4 4 6H13Z" fill="#67b184" />
          <path d="M18 30c4-5 8-5 11-2-2 4-7 5-11 2Z" fill="#8bcf9f" />
          <path d="M34 28c3-6 8-6 10-2-1 4-6 5-10 2Z" fill="#4a9d64" />
          <circle cx="27" cy="32" r="3" fill="#e86f45" />
          <circle cx="40" cy="33" r="2.7" fill="#e86f45" />
          <rect x="31" y="25" width="6" height="5" rx="1.5" fill="#fff7df" transform="rotate(12 34 27)" />
        </g>
      )}
      {name === 'padthai' && (
        <g>
          <path d="M8 31h48l-5 18a7 7 0 0 1-7 6H20a7 7 0 0 1-7-6L8 31Z" fill="#f5e9d9" />
          <path d="M11 31c3-7 11-10 19-8 3-4 9-4 12 0 5-1 9 3 9 8H11Z" fill="#f0c46d" />
          <path d="M17 29c5 3 8-2 13 1s7-2 12 0M18 34c5 3 9-2 14 1s7-2 11 0" fill="none" stroke="#e7b253" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="22" cy="26" r="2.2" fill="#c96843" />
          <circle cx="42" cy="29" r="2" fill="#c96843" />
          <path d="M37 20l5 4-4 4" fill="none" stroke="#4a9d64" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="30" cy="22" r="1.7" fill="#fff3d0" />
        </g>
      )}
      {name === 'avocado' && (
        <g>
          <path d="M10 35c0-4 3-7 7-7h30c4 0 7 3 7 7v8c0 4-3 7-7 7H17c-4 0-7-3-7-7v-8Z" fill="#e7ba7d" />
          <path d="M15 31h34v6c0 4-2 6-6 6H21c-4 0-6-2-6-6v-6Z" fill="#f6d9a4" />
          <path d="M22 30c0-8 4-13 10-13s10 5 10 13c0 6-4 9-10 9s-10-3-10-9Z" fill="#4e8f48" />
          <path d="M26 30c0-5 2-8 6-8s6 3 6 8c0 4-2 6-6 6s-6-2-6-6Z" fill="#b7d671" />
          <circle cx="32" cy="31" r="4.3" fill="#8d5f3d" />
          <path d="M18 44c6-2 22-2 30 0" stroke="#d6a569" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {name === 'yogurt' && (
        <g>
          <path d="M12 29h40l-4 19a7 7 0 0 1-7 6H23a7 7 0 0 1-7-6l-4-19Z" fill="#f4f1e9" />
          <path d="M14 29h36l-2 8H16l-2-8Z" fill="#fffdf8" />
          <path d="M17 31c1-5 6-8 11-7 2-4 8-4 10 0 5-1 9 2 10 7H17Z" fill="#fffaf0" />
          <circle cx="25" cy="27" r="3.6" fill="#d85c62" />
          <circle cx="34" cy="24" r="3" fill="#7a5b9a" />
          <circle cx="42" cy="28" r="3.2" fill="#d85c62" />
          <path d="M30 18c2-2 5-2 6 0" stroke="#4a9d64" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {name === 'burger' && (
        <g>
          <path d="M12 27c0-9 9-15 20-15s20 6 20 15H12Z" fill="#e8b56f" />
          <path d="M15 27c0-6 7-10 17-10s17 4 17 10H15Z" fill="#f2c788" />
          <path d="M11 31c8-4 35-4 42 0l-2 5H13l-2-5Z" fill="#5aaa70" />
          <rect x="11" y="36" width="42" height="6" rx="3" fill="#9e5b3e" />
          <path d="M14 42c0-2 2-3 4-3h28c2 0 4 1 4 3v3c0 3-3 5-6 5H20c-3 0-6-2-6-5v-3Z" fill="#e5b36e" />
          <circle cx="23" cy="24" r="1.5" fill="#f8e5bd" />
          <circle cx="31" cy="21" r="1.5" fill="#f8e5bd" />
          <circle cx="39" cy="24" r="1.5" fill="#f8e5bd" />
        </g>
      )}
    </svg>
  );
}
