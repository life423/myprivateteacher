import './games.css';

// A small picture of each game in play, used on game cards and in the home page spotlight.
const tile = 'game-art-tile border-2 border-slate-300 bg-white text-slate-900 shadow-[0_3px_0_rgb(203_213_225)]';

function Ladder() {
  return (
    <div className='game-art-stack'>
      <p className='game-art-caption text-slate-500'>
        căt <span aria-hidden='true'>→</span> căp <span aria-hidden='true'>→</span> <span className='text-violet-700'>măp</span>
      </p>
      <div className='game-art-row'>
        <span className='game-art-tile border-[3px] border-emerald-600 bg-emerald-50'>
          <span className='game-art-chip border-2 border-slate-300 bg-white text-slate-900'>m</span>
        </span>
        <span className='game-art-tile border-[3px] border-emerald-600 bg-emerald-50'>
          <span className='game-art-chip border-2 border-amber-500 bg-amber-200 text-slate-900'>a</span>
        </span>
        <span className='game-art-tile border-[3px] border-dashed border-slate-400 bg-white' />
      </div>
    </div>
  );
}

function Pop() {
  return (
    <div className='game-art-stack'>
      <p className='game-art-caption text-violet-700'>Put the sounds back in order</p>
      <div className='game-art-row'>
        {['t', 'ă', 'c'].map((sound) => (
          <span key={sound} className='game-art-tile rounded-full bg-emerald-600 text-white ring-4 ring-emerald-200'>
            {sound}
          </span>
        ))}
      </div>
    </div>
  );
}

function Bridge() {
  return (
    <div className='game-art-stack'>
      <div className='game-art-row'>
        {['D', 'E', null, 'G'].map((letter, i) =>
          letter ? (
            <span key={i} className={tile}>{letter}</span>
          ) : (
            <span key={i} className='game-art-tile border-2 border-dashed border-amber-400 bg-amber-50' />
          ),
        )}
      </div>
      <div className='game-art-row'>
        {['F', 'Q'].map((letter) => (
          <span key={letter} className={`${tile} game-art-tile-sm`}>{letter}</span>
        ))}
      </div>
    </div>
  );
}

function Bingo() {
  const cells = ['sh', 'm', 't', 'ch', 's', 'p', 'f', 'n', 'k'];
  const marked = new Set(['sh', 's', 'k']); // a winning diagonal
  return (
    <div className='game-art-stack'>
      <p className='game-art-caption text-sky-800'>Three in a row wins!</p>
      <div className='game-art-grid'>
        {cells.map((cell) => (
          <span
            key={cell}
            className={`game-art-tile game-art-tile-sm border-2 ${marked.has(cell) ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-300 bg-white text-slate-900'}`}
          >
            {cell}
          </span>
        ))}
      </div>
    </div>
  );
}

const ART = {
  ladder: [Ladder, 'Word Ladder: cat changed to cap, then to map, with m and a placed in sound boxes'],
  pop: [Pop, 'Phoneme Pop: the sounds t, short a and c waiting to be put back in order'],
  bridge: [Bridge, 'Alphabet Bridge: D, E, a gap, then G, with F and Q to choose from'],
  bingo: [Bingo, 'Sound Bingo: a three by three card of letters with a full diagonal marked'],
};

export default function GameArt({ id, className = '' }) {
  const [Picture, label] = ART[id];
  return (
    <div role='img' aria-label={label} className={`game-art ${className}`}>
      <Picture />
    </div>
  );
}
