
import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../services/api';
import AuthLayout from '../components/AuthLayout';

export default function Register() {
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: ''
  });

  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    try {
      await api('/auth/register', {
        method: 'POST',
        body: JSON.stringify(form)
      });

      navigate('/login');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <AuthLayout page="register">

      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-5 rounded-3xl border border-white/90 bg-white p-7 shadow-[0_24px_70px_rgba(35,55,35,0.12)] sm:p-9"
      >

        {/* BRAND */}
        <div className="space-y-3 text-center">

          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#78966d] font-serif text-3xl font-bold text-white shadow-md shadow-[#78966d]/20">
            C
          </span>

          <h2 className="text-2xl font-bold tracking-tight text-gray-900">
            Create your account
          </h2>

          <p className="text-sm text-gray-500">
            Start tracking with Centsei
          </p>

        </div>

        {/* ERROR MESSAGE */}
        {error && (
          <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600">
            {error}
          </p>
        )}

        {/* FULL NAME */}
        <div className="space-y-1.5">

          <label className="text-sm font-semibold text-gray-700">
            Full name
          </label>

          <input
            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 outline-none transition focus:border-[#78966d] focus:bg-white"
            placeholder="Enter your full name"
            value={form.full_name}
            onChange={e =>
              setForm({ ...form, full_name: e.target.value })
            }
            required
          />

        </div>

        {/* EMAIL */}
        <div className="space-y-1.5">

          <label className="text-sm font-semibold text-gray-700">
            Email address
          </label>

          <input
            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 outline-none transition focus:border-[#78966d] focus:bg-white"
            type="email"
            placeholder="Enter your email"
            value={form.email}
            onChange={e =>
              setForm({ ...form, email: e.target.value })
            }
            required
          />

        </div>

        {/* PASSWORD */}
        <div className="space-y-1.5">

          <label className="text-sm font-semibold text-gray-700">
            Password
          </label>

          <input
            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 outline-none transition focus:border-[#78966d] focus:bg-white"
            type="password"
            placeholder="Password (min 8 characters)"
            value={form.password}
            onChange={e =>
              setForm({ ...form, password: e.target.value })
            }
            minLength={8}
            required
          />

        </div>

        {/* CREATE ACCOUNT BUTTON */}
        <button
          type="submit"
          className="w-full rounded-xl bg-[#78966d] py-3 font-semibold text-white shadow-sm transition hover:bg-[#66845c] hover:shadow-md"
        >
          Create Account
        </button>

        {/* LOGIN LINK */}
        <p className="text-center text-sm text-gray-500">
          Have an account?{' '}

          <Link
            className="font-semibold text-[#66845c] hover:underline"
            to="/login"
          >
            Sign in
          </Link>
        </p>

        {/* FOOTER */}
        <p className="pt-1 text-center text-xs text-gray-400">
          © {new Date().getFullYear()} Centsei. All rights reserved.
        </p>

      </form>

    </AuthLayout>
  );
}
