import { usePreferences } from '../context/PreferencesContext.jsx';

export default function FlowerArt({ product, className = '' }) {
  const { t } = usePreferences();
  const colors = product.colors;
  const flower = product.category === 'tulips' ? 'tulip' : 'rose';
  const blooms = [
    [42, 42, 13],
    [68, 34, 15],
    [92, 45, 13],
    [55, 66, 14],
    [82, 68, 15],
    [33, 72, 11],
    [105, 70, 11],
  ];

  return (
    <div className={`flower-art ${className}`} role="img" aria-label={t('common.bouquetAlt', { name: product.name })}>
      {product.image ? (
        <img
          className="flower-photo"
          src={product.image}
          alt=""
          loading={className.includes('hero-art') ? 'eager' : 'lazy'}
        />
      ) : (
        <>
          <svg viewBox="0 0 140 150" aria-hidden="true">
            <defs>
              <linearGradient id={`wrap-${product.id}`} x1="0" x2="1" y1="0" y2="1">
                <stop offset="0" stopColor="#fff5ed" />
                <stop offset="1" stopColor="#e9b5b4" />
              </linearGradient>
            </defs>
            <path d="M25 67 L70 137 L116 67 L100 121 L70 143 L39 121 Z" fill={`url(#wrap-${product.id})`} />
            <path d="M70 139 C64 112 56 93 45 67 M70 139 C73 105 85 85 97 64 M70 139 C69 110 69 83 70 61" fill="none" stroke="#71806b" strokeWidth="2.5" />
            {[45, 58, 76, 91].map((x, index) => (
              <ellipse key={x} cx={x} cy={99 - (index % 2) * 9} rx="5" ry="12" fill="#879477" transform={`rotate(${index % 2 ? 42 : -35} ${x} ${99 - (index % 2) * 9})`} />
            ))}
            {blooms.map(([x, y, radius], index) => {
              const color = colors[index % colors.length];
              return (
                <g key={`${x}-${y}`}>
                  {Array.from({ length: flower === 'tulip' ? 5 : 7 }, (_, petal) => (
                    <ellipse
                      key={petal}
                      cx={x}
                      cy={y - radius * 0.53}
                      rx={radius * 0.37}
                      ry={radius * 0.7}
                      fill={color}
                      transform={`rotate(${petal * (flower === 'tulip' ? 72 : 51)} ${x} ${y})`}
                      opacity=".94"
                    />
                  ))}
                  <circle cx={x} cy={y} r={radius * 0.27} fill="#f3cb8b" />
                </g>
              );
            })}
            <path d="M55 115 Q70 123 85 115 L80 124 Q70 131 60 124 Z" fill="#c36d7d" />
          </svg>
          <span className="art-placeholder-label">{t('common.bouquetIllustration')}</span>
        </>
      )}
    </div>
  );
}
