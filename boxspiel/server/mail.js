// Codes per E-Mail. Mit Schlüssel über die HTTP-Schnittstelle von Resend, sonst nur in der Konsole des eigenen Rechners.
export const textOf = code => `Your Rampaws sign-in code is ${code}. It works for 10 minutes. If you did not ask for it, you can ignore this email.`;
export function mailer({ key, from, live, log = console.log, send = fetch }) {
  if (key && from) return async (to, code) => {
    const res = await send('https://api.resend.com/emails', { method: 'POST', signal: AbortSignal.timeout(8000),
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject: `${code} is your Rampaws code`, text: textOf(code) }) });
    if (!res.ok) throw new Error('mail ' + res.status); // ohne Adresse und Code, das hier landet im Protokoll
  };
  return live ? null : async (to, code) => { log(`Sign-in code for ${to}: ${code}`); };
}
