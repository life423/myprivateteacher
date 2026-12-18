import { forwardRef, useState } from 'react';

// A lesson code drawn as four sound boxes. Underneath it is one real input, so pasting, a
// phone's number keyboard, autofill and screen readers all work as with any text field; the
// boxes only show what has been typed and where the next number goes.
// onChange gets the digits (at most 4); onOverflow fires when more than 4 are pasted or typed,
// so the form can say so instead of silently joining a different lesson.
export const CODE_LENGTH = 4;
export const codeDigits = (text) => text.replace(/[^0-9]/g, '');

const CodeBoxes = forwardRef(function CodeBoxes({ id, value, onChange, onOverflow, describedBy, invalid = false, done = false, size = 'md', label }, ref) {
  const [focused, setFocused] = useState(false);
  const next = Math.min(value.length, CODE_LENGTH - 1);
  return (
    <span className={`code-boxes code-${size} ${invalid ? 'is-invalid' : ''} ${done ? 'is-done' : ''}`}>
      <input
        ref={ref}
        id={id}
        name='lesson-code'
        type='text'
        inputMode='numeric'
        autoComplete='off'
        enterKeyHint='go'
        spellCheck='false'
        aria-label={label}
        aria-describedby={describedBy}
        aria-invalid={invalid}
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(event) => {
          const digits = codeDigits(event.target.value);
          if (digits.length > CODE_LENGTH) onOverflow?.();
          onChange(digits.slice(0, CODE_LENGTH));
        }}
      />
      {Array.from({ length: CODE_LENGTH }, (_, index) => (
        <span key={index} aria-hidden='true' className={`code-box ${value[index] ? 'is-filled' : ''} ${focused && index === next && value.length < CODE_LENGTH ? 'is-next' : ''}`}>
          {value[index] || ''}
        </span>
      ))}
    </span>
  );
});

export default CodeBoxes;
