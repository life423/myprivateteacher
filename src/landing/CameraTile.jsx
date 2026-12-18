// A lesson video tile, drawn without a face: a soft room gradient, initials and a name label.
// A ring lights up while this person is speaking (here, while a recorded sound plays).
// tone: 'tutor' (cool blue room) or 'student' (warm amber room), from the tile colours.
export default function CameraTile({ initials, label, speaking = false, tone = 'tutor', className = '' }) {
  return (
    <div className={`cam-tile cam-${tone} ${speaking ? 'is-speaking' : ''} ${className}`} aria-hidden='true'>
      <span className='cam-initials'>{initials}</span>
      <span className='cam-label'>{label}</span>
    </div>
  );
}
