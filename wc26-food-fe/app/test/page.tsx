export default function TestPage() {
  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        textAlign: 'center',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <div style={{ fontSize: 48, marginBottom: 16 }}>✅</div>
      <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 8 }}>
        Next.js is working!
      </h1>
      <p style={{ color: '#666', fontSize: 14 }}>
        If you can see this page on mobile via ngrok, the server is reachable.
      </p>
    </div>
  );
}
