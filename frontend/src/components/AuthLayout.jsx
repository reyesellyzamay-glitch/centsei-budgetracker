
import { Link } from 'react-router-dom';

function WalletIllustration() {
  return (
    <svg
      viewBox="0 0 560 330"
      role="img"
      aria-label="Illustration of a wallet, coins and a plant"
      className="w-full max-w-[560px] drop-shadow-sm"
    >
      <ellipse cx="280" cy="292" rx="220" ry="18" fill="#dce6d5" />

      <path
        d="M74 276c18-70 74-94 124-68 32-73 124-87 172-31 60-23 117 17 119 99H74Z"
        fill="#e6eddf"
      />

      <path
        d="M116 274V203c0-7 5-12 12-12h56v83"
        fill="#d2dfc9"
        stroke="#536b4d"
        strokeWidth="3"
      />

      <path
        d="M130 191c-39-42-38-87-10-105 30 13 40 52 10 105Zm35-5c4-49 33-79 59-69 8 32-19 66-59 69Z"
        fill="#a9bf9d"
        stroke="#536b4d"
        strokeWidth="3"
      />

      <path
        d="M113 274h76l-8 34h-60Z"
        fill="#f7f4e9"
        stroke="#536b4d"
        strokeWidth="3"
      />

      <path
        d="M201 163 374 145c17-2 30 9 32 25l12 108c2 17-9 31-26 33l-172 18c-17 2-30-9-32-26l-12-108c-2-16 9-30 25-32Z"
        fill="#8ca783"
        stroke="#40583e"
        strokeWidth="4"
      />

      <path
        d="m205 164 140-15c14-2 25 7 27 20l2 17-190 20-2-17c-2-13 7-23 23-25Z"
        fill="#a8bb9e"
        stroke="#40583e"
        strokeWidth="4"
      />

      <path
        d="M367 223h74c13 0 23 10 23 23v37h-97c-17 0-30-13-30-30s13-30 30-30Z"
        fill="#78966d"
        stroke="#40583e"
        strokeWidth="4"
      />

      <circle
        cx="388"
        cy="253"
        r="10"
        fill="#f4e7b9"
        stroke="#40583e"
        strokeWidth="3"
      />

      <path
        d="M226 211 380 195"
        stroke="#dce8d5"
        strokeWidth="3"
        strokeDasharray="8 7"
      />

      <g stroke="#536b4d" strokeWidth="3">
        <ellipse cx="463" cy="278" rx="30" ry="10" fill="#e6d9a9" />
        <path d="M433 278v-46c0-6 60-6 60 0v46" fill="#f1e6bd" />
        <path d="M433 253c0 13 60 13 60 0M433 239c0 13 60 13 60 0" fill="none" />

        <ellipse cx="405" cy="291" rx="25" ry="8" fill="#e6d9a9" />
        <path d="M380 291v-31c0-6 50-6 50 0v31" fill="#f1e6bd" />
        <path d="M380 275c0 10 50 10 50 0" fill="none" />
      </g>

      <path
        d="m286 117 18-22 18 22m-18-22v42"
        fill="none"
        stroke="#78966d"
        strokeWidth="4"
        strokeLinecap="round"
      />

      <path
        d="M460 133h34m-17-17v34"
        stroke="#78966d"
        strokeWidth="3"
        strokeLinecap="round"
      />

      <circle cx="250" cy="112" r="5" fill="#c4d2b9" />
      <circle cx="505" cy="190" r="6" fill="#c4d2b9" />
    </svg>
  );
}

export default function AuthLayout({ children, page = 'login' }) {
  const isRegister = page === 'register';

  return (
    <main className="auth-screen relative min-h-screen overflow-hidden bg-[#f5f7f2] px-4 py-8 sm:px-7 lg:px-10">

      {/* Background decorations */}
      <div className="pointer-events-none absolute -left-40 -top-44 h-[34rem] w-[34rem] rounded-full bg-[#dce8d5]/70 blur-3xl" />

      <div className="pointer-events-none absolute -bottom-64 -right-36 h-[34rem] w-[34rem] rounded-full bg-[#e4eadc]/80 blur-3xl" />

      {/* Back button */}
      <Link
        to="/"
        className="auth-back relative z-10 inline-flex items-center gap-2 rounded-full border border-[#e5e9e1] bg-white/90 px-4 py-2.5 text-sm font-semibold text-[#5f7058] shadow-sm transition hover:-translate-x-0.5 hover:bg-white"
      >
        <span aria-hidden="true">←</span>
        Back to Welcome
      </Link>

      {/* Main split-screen layout */}
      <div className="relative z-10 mx-auto grid min-h-[calc(100vh-7rem)] w-full max-w-7xl items-center gap-10 py-8 lg:grid-cols-[minmax(0,1.12fr)_minmax(390px,.88fr)] lg:gap-16 lg:py-3">

        {/* LEFT SIDE DESIGN */}
        <section className="auth-story mx-auto w-full max-w-2xl px-2 py-4 lg:px-8">

          {/* Logo and brand */}
          <div className="mb-8 flex items-center gap-3">

            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#78966d] font-serif text-3xl font-bold text-white shadow-lg shadow-[#78966d]/20">
              C
            </span>

            <span className="font-serif text-3xl font-bold tracking-tight text-[#40583e]">
              Centsei
            </span>

          </div>

          {/* Heading */}
          <p className="mb-3 text-xs font-bold uppercase tracking-[.24em] text-[#78966d]">
            A clearer way to manage money
          </p>

          <h1 className="max-w-xl font-serif text-4xl font-bold leading-[1.08] tracking-tight text-[#344a35] sm:text-5xl xl:text-6xl">
            {isRegister
              ? 'Make room for your financial goals.'
              : 'Take control of your money.'}
          </h1>

          <p className="mt-5 max-w-lg text-base leading-7 text-[#73796f] sm:text-lg">
            {isRegister
              ? 'Build better money habits, one simple step at a time. Your financial journey starts here.'
              : 'Track your spending, plan with confidence, and make every peso work toward what matters.'}
          </p>

          {/* Wallet illustration */}
          <div className="mt-2">
            <WalletIllustration />
          </div>

          {/* Features */}
          <div className="mt-1 grid max-w-xl grid-cols-3 divide-x divide-[#bdc9b5]">

            <div className="px-2 text-center">
              <span className="text-2xl text-[#66845c]">↗</span>
              <p className="mt-1 text-sm font-semibold text-[#465b43]">
                Track expenses
              </p>
            </div>

            <div className="px-2 text-center">
              <span className="text-2xl text-[#66845c]">▦</span>
              <p className="mt-1 text-sm font-semibold text-[#465b43]">
                Plan your budget
              </p>
            </div>

            <div className="px-2 text-center">
              <span className="text-2xl text-[#66845c]">☆</span>
              <p className="mt-1 text-sm font-semibold text-[#465b43]">
                Reach your goals
              </p>
            </div>

          </div>
        </section>

        {/* RIGHT SIDE FORM */}
        <section className="auth-form-wrap flex w-full justify-center lg:justify-end">
          {children}
        </section>

      </div>
    </main>
  );
}
