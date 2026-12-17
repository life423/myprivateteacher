import { Star } from 'lucide-react';

// Leave the sound tiles and mouth picture visible while the word is read.
export default function CelebrationOverlay({ show, word }) {
  if (!show) return null;
  return (
    <div role="status" className="flex items-center gap-3 rounded-full bg-emerald-100 px-5 py-2 text-2xl font-bold text-emerald-900">
      <Star aria-hidden="true" className="size-6 fill-yellow-300 text-amber-600 motion-safe:animate-bounce" />
      <span className="sr-only">Correct! </span><span>{word}</span>
      <Star aria-hidden="true" className="size-6 fill-yellow-300 text-amber-600 motion-safe:animate-bounce" />
    </div>
  );
}
