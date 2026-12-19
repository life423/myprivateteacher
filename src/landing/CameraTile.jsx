// A lesson video tile: a photo of the person at their desk (picture), or without one a soft room
// gradient with initials. Always a name label. A ring lights up while this person is
// speaking (here, while a recorded sound plays).
// tone: 'tutor' (cool blue room) or 'student' (warm amber room), from the tile colours.
// picture: a path such as /landing/cam-tutor, with -160.webp and -320.webp (for sharp screens) beside it.
export default function CameraTile({ initials, label, picture, speaking = false, tone = 'tutor', className = '' }) {
  return (
    <div className={`cam-tile cam-${tone} ${speaking ? 'is-speaking' : ''} ${className}`} aria-hidden='true'>
      {picture
        ? <img className='cam-picture' src={`${picture}-160.webp`} srcSet={`${picture}-160.webp 1x, ${picture}-320.webp 2x`} alt='' width='160' height='120' loading='lazy' decoding='async' draggable='false' />
        : <span className='cam-initials'>{initials}</span>}
      <span className='cam-label'>{label}</span>
    </div>
  );
}
