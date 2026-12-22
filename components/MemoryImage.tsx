import { useEffect, useState } from 'react';
import { Image, ImageStyle, StyleProp } from 'react-native';
import { getDownloadURL, ref } from 'firebase/storage';
import { storage } from '@/lib/firebase';

/** Shows a photo from Cloud Storage. storage.rules checks they're a member. */
export default function MemoryImage({ path, style }: { path: string; style: StyleProp<ImageStyle> }) {
  const [url, setUrl] = useState<string>();

  useEffect(() => {
    let current = true;
    getDownloadURL(ref(storage, path))
      .then((next) => {
        if (current) setUrl(next);
      })
      .catch((err) => console.warn('photo failed to load', err.code));
    return () => {
      current = false;
    };
  }, [path]);

  return <Image source={url ? { uri: url } : undefined} style={style} />;
}
