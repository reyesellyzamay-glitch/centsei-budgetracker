
import { Link } from 'react-router-dom';

export default function Welcome() {
  return (
    <div className="min-h-screen bg-[#f5f7f3] text-gray-800">

      {/* NAVIGATION */}
      <nav className="sticky top-0 z-50 bg-white/95 backdrop-blur-md shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">

          <Link to="/" className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-[#78966d] flex items-center justify-center text-white font-bold text-xl">
              C
            </div>
            <span className="text-2xl font-bold text-[#526d49]">
              Centsei
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-8">
            <a href="#home" className="text-gray-600 hover:text-[#78966d] transition">
              Home
            </a>
            <a href="#about" className="text-gray-600 hover:text-[#78966d] transition">
              About Us
            </a>
            <a href="#contact" className="text-gray-600 hover:text-[#78966d] transition">
              Contact
            </a>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="hidden sm:inline-block px-5 py-2 text-[#66845c] font-semibold hover:text-[#526d49]"
            >
              Log In
            </Link>

            <Link
              to="/register"
              className="px-5 py-2.5 bg-[#78966d] text-white rounded-lg font-semibold hover:bg-[#66845c] transition"
            >
              Sign Up
            </Link>
          </div>

        </div>
      </nav>


      {/* HOME / HERO SECTION */}
      <section
        id="home"
        className="scroll-mt-20 relative overflow-hidden min-h-[650px] flex items-center"
      >
        <div className="absolute top-10 right-0 w-80 h-80 bg-[#dce8d5] rounded-full blur-3xl opacity-60"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-[#e5ecdf] rounded-full blur-3xl opacity-70"></div>

        <div className="relative max-w-7xl mx-auto px-6 py-20 grid md:grid-cols-2 gap-12 items-center">

          <div>
            <span className="inline-block px-4 py-2 rounded-full bg-[#e5ecdf] text-[#66845c] text-sm font-semibold mb-6">
              Your money, your control
            </span>

            <h1 className="text-4xl md:text-6xl font-bold leading-tight mb-6">
              Manage Your Money.
              <span className="block text-[#78966d]">
                Build Your Future.
              </span>
            </h1>

            <p className="text-gray-600 text-lg leading-relaxed mb-8 max-w-lg">
              Take control of your finances with Centsei. Track your income,
              monitor your expenses, manage your budgets, and work toward
              your savings goals in one simple platform.
            </p>

            <div className="flex flex-wrap gap-4">
              <Link
                to="/register"
                className="px-7 py-3.5 bg-[#78966d] text-white rounded-xl font-semibold hover:bg-[#66845c] transition shadow-md"
              >
                Get Started
              </Link>

              <a
                href="#about"
                className="px-7 py-3.5 border border-[#78966d] text-[#66845c] rounded-xl font-semibold hover:bg-[#e5ecdf] transition"
              >
                Learn More
              </a>
            </div>
          </div>


          {/* FEATURE CARDS */}
          <div className="grid grid-cols-2 gap-4">

            <div className="bg-white p-6 rounded-2xl shadow-sm border border-[#e5eae1]">
              <div className="w-12 h-12 bg-[#e5ecdf] rounded-xl flex items-center justify-center text-2xl mb-5">
                💰
              </div>
              <h3 className="font-bold text-lg mb-2">Income</h3>
              <p className="text-sm text-gray-500">
                Keep track of your earnings and other sources of income.
              </p>
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-sm border border-[#e5eae1] mt-10">
              <div className="w-12 h-12 bg-[#e5ecdf] rounded-xl flex items-center justify-center text-2xl mb-5">
                📊
              </div>
              <h3 className="font-bold text-lg mb-2">Expenses</h3>
              <p className="text-sm text-gray-500">
                Monitor your spending and understand your expenses.
              </p>
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-sm border border-[#e5eae1]">
              <div className="w-12 h-12 bg-[#e5ecdf] rounded-xl flex items-center justify-center text-2xl mb-5">
                🎯
              </div>
              <h3 className="font-bold text-lg mb-2">Budgets</h3>
              <p className="text-sm text-gray-500">
                Set spending limits and stay within your budget.
              </p>
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-sm border border-[#e5eae1] mt-10">
              <div className="w-12 h-12 bg-[#e5ecdf] rounded-xl flex items-center justify-center text-2xl mb-5">
                🌱
              </div>
              <h3 className="font-bold text-lg mb-2">Savings</h3>
              <p className="text-sm text-gray-500">
                Build better saving habits and reach your financial goals.
              </p>
            </div>

          </div>
        </div>
      </section>


      {/* ABOUT US SECTION */}
      <section id="about" className="scroll-mt-20 py-24 px-6 bg-white">
        <div className="max-w-6xl mx-auto">

          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-[#78966d] font-semibold tracking-wider uppercase text-sm">
              About Us
            </span>

            <h2 className="text-3xl md:text-4xl font-bold mt-3 mb-6">
              Making Personal Finance Easier
            </h2>

            <p className="text-gray-600 leading-relaxed">
              Centsei is a personal budget and expense tracker designed
              to help individuals manage their finances in a simple and
              organized way. It provides tools for tracking income,
              recording expenses, managing budgets, and monitoring savings.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">

            <div className="bg-[#f5f7f3] p-8 rounded-2xl text-center">
              <div className="text-4xl mb-4">🎯</div>
              <h3 className="text-xl font-bold mb-3">Our Mission</h3>
              <p className="text-gray-600 text-sm leading-relaxed">
                To make personal financial management easier by providing
                a convenient way to monitor and organize everyday finances.
              </p>
            </div>

            <div className="bg-[#f5f7f3] p-8 rounded-2xl text-center">
              <div className="text-4xl mb-4">👁️</div>
              <h3 className="text-xl font-bold mb-3">Our Vision</h3>
              <p className="text-gray-600 text-sm leading-relaxed">
                To encourage better financial habits and help users become
                more aware of their spending and saving decisions.
              </p>
            </div>

            <div className="bg-[#f5f7f3] p-8 rounded-2xl text-center">
              <div className="text-4xl mb-4">💚</div>
              <h3 className="text-xl font-bold mb-3">Our Goal</h3>
              <p className="text-gray-600 text-sm leading-relaxed">
                To provide a user-friendly platform that helps users
                organize their finances and work toward their financial goals.
              </p>
            </div>

          </div>
        </div>
      </section>


      {/* CONTACT SECTION */}
      <section id="contact" className="scroll-mt-20 py-24 px-6 bg-[#f5f7f3]">
        <div className="max-w-5xl mx-auto">

          <div className="text-center mb-12">
            <span className="text-[#78966d] font-semibold tracking-wider uppercase text-sm">
              Contact Us
            </span>

            <h2 className="text-3xl md:text-4xl font-bold mt-3 mb-5">
              We'd Love to Hear From You
            </h2>

            <p className="text-gray-600 max-w-2xl mx-auto">
              Have questions, suggestions, or feedback about Centsei?
              Feel free to reach out to us.
            </p>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-[#e5eae1] p-8 md:p-12 text-center">

            <div className="w-16 h-16 mx-auto rounded-full bg-[#e5ecdf] flex items-center justify-center text-3xl mb-5">
              ✉️
            </div>

            <h3 className="text-xl font-bold mb-3">
              Get in Touch
            </h3>

            <p className="text-gray-600 mb-6">
              Your feedback helps us improve Centsei and provide a better
              experience for our users.
            </p>

            <a
              href="mailto:your-email@example.com"
              className="inline-block px-7 py-3 bg-[#78966d] text-white rounded-xl font-semibold hover:bg-[#66845c] transition"
            >
              Send Us an Email
            </a>

            <p className="text-xs text-gray-400 mt-4">
              CentseiTracker@gmail.com
            </p>

          </div>
        </div>
      </section>


      {/* FOOTER */}
      <footer className="bg-[#526d49] text-white py-8 px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-5">

          <div>
            <h2 className="text-2xl font-bold">Centsei</h2>
            <p className="text-sm text-white/70 mt-1">
              Manage your money. Build your future.
            </p>
          </div>

          <div className="flex gap-6 text-sm">
            <a href="#home" className="hover:text-[#dce8d5] transition">
              Home
            </a>
            <a href="#about" className="hover:text-[#dce8d5] transition">
              About Us
            </a>
            <a href="#contact" className="hover:text-[#dce8d5] transition">
              Contact
            </a>
          </div>

          <p className="text-xs text-white/70">
            © {new Date().getFullYear()} Centsei. All rights reserved.
          </p>

        </div>
      </footer>

    </div>
  );
}
