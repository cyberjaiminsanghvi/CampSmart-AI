/**
 * Auth modal - Login + Register tabs.
 */
import React, { useState } from "react";
import { X, Mail, Lock, User as UserIcon, ArrowLeft, KeyRound, Check } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useStore } from "@/lib/store";
import api, { fmtError } from "@/lib/api";
import PasswordInput from "./ui/PasswordInput";

export default function AuthModal() {
  const { authOpen, setAuthOpen, authMode, setAuthMode, login, register } = useStore();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [view, setView] = useState("auth"); // auth | forgot | reset | done
  const [resetToken, setResetToken] = useState("");
  const [newPw, setNewPw] = useState("");

  if (!authOpen) return null;

  const close = () => {
    setAuthOpen(false); setView("auth"); setErr("");
    setEmail(""); setPassword(""); setName(""); setResetToken(""); setNewPw("");
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      if (authMode === "login") await login(email, password);
      else await register(name, email, password);
      close();
      navigate("/");
    } catch (e) {
      setErr(fmtError(e.response?.data?.detail) || e.message);
    } finally { setBusy(false); }
  };

  const sendForgot = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const { data } = await api.post("/auth/forgot-password", { email });
      // demo mode returns a token so the user can complete the flow in-app
      if (data.demo_token) {
        setResetToken(data.demo_token);
        setView("reset");
      } else {
        setView("done");
      }
    } catch (e) {
      setErr(fmtError(e.response?.data?.detail) || e.message);
    } finally { setBusy(false); }
  };

  const doReset = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      await api.post("/auth/reset-password", { token: resetToken, password: newPw });
      setView("done");
    } catch (e) {
      setErr(fmtError(e.response?.data?.detail) || e.message);
    } finally { setBusy(false); }
  };

  return (
    <div data-testid="auth-modal" className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" onClick={close}>
      <div className="bg-bg-2 border border-line w-full max-w-md fade-up" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-line">
          <div className="font-display text-2xl">
            {view === "auth" ? (authMode === "login" ? "Welcome back" : "Join CampSmart") :
             view === "forgot" ? "Reset your password" :
             view === "reset" ? "Set a new password" : "All set"}
          </div>
          <button data-testid="auth-close-btn" onClick={close} className="btn-ghost btn !px-2 !py-2"><X size={18}/></button>
        </div>

        {view === "auth" && (
          <>
            <div className="flex border-b border-line">
              <button data-testid="auth-tab-login" onClick={() => setAuthMode("login")} className={`flex-1 py-3 text-sm font-semibold ${authMode === "login" ? "text-primary-c border-b-2 border-primary" : "text-muted-c"}`}>Sign in</button>
              <button data-testid="auth-tab-register" onClick={() => setAuthMode("register")} className={`flex-1 py-3 text-sm font-semibold ${authMode === "register" ? "text-primary-c border-b-2 border-primary" : "text-muted-c"}`}>Create account</button>
            </div>
            <form onSubmit={submit} className="p-6 space-y-4">
              {authMode === "register" && (
                <div>
                  <label className="label-tiny block mb-2">Name</label>
                  <div className="relative">
                    <UserIcon size={16} className="absolute left-3 top-3.5 text-muted-c"/>
                    <input data-testid="auth-name-input" value={name} onChange={(e) => setName(e.target.value)} required className="input !pl-9" placeholder="Jordan Pine"/>
                  </div>
                </div>
              )}
              <div>
                <label className="label-tiny block mb-2">Email</label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3 top-3.5 text-muted-c"/>
                  <input data-testid="auth-email-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="input !pl-9" placeholder="you@trail.com"/>
                </div>
              </div>
              <div>
                <label className="label-tiny block mb-2">Password</label>
                <PasswordInput
                  data-testid="auth-password-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  className="input"
                  placeholder="••••••••"
                />
                {authMode === "login" && (
                  <button data-testid="auth-forgot-link" type="button" onClick={() => { setView("forgot"); setErr(""); }} className="text-xs text-primary-c font-semibold mt-2 hover:underline">
                    Forgot password?
                  </button>
                )}
              </div>
              {err && <div data-testid="auth-error" className="text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-2">{err}</div>}
              <button data-testid="auth-submit-btn" type="submit" disabled={busy} className="btn btn-primary w-full">
                {busy ? <span className="spinner"/> : authMode === "login" ? "Sign in" : "Create account"}
              </button>
              {authMode === "login" && (
                <div className="text-xs text-center text-muted-c">
                  Try the demo: <b>demo@campsmart.ai</b> / <b>Demo@123</b>
                </div>
              )}
            </form>
          </>
        )}

        {view === "forgot" && (
          <form onSubmit={sendForgot} className="p-6 space-y-4">
            <p className="text-sm text-muted-c">Enter the email tied to your account and we'll send a reset link.</p>
            <div>
              <label className="label-tiny block mb-2">Email</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3 top-3.5 text-muted-c"/>
                <input data-testid="forgot-email-input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input !pl-9" placeholder="you@trail.com"/>
              </div>
            </div>
            {err && <div className="text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-2">{err}</div>}
            <button data-testid="forgot-submit-btn" type="submit" disabled={busy} className="btn btn-primary w-full">
              {busy ? <span className="spinner"/> : "Send reset link"}
            </button>
            <button data-testid="forgot-back-btn" type="button" onClick={() => { setView("auth"); setErr(""); }} className="btn btn-ghost w-full text-sm">
              <ArrowLeft size={14}/> Back to sign in
            </button>
          </form>
        )}

        {view === "reset" && (
          <form onSubmit={doReset} className="p-6 space-y-4">
            <div className="bg-muted border border-line p-3 text-xs text-secondary-c">
              <b className="block mb-1">Demo mode:</b>
              Your reset token has been auto-filled below. In production this would arrive by email.
            </div>
            <div>
              <label className="label-tiny block mb-2">Reset token</label>
              <div className="relative">
                <KeyRound size={16} className="absolute left-3 top-3.5 text-muted-c"/>
                <input data-testid="reset-token-input" required value={resetToken} onChange={(e) => setResetToken(e.target.value)} className="input !pl-9 font-mono text-xs"/>
              </div>
            </div>
            <div>
              <label className="label-tiny block mb-2">New password</label>
              <PasswordInput
                data-testid="reset-newpw-input"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                required
                minLength={6}
                className="input"
                placeholder="At least 6 chars"
              />
            </div>
            {err && <div className="text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-2">{err}</div>}
            <button data-testid="reset-submit-btn" type="submit" disabled={busy} className="btn btn-primary w-full">
              {busy ? <span className="spinner"/> : "Update password"}
            </button>
          </form>
        )}

        {view === "done" && (
          <div className="p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-primary text-white mx-auto flex items-center justify-center"><Check size={26}/></div>
            <p className="font-display text-2xl">Password updated</p>
            <p className="text-sm text-muted-c">Sign in with your new password.</p>
            <button data-testid="reset-done-signin" onClick={() => { setView("auth"); setAuthMode("login"); setPassword(""); }} className="btn btn-primary w-full">Back to sign in</button>
          </div>
        )}
      </div>
    </div>
  );
}
