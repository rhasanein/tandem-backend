import { Image, ImageStyle, StyleProp } from 'react-native';
import type { PhotoUrl } from './usePhotoUrls';

/** Shows a memory's photo. Asks for a new link if this one ran out. */
export default function MemoryImage({
  photo,
  onExpired,
  style,
}: {
  photo?: PhotoUrl;
  onExpired: () => void;
  style: StyleProp<ImageStyle>;
}) {
  return (
    <Image
      source={photo && { uri: photo.url }}
      onError={() => {
        // Only when it's expired, so a broken photo doesn't ask forever.
        if (photo && photo.expiresAt <= Date.now()) onExpired();
      }}
      style={style}
    />
  );
}
