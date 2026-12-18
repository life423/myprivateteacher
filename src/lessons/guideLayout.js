import { chooseArrangement } from '../whiteboard/layout/arrangement.js';

// Shared by the tutor-only desktop reservation and its fixed reading surface.
// Docked, it takes the tutor's side-column width, so it opens exactly where that column is.
export const TUTOR_GUIDE_WIDTH = 'var(--teacher-sidebar-width, clamp(520px,40vw,560px))';
export const canDockTutorGuide = (width, height) => width >= 1024 && chooseArrangement(width, height) === 'side';
