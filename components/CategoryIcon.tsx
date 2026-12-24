import type { CategoryGlyph } from '@/lib/categories';

const PATHS: Record<CategoryGlyph, string[]> = {
  printer: [
    'M6 9V3h12v6',
    'M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2',
    'M6 14h12v7H6z',
  ],
  coffee: [
    'M4 9h12v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V9Z',
    'M16 10h1.5a2.5 2.5 0 0 1 0 5H16',
    'M3 22h14',
    'M8 2v3',
    'M12 2v3',
  ],
  water: ['M12 2.5c3.5 4.2 6 7.4 6 11a6 6 0 0 1-12 0c0-3.6 2.5-6.8 6-11Z', 'M9.5 14.5a2.6 2.6 0 0 0 2.5 2.5'],
  air: ['M3 8h11a3 3 0 1 0-3-3', 'M3 12h15a3 3 0 1 1-3 3', 'M3 16h7a2.5 2.5 0 1 1-2.5 2.5'],
  vacuum: ['M5 20a7 7 0 1 0 14 0a7 7 0 1 0-14 0', 'M12 17v-5', 'M12 8 19 3', 'M17 3h4v4'],
  oral: [
    'M12 4.2c-1.5 0-2.5.8-4 .8C6.2 5 4.8 6.4 4.8 8.3c0 1.3.5 2.4.9 3.5.5 1.4.7 3.2.9 4.8.2 1.6.8 2.9 1.7 2.9.9 0 1.2-.9 1.5-2.2.3-1.5.5-2.4 2.2-2.4s1.9.9 2.2 2.4c.3 1.3.6 2.2 1.5 2.2.9 0 1.5-1.3 1.7-2.9.2-1.6.4-3.4.9-4.8.4-1.1.9-2.2.9-3.5 0-1.9-1.4-3.3-3.2-3.3-1.5 0-2.5-.8-4-.8Z',
    'M20 2.2v2.6',
    'M18.7 3.5h2.6',
  ],
};

export function CategoryIcon({ glyph, size = 20 }: { glyph: CategoryGlyph; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[glyph].map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}
