import { FlatList } from 'react-native';
import type { BucketItem } from '@/context/GroupContext';
import BucketListItem from './BucketListItem';

// THIS USES THE BUCKETLISTITEM COMPONENT TO SHOWCASE A LIST OF ITEMS
export default function BucketList({
  items,
  onComplete,
}: {
  items: BucketItem[];
  /** Leave out when this person can't complete the items. */
  onComplete?: (item: BucketItem) => void;
}) {
  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <BucketListItem item={item} onComplete={onComplete} />}
      showsVerticalScrollIndicator={false}
    />
  );
}
