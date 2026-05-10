'use client';

import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[GlobalError]', error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-dvh px-6 text-center bg-background">
      <div className="max-w-sm mx-auto">
        <div className="text-5xl mb-4">😵</div>
        <h1 className="text-xl font-bold mb-2">Ối, có lỗi xảy ra!</h1>
        <p className="text-muted text-sm mb-6">
          Vui lòng thử lại hoặc quét lại mã QR.
        </p>
        <button
          onClick={reset}
          className="bg-accent hover:bg-accent-hover text-white font-semibold px-6 py-3 rounded-xl active:scale-95 transition-all"
        >
          Thử lại
        </button>
      </div>
    </div>
  );
}
