import { useCallback, useEffect, useRef, useState } from 'react';
import { getPhotoUrls } from '@/lib/api';

export interface PhotoUrl {
  url: string;
  expiresAt: number;
}

/**
 * Gets links for a list of memories in one call, and only asks for the ones
 * it doesn't have yet. The links expire, so `refresh` replaces an old one.
 */
export function usePhotoUrls(groupId: string | null, memoryIds: string[]) {
  const [photos, setPhotos] = useState<Record<string, PhotoUrl>>({});
  const requested = useRef(new Set<string>());
  const currentGroup = useRef(groupId);

  const load = useCallback(
    async (ids: string[]) => {
      if (!groupId || ids.length === 0) return;
      ids.forEach((id) => requested.current.add(id));
      try {
        const { urls, expiresAt } = await getPhotoUrls({ groupId, memoryIds: ids });
        if (currentGroup.current !== groupId) return;
        const expires = Date.parse(expiresAt);
        setPhotos((prev) => ({
          ...prev,
          ...Object.fromEntries(
            Object.entries(urls).map(([id, url]) => [id, { url, expiresAt: expires }])
          ),
        }));
      } catch (err) {
        // Forget them, so they're asked for again the next time the feed changes.
        ids.forEach((id) => requested.current.delete(id));
        console.warn('photos failed to load', (err as { code?: string }).code);
      }
    },
    [groupId]
  );

  useEffect(() => {
    currentGroup.current = groupId;
    requested.current.clear();
    setPhotos({});
  }, [groupId]);

  // A string, because the array is a new one on every render.
  const key = memoryIds.join(',');
  useEffect(() => {
    load(key.split(',').filter((id) => id && !requested.current.has(id)));
  }, [key, load]);

  const refresh = useCallback((id: string) => load([id]), [load]);
  return { photos, refresh };
}
