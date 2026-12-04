
import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../services/api';
import AuthLayout from '../components/AuthLayout';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.72 7.18l7.25 5.62c4.24-3.91 6.68-9.68 6.68-17.27z"/>
      <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19z"/>
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.78l-7.25-5.62c-2.01 1.35-4.6 2.15-8.65 2.15-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
      <path d="M19.67 12.77c-.03-3.04 2.48-4.51 2.59-4.58-1.41-2.06-3.61-2.34-4.39-2.37-1.87-.19-3.68 1.1-4.63 1.1-.96 0-2.43-1.08-4-1.05-2.06.03-3.97 1.2-5.03 3.04-2.14 3.71-.55 9.2 1.54 12.21 1.02 1.47 2.22 3.12 3.8 3.06 1.53-.06 2.11-.98 3.96-.98s2.37.98 4 .95c1.66-.03 2.71-1.49 3.72-2.97 1.17-1.7 1.65-3.35 1.67-3.44-.04-.02-3.2-1.23-3.23-4.97zM16.62 3.82C17.45 2.82 18.01 1.43 17.85 0c-1.2.05-2.66.8-3.52 1.8-.77.89-1.44 2.3-1.26 3.65 1.34.1 2.72-.68 3.55-1.63z"/>
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
      <path d="M24 12a12 12 0 1 0-13.875 11.85v-8.38H7.08V12h3.045V9.36c0-3.006 1.79-4.668 4.53-4.668 1.312 0 2.686.234 2.686.234v2.953h-1.513c-1.49 0-1.954.925-1.954 1.874V12h3.325l-.532 3.47h-2.793v8.38A12.002 12.002 0 0 0 24 12z"/>
    </svg>
  );
}

export default function Login() {
  const [form, setForm] = useState({
    email: '',
    password: '',
  });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const data = await api('/auth/login', {
        method: 'POST',
        body: JSON.stringify(form),
      });

      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));

      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout page="login">

      <div className="relative w-full max-w-md self-center rounded-3xl border border-white/90 bg-white p-7 shadow-[0_24px_70px_rgba(35,55,35,0.12)] sm:p-9">

        {/* BRAND */}
        <div className="mb-8 space-y-3 text-center">

          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#78966d] text-3xl font-bold text-white shadow-md shadow-emerald-900/10">
            C
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">
              Welcome back
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              Sign in to your Centsei account
            </p>
          </div>

        </div>

        {/* ERROR MESSAGE */}
        {error && (
          <p className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600">
            {error}
          </p>
        )}

        {/* EMAIL AND PASSWORD LOGIN */}
        <form onSubmit={handleSubmit} className="space-y-4">

          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-gray-700">
              Email Address
            </label>

            <input
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#78966d] focus:bg-white focus:ring-4 focus:ring-emerald-50"
              type="email"
              placeholder="Enter your email"
              value={form.email}
              onChange={e =>
                setForm({ ...form, email: e.target.value })
              }
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-gray-700">
              Password
            </label>

            <input
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#78966d] focus:bg-white focus:ring-4 focus:ring-emerald-50"
              type="password"
              placeholder="Enter your password"
              value={form.password}
              onChange={e =>
                setForm({ ...form, password: e.target.value })
              }
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#78966d] py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#66845c] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>

        </form>

        {/* DIVIDER */}
        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-gray-200" />

          <span className="text-xs font-medium uppercase tracking-wider text-gray-400">
            Or continue with
          </span>

          <div className="h-px flex-1 bg-gray-200" />
        </div>

        {/* SOCIAL LOGIN DISPLAY ONLY */}
        <div className="space-y-3">

          <button
            type="button"
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-gray-200 bg-white py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
          >
            <GoogleIcon />
            Continue with Google
          </button>

          <button
            type="button"
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-gray-200 bg-white py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
          >
            <AppleIcon />
            Continue with Apple
          </button>

          <button
            type="button"
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-gray-200 bg-white py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
          >
            <FacebookIcon />
            Continue with Facebook
          </button>

        </div>

        {/* REGISTER LINK */}
        <p className="mt-7 text-center text-sm text-gray-500">
          Don't have an account?{' '}

          <Link
            className="font-semibold text-[#66845c] hover:underline"
            to="/register"
          >
            Create an account
          </Link>
        </p>

        {/* FOOTER */}
        <p className="mt-6 text-center text-xs text-gray-400">
          © {new Date().getFullYear()} Centsei. All rights reserved.
        </p>

      </div>

    </AuthLayout>
  );
}
