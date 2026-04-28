'use client';

import { Loader2 } from 'lucide-react';

interface SubmitButtonProps {
  label: string;
  loadingLabel?: string;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
}

export default function SubmitButton({
  label,
  loadingLabel = 'Đang xử lý...',
  loading = false,
  disabled = false,
  icon,
}: SubmitButtonProps) {
  return (
    <button
      type="submit"
      disabled={disabled || loading}
      className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-accent text-white text-base font-bold
        hover:bg-accent-hover active:scale-[0.98] transition-all
        disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100
        shadow-lg shadow-accent/20"
    >
      {loading ? (
        <>
          <Loader2 size={18} className="animate-spin" />
          <span>{loadingLabel}</span>
        </>
      ) : (
        <>
          {icon}
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
