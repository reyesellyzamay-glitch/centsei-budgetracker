
import { createPortal } from 'react-dom';

export default function DeleteConfirmation({
  open,
  title = 'Delete Record',
  message,
  onCancel,
  onConfirm,
  loading = false,
}) {
  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex h-screen min-h-screen w-screen items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-title"
        className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex flex-col items-center text-center">
          {/* Warning Icon */}
          <div className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-red-50 text-red-600">
            <svg
              width="25"
              height="25"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
              <path d="M10.3 3.9 2.5 17.4A2 2 0 0 0 4.2 20.4h15.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
            </svg>
          </div>

          {/* Title */}
          <h2
            id="delete-title"
            className="text-xl font-semibold text-gray-900"
          >
            {title}
          </h2>

          {/* Message */}
          <p className="mt-2 text-sm leading-relaxed text-gray-500">
            {message}
          </p>

          <p className="mt-2 text-xs text-red-500">
            This action cannot be undone.
          </p>

          {/* Confirm Delete */}
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="mt-6 w-full rounded-xl bg-red-600 px-4 py-3 font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Deleting...' : 'Yes, Delete'}
          </button>

          {/* Cancel */}
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="mt-3 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
