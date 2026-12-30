// تصویر تزیینی صفحه‌ی اصلی: یک بوم قاب‌دار که خطوطش یک‌بار کشیده می‌شوند.
export default function HeroCanvas() {
  return (
    <div className="relative mx-auto w-full max-w-md" aria-hidden="true">
      <div className="card rotate-2 overflow-hidden bg-[#fffdf8] p-0">
        <svg viewBox="0 0 400 300" className="block w-full">
          <rect width="400" height="300" fill="#fffdf8" />
          <path d="M20 250 H380" stroke="#12b5a6" strokeWidth="10" strokeLinecap="round" fill="none" className="doodle" style={{ '--len': 360, '--delay': '0s' } as React.CSSProperties} />
          <path d="M120 250 V160 H250 V250" stroke="#1b1740" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" className="doodle" style={{ '--len': 420, '--delay': '0.4s' } as React.CSSProperties} />
          <path d="M105 165 L185 95 L265 165" stroke="#e63950" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" fill="none" className="doodle" style={{ '--len': 260, '--delay': '0.9s' } as React.CSSProperties} />
          <path d="M165 250 V205 H205 V250" stroke="#3a3fb8" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" className="doodle" style={{ '--len': 160, '--delay': '1.3s' } as React.CSSProperties} />
          <circle cx="320" cy="70" r="30" stroke="#ffb703" strokeWidth="8" fill="none" className="doodle" style={{ '--len': 190, '--delay': '1.6s' } as React.CSSProperties} />
          <path d="M320 20 V8 M320 132 V120 M270 70 H258 M382 70 H370" stroke="#ffb703" strokeWidth="6" strokeLinecap="round" className="doodle" style={{ '--len': 14, '--delay': '2s' } as React.CSSProperties} />
          <path d="M40 80 q20 -26 44 -6 q22 -22 46 2 q-4 18 -46 16 q-36 2 -44 -12z" stroke="#4a8fe7" strokeWidth="5" strokeLinejoin="round" fill="none" className="doodle" style={{ '--len': 340, '--delay': '2.2s' } as React.CSSProperties} />
        </svg>
      </div>
      <div className="absolute -bottom-5 -start-3 -rotate-6 rounded-xl border-2 border-ink bg-saffron px-4 py-2 text-sm font-black shadow-chunk-sm">
        کلمه چیه؟
      </div>
      <div className="absolute -top-4 -end-2 rotate-6 rounded-xl border-2 border-ink bg-firuze px-4 py-2 text-sm font-black shadow-chunk-sm">
        ۹۰ ثانیه وقت داری!
      </div>
    </div>
  )
}
