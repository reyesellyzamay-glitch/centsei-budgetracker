
import { useEffect, useState } from 'react';
import { api } from '../services/api';

const getSavedTheme = () => localStorage.getItem('theme') || 'light';

export default function Settings() {
  const [profile, setProfile] = useState({
    full_name: '',
    username: '',
    email: '',
  });

  const [pw, setPw] = useState({
    current_password: '',
    new_password: '',
  });

  const [theme, setTheme] = useState(getSavedTheme);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  // ==========================================
  // LOAD PROFILE
  // ==========================================
  useEffect(() => {
    api('/profile')
      .then(data => {
        setProfile({
          full_name: data.full_name || '',
          username: data.username || '',
          email: data.email || '',
        });
      })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  // ==========================================
  // APPLY AND SAVE THEME
  // ==========================================
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);

  // ==========================================
  // UPDATE PROFILE
  // ==========================================
  async function saveProfile(e) {
    e.preventDefault();

    setError('');
    setMessage('');

    try {
      const res = await api('/profile', {
        method: 'PUT',
        body: JSON.stringify(profile),
      });

      const updatedProfile = {
        full_name: res.full_name,
        username: res.username,
        email: res.email,
      };

      setProfile(updatedProfile);

      const user = JSON.parse(
        localStorage.getItem('user') || '{}'
      );

      localStorage.setItem(
        'user',
        JSON.stringify({
          ...user,
          ...updatedProfile,
        })
      );

      window.dispatchEvent(new Event('profile-updated'));

      setMessage('Profile updated successfully.');

    } catch (err) {
      setError(err.message);
    }
  }

  // ==========================================
  // CHANGE PASSWORD
  // ==========================================
  async function changePassword(e) {
    e.preventDefault();

    setError('');
    setMessage('');

    try {
      const res = await api('/profile/password', {
        method: 'PUT',
        body: JSON.stringify(pw),
      });

      setPw({
        current_password: '',
        new_password: '',
      });

      setMessage(
        res.message || 'Password changed successfully.'
      );

    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) {
    return (
      <div className="settings-page">
        <p className="text-gray-500">Loading settings...</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6 settings-page">

      {/* PAGE HEADER */}
      <div>
        <h2 className="text-2xl font-bold">Settings</h2>
        <p className="mt-1 text-sm text-gray-500">
          Manage your profile, account security, and appearance.
        </p>
      </div>

      {/* ALERT MESSAGES */}
      {error && (
        <p
          role="alert"
          className="rounded bg-red-50 p-3 text-sm text-red-600"
        >
          {error}
        </p>
      )}

      {message && (
        <p
          role="status"
          className="rounded bg-emerald-50 p-3 text-sm text-emerald-700"
        >
          {message}
        </p>
      )}

      {/* ======================================
          PROFILE SETTINGS
      ====================================== */}
      <form
        onSubmit={saveProfile}
        className="settings-card space-y-4 rounded bg-white p-5 shadow"
      >
        <div>
          <h3 className="font-semibold">Profile</h3>
          <p className="text-sm text-gray-500">
            Update your personal account information.
          </p>
        </div>

        <label className="block space-y-1 text-sm font-medium">
          Full Name

          <input
            type="text"
            className="w-full rounded border p-2.5"
            value={profile.full_name}
            onChange={e =>
              setProfile({
                ...profile,
                full_name: e.target.value,
              })
            }
            maxLength={100}
            required
          />
        </label>

        <label className="block space-y-1 text-sm font-medium">
          Username

          <input
            type="text"
            className="w-full rounded border p-2.5"
            value={profile.username}
            onChange={e =>
              setProfile({
                ...profile,
                username: e.target.value,
              })
            }
            placeholder="e.g. ellyza_reyes"
            minLength={3}
            maxLength={30}
            required
          />

          <span className="block text-xs font-normal text-gray-500">
            3–30 characters. Letters, numbers, dots, and underscores only.
          </span>
        </label>

        <label className="block space-y-1 text-sm font-medium">
          Email Address

          <input
            type="email"
            className="w-full rounded border p-2.5"
            value={profile.email}
            onChange={e =>
              setProfile({
                ...profile,
                email: e.target.value,
              })
            }
            required
          />

          <span className="block text-xs font-normal text-gray-500">
            Email changes do not require verification.
          </span>
        </label>

        <button
          type="submit"
          className="rounded bg-emerald-600 px-4 py-2 font-medium text-white"
        >
          Save Profile
        </button>
      </form>

      {/* ======================================
          PASSWORD SETTINGS
      ====================================== */}
      <form
        onSubmit={changePassword}
        className="settings-card space-y-4 rounded bg-white p-5 shadow"
      >
        <div>
          <h3 className="font-semibold">Change Password</h3>
          <p className="text-sm text-gray-500">
            Update your password to keep your account secure.
          </p>
        </div>

        <label className="block space-y-1 text-sm font-medium">
          Current Password

          <input
            type="password"
            className="w-full rounded border p-2.5"
            autoComplete="current-password"
            value={pw.current_password}
            onChange={e =>
              setPw({
                ...pw,
                current_password: e.target.value,
              })
            }
            required
          />
        </label>

        <label className="block space-y-1 text-sm font-medium">
          New Password

          <input
            type="password"
            className="w-full rounded border p-2.5"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            minLength={8}
            value={pw.new_password}
            onChange={e =>
              setPw({
                ...pw,
                new_password: e.target.value,
              })
            }
            required
          />
        </label>

        <button
          type="submit"
          className="rounded bg-emerald-600 px-4 py-2 font-medium text-white"
        >
          Change Password
        </button>
      </form>

      {/* ======================================
          APPEARANCE SETTINGS
      ====================================== */}
      <section className="settings-card space-y-4 rounded bg-white p-5 shadow">

        <div>
          <h3 className="font-semibold">Appearance</h3>
          <p className="text-sm text-gray-500">
            Choose your preferred Centsei theme.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">

          <button
            type="button"
            onClick={() => setTheme('light')}
            aria-pressed={theme === 'light'}
            className={`theme-choice rounded border p-4 text-left ${
              theme === 'light' ? 'selected' : ''
            }`}
          >
            <span className="mb-2 block text-2xl">☀️</span>
            <span className="block font-medium">Light Mode</span>
            <span className="text-xs text-gray-500">
              Bright and clean
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTheme('dark')}
            aria-pressed={theme === 'dark'}
            className={`theme-choice rounded border p-4 text-left ${
              theme === 'dark' ? 'selected' : ''
            }`}
          >
            <span className="mb-2 block text-2xl">🌙</span>
            <span className="block font-medium">Dark Mode</span>
            <span className="text-xs text-gray-500">
              Comfortable in low light
            </span>
          </button>

        </div>
      </section>

    </div>
  );
}
