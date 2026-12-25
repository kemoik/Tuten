// Set VITE_BACKEND_URL at build time (e.g. https://tuten-backend.onrender.com).
// Falls back to the local backend for development.
const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001').replace(/\/+$/, '');

export async function stkPush({ phone, amount, ref }) {
  try {
    const response = await fetch(`${BACKEND_URL}/api/mpesa/stkpush`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        phone,
        amount,
        accountReference: ref,
      }),
    });

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('M-Pesa request failed:', error);
    throw error;
  }
}