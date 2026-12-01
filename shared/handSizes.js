// Scale around the pointing fingertip. Both gloves use the same size within a lesson.
export const HAND_SCALES = Object.freeze({ Small: 0.55, Medium: 0.8, Large: 1.1 });
export const DEFAULT_HAND_SIZE = 'Medium';
export const isHandSize = (size) => typeof size === 'string' && Object.hasOwn(HAND_SCALES, size);
