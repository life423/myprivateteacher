import { createContext, useContext } from 'react';

// Where the tutor's teaching dock sits: 'side' (under the video) or 'bottom' (under the board),
// or null where there is no dock (the student, tablets held upright, phones).
export const TeachingDock = createContext(null);
export const useTeachingDock = () => useContext(TeachingDock);
