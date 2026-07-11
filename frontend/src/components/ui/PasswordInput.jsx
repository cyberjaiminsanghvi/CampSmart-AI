import React, { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';

/**
 * PasswordInput
 * ─────────────
 * Reusable, production-ready password input with:
 *   • Lock icon on the left (opt-out via showLock={false})
 *   • Visibility toggle (Eye / EyeOff) on the right
 *
 * Padding is applied via inline `style` so it can never be overridden
 * by the `.input` CSS class (which uses a `padding` shorthand).
 *
 * Every prop except `showLock` is forwarded to the underlying <input>.
 */
export default function PasswordInput({
  className = '',
  style: externalStyle = {},
  showLock = true,
  ...rest
}) {
  const [visible, setVisible] = useState(false);
  const toggle = () => setVisible((v) => !v);

  /* ── inline padding values ────────────────────────────────── *
   *  Left : 40px when lock icon is shown (16px icon + 12px gap × 2)
   *         14px when hidden (match default .input padding)
   *  Right: 40px always (room for the eye toggle button)
   * ──────────────────────────────────────────────────────────── */
  const inputStyle = {
    ...externalStyle,
    paddingLeft: showLock ? 40 : 14,
    paddingRight: 40,
  };

  return (
    <div className="relative w-full">
      {/* Lock icon ─ absolutely positioned on the left */}
      {showLock && (
        <span
          className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center justify-center"
          style={{ width: 40 }}
          aria-hidden="true"
        >
          <Lock size={16} className="text-muted-c" />
        </span>
      )}

      {/* The actual input */}
      <input
        {...rest}
        type={visible ? 'text' : 'password'}
        className={className}
        style={inputStyle}
        aria-label={
          rest['aria-label'] || (visible ? 'Hide password' : 'Show password')
        }
      />

      {/* Eye toggle ─ absolutely positioned on the right */}
      <button
        type="button"
        tabIndex={-1}
        onClick={toggle}
        className="absolute inset-y-0 right-0 z-10 flex items-center justify-center text-muted-c hover:text-main transition-colors"
        style={{ width: 40 }}
        aria-label={visible ? 'Hide password' : 'Show password'}
      >
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}
