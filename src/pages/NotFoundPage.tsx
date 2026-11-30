import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#16202C] p-6">
      {/* Top-Left Orange Diagonal Beams (stretching across 3/4 width) */}
      <div
        className="pointer-events-none absolute -top-24 left-0 h-[62%] w-[25%] opacity-90"
        style={{
          backgroundImage: 'linear-gradient(225deg, #FF6B00 18%, rgba(255, 107, 0, 0) 62%)',
        }}
      />
      <div
        className="pointer-events-none absolute -top-36 left-[25%] h-[62%] w-[25%] opacity-90"
        style={{
          backgroundImage: 'linear-gradient(225deg, #FF6B00 18%, rgba(255, 107, 0, 0) 62%)',
        }}
      />
      <div
        className="pointer-events-none absolute -top-48 left-[50%] h-[62%] w-[25%] opacity-90"
        style={{
          backgroundImage: 'linear-gradient(225deg, #FF6B00 18%, rgba(255, 107, 0, 0) 62%)',
        }}
      />

      {/* Bottom-Right Blue Diagonal Beams (stretching across 3/4 width, overlapping) */}
      <div
        className="pointer-events-none absolute -bottom-24 right-0 h-[62%] w-[25%] opacity-90"
        style={{
          backgroundImage: 'linear-gradient(45deg, #08AED6 18%, rgba(8, 174, 214, 0) 62%)',
        }}
      />
      <div
        className="pointer-events-none absolute -bottom-36 right-[25%] h-[62%] w-[25%] opacity-90"
        style={{
          backgroundImage: 'linear-gradient(45deg, #08AED6 18%, rgba(8, 174, 214, 0) 62%)',
        }}
      />
      <div
        className="pointer-events-none absolute -bottom-48 right-[50%] h-[62%] w-[25%] opacity-90"
        style={{
          backgroundImage: 'linear-gradient(45deg, #08AED6 18%, rgba(8, 174, 214, 0) 62%)',
        }}
      />

      {/* Centered Popup Card (safe non-leaking copy) */}
      <div className="cazka-modal-enter relative z-10 w-full max-w-md overflow-hidden rounded-[16px] border border-white/15 bg-white shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
        <div className="px-7 pt-7 pb-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FF6B00]/12">
            <Compass className="h-6 w-6 text-[#FF6B00]" />
          </div>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-[#FF6B00]">404</p>
          <h1 className="mt-1 text-[20px] font-bold text-[#16202C]">Page not found</h1>
          <p className="mt-2 text-[14px] font-medium leading-relaxed text-[#334155]">
            The page you are looking for is not available or may have been moved.
          </p>
        </div>
        <div className="flex justify-center border-t border-[#16202C]/10 bg-[#F4F5F7] px-7 py-4">
          <button
            type="button"
            onClick={() => navigate(isAuthenticated ? '/overview' : '/login', { replace: true })}
            className="inline-flex items-center gap-2 rounded-[10px] bg-[#FF6B00] px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-[#e86100] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            {isAuthenticated ? 'Back to Overview' : 'Back to Sign In'}
          </button>
        </div>
      </div>
    </div>
  );
};
