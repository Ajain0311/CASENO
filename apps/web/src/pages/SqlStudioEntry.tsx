import { useEffect } from 'react';
import { Link } from 'react-router-dom';

function studioUrl(): string | null {
  const configured = import.meta.env.VITE_SQL_STUDIO_ORIGIN;
  if (!configured) return null;
  try {
    const url = new URL(configured);
    if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null;
    if (url.origin === window.location.origin) return null;
    if (url.protocol !== 'https:' && !(import.meta.env.DEV && url.origin === 'http://127.0.0.1:8787')) return null;
    return url.origin + '/';
  } catch {
    return null;
  }
}

export function SqlStudioEntry() {
  const target = studioUrl();
  useEffect(() => {
    if (target) window.location.replace(target);
  }, [target]);

  return (
    <main className="grid min-h-[100dvh] place-items-center bg-slate-950 p-6 text-slate-100">
      <section className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">CASENO · SQL Studio</p>
        <h1 className="mt-4 text-2xl font-semibold">{target ? 'Opening SQL Studio' : 'SQL Studio is offline'}</h1>
        <p className="my-5 text-sm leading-6 text-slate-300">
          {target ? 'Sign in on the private console using your password and authenticator.' :
            'The private console is not connected. Contact the site owner for access.'}
        </p>
        {target ? <a className="text-emerald-300 underline" href={target} rel="noreferrer">Continue to sign-in</a> :
          <Link className="text-emerald-300 underline" to="/">Return home</Link>}
      </section>
    </main>
  );
}
