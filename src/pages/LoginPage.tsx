import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import cazkaIcon from '@/assets/cazka-icon.png';
import cazkaWordmark from '@/assets/cazka-wordmark.png';
import { useAuth } from '@/context/AuthContext';
import { getSafeErrorState, type SafeErrorState } from '@/utils/safeError';

interface LocationState {
  from?: { pathname: string };
}

export const LoginPage: React.FC = () => {
  const { isAuthenticated, isLoading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorState, setErrorState] = useState<SafeErrorState | null>(null);

  if (!isLoading && isAuthenticated) {
    const dest = (location.state as LocationState | null)?.from?.pathname || '/overview';
    return <Navigate to={dest} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorState(null);

    if (!username.trim() || !password) {
      setErrorState({ message: 'Username and password are required.' });
      return;
    }

    setSubmitting(true);
    try {
      await login(username, password);
      const dest = (location.state as LocationState | null)?.from?.pathname || '/overview';
      navigate(dest, { replace: true });
    } catch (err) {
      setErrorState(
        getSafeErrorState(err, 'Unable to sign in right now. Please try again later.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full overflow-hidden bg-[#16202C]">
      {/* Left Hero Panel (Orange beams flush top-left, Blue beams flush bottom-right) */}
      <div className="relative hidden w-[43%] shrink-0 overflow-hidden bg-[#16202C] lg:flex lg:items-center lg:justify-center">
        {/* Top Orange Diagonal Beams (anchored to top-left) */}
        <div
          className="pointer-events-none absolute -top-28 left-0 h-[58%] w-[30%] opacity-90"
          style={{
            backgroundImage: 'linear-gradient(225deg, #FF6B00 18%, #16202C 62%)',
          }}
        />
        <div
          className="pointer-events-none absolute -top-40 left-[30%] h-[58%] w-[30%] opacity-90"
          style={{
            backgroundImage: 'linear-gradient(225deg, #FF6B00 18%, #16202C 62%)',
          }}
        />
        <div
          className="pointer-events-none absolute -top-52 left-[60%] h-[58%] w-[30%] opacity-90"
          style={{
            backgroundImage: 'linear-gradient(225deg, #FF6B00 18%, #16202C 62%)',
          }}
        />

        {/* Bottom Blue Diagonal Beams (anchored flush to bottom-right) */}
        <div
          className="pointer-events-none absolute -bottom-24 right-0 h-[58%] w-[30%] opacity-90"
          style={{
            backgroundImage: 'linear-gradient(45deg, #08AED6 18%, #16202C 62%)',
          }}
        />
        <div
          className="pointer-events-none absolute -bottom-36 right-[30%] h-[58%] w-[30%] opacity-90"
          style={{
            backgroundImage: 'linear-gradient(45deg, #08AED6 18%, #16202C 62%)',
          }}
        />
        <div
          className="pointer-events-none absolute -bottom-48 right-[60%] h-[58%] w-[30%] opacity-90"
          style={{
            backgroundImage: 'linear-gradient(45deg, #08AED6 18%, #16202C 62%)',
          }}
        />

        {/* Center CAZKA Icon */}
        <img
          src={cazkaIcon}
          alt="CAZKA Logo"
          className="relative z-10 h-[156px] w-[164px] object-contain drop-shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
        />
      </div>

      {/* Right Form Panel */}
      <div className="relative z-10 flex flex-1 items-center justify-center bg-[#EEEEEE] px-6 py-10 lg:rounded-l-[10px] lg:shadow-[-8px_0_40px_0px_#16202C]">
        <div className="w-full max-w-[430px]">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center">
            <img
              src={cazkaWordmark}
              alt="CAZKA"
              className="h-14 w-auto object-contain sm:h-16"
            />
            <p className="mt-3 text-[28px] font-semibold tracking-[0.26em] text-[#16202C] sm:text-[34px]">
              DASHBOARD
            </p>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-20 space-y-12" noValidate>
            {errorState && (
              <div
                className="flex items-start gap-2 rounded-[10px] border border-[#FF170F]/40 bg-[#FF170F]/10 px-3.5 py-2.5 text-xs font-medium text-[#FF170F]"
                role="alert"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p>{errorState.message}</p>
                  {errorState.requestId && (
                    <p className="mt-0.5 font-mono text-[10px] text-[#747474] select-all">
                      Reference ID: {errorState.requestId}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div>
              <label htmlFor="login-username" className="sr-only">
                Email/Username
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Email/Username"
                disabled={submitting}
                className="w-full border-b-2 border-[#747474] bg-transparent pb-2.5 text-[15px] font-medium tracking-[0.03em] text-[#16202C] placeholder:text-[#747474] focus:border-[#FF6B00] focus:outline-none transition-colors"
              />
            </div>

            <div className="relative">
              <label htmlFor="login-password" className="sr-only">
                Password
              </label>
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                disabled={submitting}
                className="w-full border-b-2 border-[#747474] bg-transparent pb-2.5 pr-9 text-[15px] font-medium tracking-[0.03em] text-[#16202C] placeholder:text-[#747474] focus:border-[#FF6B00] focus:outline-none transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-1 top-0.5 rounded p-1 text-[#747474] hover:text-[#16202C] cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            <div className="pt-4">
              <button
                type="submit"
                disabled={submitting}
                className="flex h-[52px] w-full items-center justify-center rounded-[14px] bg-[#FF6B00] text-[16px] font-semibold tracking-[0.04em] text-[#EEEEEE] shadow-[0_4px_14px_rgba(255,107,0,0.32)] transition-all hover:bg-[#e86100] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Signing In...' : 'Sign In'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
