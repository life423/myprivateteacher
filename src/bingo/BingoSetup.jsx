import { useState } from 'react';
import { ArrowRight, Check, ChevronDown, Shuffle } from 'lucide-react';
import { conflict, DECKS, defaultBingo, label, poolFor, SPELLINGS, validSettings, voice } from '../../shared/bingo.js';
import { phonemeArticulationById } from '../data/phonemeArticulation.js';
import './bingo.css';

const examples = { k: 'kid', ck: 'duck', ph: 'phone', tch: 'catch', ai: 'rain', ea: 'leaf', igh: 'night', oa: 'boat', er: 'her', ur: 'turn' };

export function exampleFor(tile) {
  return examples[tile] ?? phonemeArticulationById(voice(tile)).keyword;
}

export function settingsOf(game) {
  if (!game) return defaultBingo;
  const { size, deck, custom, manual, partner } = game;
  return { size, deck, custom, manual, two: Boolean(partner) };
}

export default function BingoSetup({ classroom, initial, blocked, start, cancel }) {
  const [settings, set] = useState(initial || defaultBingo);
  const { size, deck, custom } = settings;
  const count = size ** 2;
  const pool = poolFor(settings);
  const patch = values => set(prev => ({ ...prev, ...values }));
  const [notice, setNotice] = useState('');
  const toggle = tile => {
    const other = conflict(custom, tile);
    setNotice(other && other !== tile ? `Swapped ${label(other)} for ${label(tile)} to keep one match per sound.` : '');
    patch({ custom: other === tile ? custom.filter(t => t !== tile) : [...custom.filter(t => t !== other), tile] });
  };
  const chooseSize = next => {
    const reset = deck !== 'custom' && pool.length < next ** 2;
    patch({ size: next, deck: reset ? 'mix' : deck });
    setNotice(reset ? 'Switched to Mixed sounds to fill this card.' : '');
  };
  return (
    <div className="bingo-setup">
      <div>
        <div className="bingo-field">Card size</div>
        <div className="bingo-sizes" role="group" aria-label="Card size">
          {[3, 4, 5].map(n => <button type="button" key={n} aria-pressed={size === n} onClick={() => chooseSize(n)}>{n} × {n}</button>)}
        </div>
      </div>
      <label>
        <span className="bingo-field">Sound group</span>
        <span className="bingo-select">
          <select aria-label="Sound group" value={deck} onChange={e => {
            patch({ deck: e.target.value });
            setNotice('');
          }}>
            {DECKS.map(d => <option key={d.id} value={d.id} disabled={d.pool.length < count}>{d.name}{d.pool.length < count ? ' (smaller cards)' : ''}</option>)}
            <option value="custom">Choose my sounds</option>
          </select>
          <ChevronDown aria-hidden="true" />
        </span>
      </label>
      {deck === 'custom' && <div className="bingo-custom">
        <div className="flex items-center justify-between gap-1">
          <strong>{pool.length} selected · need {count}</strong>
          <button type="button" className="bingo-link" onClick={() => { patch({ custom: [] }); setNotice(''); }}>Clear</button>
        </div>
        <div className="bingo-pool" role="group" aria-label="Choose sounds">
          {SPELLINGS.map(tile => {
            const card = phonemeArticulationById(voice(tile));
            const name = `${label(tile)} as in ${exampleFor(tile)}`;
            return <button type="button" key={tile} title={name} aria-label={name} aria-pressed={custom.includes(tile)} onClick={() => toggle(tile)}>
              {label(tile)}{label(tile) === 'th' && <small>{card.keyword}</small>}
            </button>;
          })}
        </div>
        {pool.length > count && <p>Each card uses {count} of your sounds.</p>}
      </div>}
      {notice && <p role="status" className="bingo-note">{notice}</p>}
      {classroom && <div>
        {[['manual', 'Confirm each tap'], ['two', 'Play my own card']].map(([id, text]) =>
          <label className="bingo-check" key={id}>
            <input type="checkbox" checked={settings[id]} onChange={e => patch({ [id]: e.target.checked })} />
            {text}
          </label>)}
      </div>}
      {blocked && <p role="status" className="bingo-note">{blocked}</p>}
      <button type="button" className="bingo-primary" disabled={Boolean(blocked) || !validSettings(settings)} onClick={() => start(settings)}>
        {initial ? <Shuffle aria-hidden="true" /> : null}
        {initial ? 'Deal new card' : classroom ? 'Start Sound Bingo' : 'Play Sound Bingo'}
        {!initial && <ArrowRight aria-hidden="true" />}
      </button>
      {cancel && <button type="button" className="bingo-secondary" onClick={cancel}>Keep playing</button>}
      {!classroom && !initial && <p className="bingo-note flex items-center justify-center gap-1"><Check size={16} aria-hidden="true" /> No timer. Replay any sound.</p>}
    </div>
  );
}
