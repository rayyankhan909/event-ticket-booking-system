import { Link } from "react-router-dom";
import { AUTH_SIDE_IMAGE, LOGO_IMAGE } from "../../utils/eventMedia";

function OnShowAuthBrand({ centered = false }) {
  return (
    <Link
      to="/"
      className={`inline-flex items-center gap-2.5 ${centered ? "justify-center" : ""}`}
    >
      <span className="relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-violet-600 via-purple-600 to-orange-500 p-0.5 shadow-sm">
        <span className="flex h-full w-full items-center justify-center rounded-full bg-white text-violet-700">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="9" y="3" width="6" height="10" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" strokeLinecap="round" />
          </svg>
        </span>
        <img
          src={LOGO_IMAGE}
          alt="OnShow logo"
          className="absolute inset-0 h-full w-full object-cover"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      </span>
      <span className="leading-tight">
        <span className="block text-xl font-extrabold tracking-tight">
          <span className="text-[#4a1d96]">On</span>
          <span className="text-[#f25c3b]">Show</span>
        </span>
        <span className="block text-[10px] font-medium text-slate-500">
          Discover. Book. Experience.
        </span>
      </span>
    </Link>
  );
}

function AuthIllustrationArtwork() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-[#2d1065] via-[#4b1d96] to-[#1e124d]">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 35% 30%, rgba(167, 139, 250, 0.35), transparent 52%), radial-gradient(circle at 75% 70%, rgba(251, 146, 60, 0.35), transparent 48%)",
        }}
      />
      <svg
        viewBox="0 0 500 560"
        className="relative z-10 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {/* Constellation lines */}
        <g stroke="#fde68a" strokeOpacity="0.45" strokeWidth="1.5">
          <line x1="150" y1="125" x2="265" y2="210" />
          <line x1="265" y1="210" x2="365" y2="155" />
          <line x1="265" y1="210" x2="145" y2="280" />
          <line x1="265" y1="210" x2="385" y2="335" />
          <line x1="145" y1="280" x2="175" y2="410" />
          <line x1="385" y1="335" x2="335" y2="455" />
          <line x1="175" y1="410" x2="335" y2="455" />
        </g>

        {/* Glowing nodes */}
        <g fill="#fef08a">
          <circle cx="150" cy="125" r="4" />
          <circle cx="365" cy="155" r="4" />
          <circle cx="145" cy="280" r="4" />
          <circle cx="385" cy="335" r="4" />
          <circle cx="175" cy="410" r="4" />
          <circle cx="335" cy="455" r="4" />
        </g>

        {/* Corner leaves */}
        <path d="M405,25 Q465,65 500,20 L500,145 Q440,115 405,25 Z" fill="#6d28d9" opacity="0.55" />
        <path d="M360,560 Q415,470 500,455 L500,560 Z" fill="#5b21b6" opacity="0.6" />

        {/* Ticket icon */}
        <g transform="translate(135, 92) rotate(-18)">
          <rect width="74" height="44" rx="8" fill="#e9d5ff" stroke="#ffffff" strokeWidth="2" />
          <rect x="8" y="8" width="42" height="28" rx="4" fill="#c084fc" />
          <circle cx="60" cy="22" r="4" fill="#6d28d9" />
        </g>

        {/* Music note */}
        <g transform="translate(95, 225) rotate(-10)" fill="#ddd6fe">
          <path d="M18 4v32a8 8 0 1 1-5-7.4V10l26-6v24a8 8 0 1 1-5-7.4V8L18 12Z" />
        </g>

        {/* Microphone */}
        <g transform="translate(335, 115) rotate(22)" stroke="#fed7aa" strokeWidth="3" fill="none">
          <rect x="6" y="0" width="20" height="34" rx="10" fill="#fb923c" />
          <path d="M0 24a16 16 0 0 0 32 0M16 40v18" strokeLinecap="round" />
        </g>

        {/* Megaphone */}
        <g transform="translate(105, 365) rotate(-18)">
          <path d="M10 20 L54 4 L54 48 L10 32 Z" fill="#c084fc" stroke="#f5f3ff" strokeWidth="2" />
          <rect x="16" y="34" width="10" height="18" rx="4" fill="#7c3aed" />
        </g>

        {/* Stage card */}
        <g transform="translate(355, 290)">
          <rect width="68" height="58" rx="8" fill="#fb923c" opacity="0.92" />
          <rect x="10" y="12" width="48" height="34" rx="4" fill="#311068" />
          <polygon points="34,19 38,27 47,28 40,34 42,43 34,38 26,43 28,34 21,28 30,27" fill="#fde047" />
        </g>

        {/* Theatre mask */}
        <g transform="translate(300, 440)">
          <path d="M0,10 Q24,0 48,10 Q48,46 24,56 Q0,46 0,10 Z" fill="#fed7aa" />
          <circle cx="15" cy="24" r="3" fill="#4c1d95" />
          <circle cx="33" cy="24" r="3" fill="#4c1d95" />
          <path d="M14,36 Q24,44 34,36" stroke="#4c1d95" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </g>

        {/* Central jumping figure holding ticket */}
        <g transform="translate(215, 165)">
          <circle cx="46" cy="36" r="17" fill="#fed7aa" />
          <path d="M31 32 Q46 15 62 30 Q56 17 44 18 Q32 19 31 32 Z" fill="#1e1b4b" />
          <path d="M24 58 Q46 50 66 64 L58 122 L28 122 Z" fill="#6366f1" />
          <path d="M24 62 L-8 14 L5 6 L34 55 Z" fill="#818cf8" />
          <path d="M64 68 L84 108 L72 114 L54 76 Z" fill="#818cf8" />
          <path d="M30 120 L14 198 L29 202 L44 126 Z" fill="#312e81" />
          <path d="M48 120 L74 194 L59 200 L36 126 Z" fill="#312e81" />
          <ellipse cx="18" cy="206" rx="13" ry="6" fill="#e2e8f0" />
          <ellipse cx="68" cy="204" rx="13" ry="6" fill="#e2e8f0" />
        </g>
      </svg>
      <img
        src={AUTH_SIDE_IMAGE}
        alt="OnShow live events illustration"
        className="absolute inset-0 z-20 h-full w-full object-cover"
        onError={(e) => {
          e.currentTarget.style.display = "none";
        }}
      />
    </div>
  );
}

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <section className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#ece9f9] via-[#f4effa] to-[#fbeee6] p-4 sm:p-8">
      <div className="w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-white/90 md:grid md:grid-cols-12">
        {/* Mobile top curved banner matching screenshot */}
        <div className="relative h-48 md:hidden">
          <AuthIllustrationArtwork />
        </div>

        {/* Form column */}
        <div className="relative z-10 -mt-6 rounded-t-3xl bg-white px-6 pb-8 pt-7 sm:px-10 sm:py-10 md:col-span-6 md:mt-0 md:rounded-none">
          <div className="mb-6 text-center md:text-left">
            <OnShowAuthBrand />
          </div>

          <h1 className="text-center text-2xl font-extrabold tracking-tight text-slate-900 md:text-left">
            {title}
          </h1>
          <p className="mt-1.5 text-center text-xs leading-relaxed text-slate-500 sm:text-sm md:text-left">
            {subtitle}
          </p>

          <div className="mt-5">{children}</div>
        </div>

        {/* Desktop right curved illustration */}
        <div className="relative hidden md:col-span-6 md:block">
          <div className="h-full w-full overflow-hidden rounded-l-[42%]">
            <AuthIllustrationArtwork />
          </div>
        </div>
      </div>
    </section>
  );
}
