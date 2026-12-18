import { Link } from './router.jsx';

// An address the site doesn't have. The server answers it with a real 404.
export default function NotFoundPage() {
  return (
    <main className='flex min-h-dvh items-center justify-center bg-gradient-to-b from-violet-50 to-white px-4 py-12'>
      <div className='w-full max-w-sm rounded-3xl bg-white p-8 text-center shadow-xl ring-1 ring-slate-200'>
        <h1 className='text-2xl font-extrabold text-slate-900'>Page not found</h1>
        <p className='mt-2 text-slate-600'>That page isn’t here. It may have moved, or the link may be mistyped.</p>
        <div className='mt-6 grid gap-2'>
          <Link to='/' className='rounded-xl bg-violet-600 px-4 py-3 font-semibold text-white hover:bg-violet-700'>Go to the home page</Link>
          <Link to='/games' className='rounded-xl border border-slate-300 px-4 py-3 font-semibold text-slate-700 hover:bg-slate-50'>Play reading games</Link>
        </div>
      </div>
    </main>
  );
}
