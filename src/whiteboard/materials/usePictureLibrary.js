import { useCallback, useEffect, useMemo, useState } from 'react';

export function usePictureLibrary(room, confirmedRoom, status) {
  // The picture library, which this tutor's live room can draw from.
  const [library, setLibrary] = useState([]);
  const [libraryState, setLibraryState] = useState({ status: 'waiting' });
  const [libraryAttempt, setLibraryAttempt] = useState(0);
  const retryLibrary = useCallback(() => setLibraryAttempt((attempt) => attempt + 1), []);
  // One private object URL per image per room, shared by the panel and drawer.
  // Lazy thumbnail components request an image only when it approaches the viewport.
  const libraryPreviews = useMemo(() => new Map(), [room.code, room.key]);
  useEffect(() => () => {
    for (const preview of libraryPreviews.values()) {
      preview.cancelled = true;
      preview.controller.abort();
      if (preview.url) URL.revokeObjectURL(preview.url);
    }
    libraryPreviews.clear();
  }, [libraryPreviews]);
  const loadLibraryImage = useCallback((id) => {
    if (!room.code || !room.key) return Promise.reject(new Error('The lesson is reconnecting.'));
    if (libraryPreviews.has(id)) return libraryPreviews.get(id).promise;
    const preview = { controller: new AbortController(), cancelled: false, url: null };
    preview.promise = fetch(`/api/rooms/${room.code}/library/${encodeURIComponent(id)}/image`, {
      headers: { 'X-Room-Key': room.key }, signal: preview.controller.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error('The picture could not be loaded.');
      const blob = await response.blob();
      if (preview.cancelled) throw new Error('The lesson changed.');
      preview.url = URL.createObjectURL(blob);
      return preview.url;
    }).catch((error) => {
      if (libraryPreviews.get(id) === preview) libraryPreviews.delete(id);
      throw error;
    });
    libraryPreviews.set(id, preview);
    return preview.promise;
  }, [libraryPreviews, room.code, room.key]);

  // A WebSocket opening is not enough: wait for the server to confirm the room.
  // Rejoining after a restart gets a new confirmation and reloads the catalog.
  useEffect(() => {
    if (status !== 'open' || !confirmedRoom?.code || !confirmedRoom?.key) {
      setLibraryState({ status: 'waiting' });
      return undefined;
    }
    const controller = new AbortController();
    let live = true;
    let timedOut = false;
    setLibraryState({ status: 'loading' });
    const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, 50000);
    fetch(`/api/rooms/${confirmedRoom.code}/library`, {
      headers: { 'X-Room-Key': confirmedRoom.key }, signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error('The picture library could not be loaded.');
      const data = await response.json();
      if (!Array.isArray(data.cards)) throw new Error('The picture library could not be loaded.');
      if (live) {
        setLibrary(data.cards);
        setLibraryState({ status: 'ready' });
      }
    }).catch(() => {
      if (live) setLibraryState({ status: 'error', message: timedOut
        ? 'The picture library is taking too long to respond. Please try again.'
        : 'The picture library could not be loaded. Please try again.' });
    }).finally(() => clearTimeout(timeout));
    return () => {
      live = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [confirmedRoom, status, libraryAttempt]);

  return { library, libraryState, retryLibrary, loadLibraryImage };
}
