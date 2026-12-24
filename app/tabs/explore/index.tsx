import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import MemoryImage from '@/components/MemoryImage';
import { usePhotoUrls } from '@/components/usePhotoUrls';
import { Activity, useGroup } from '@/context/GroupContext';
import Colors from '../../../constants/Colors';

function describe({ type, actorName, itemTitle }: Activity) {
  switch (type) {
    case 'item_added':
      return `${actorName} added "${itemTitle}"`;
    case 'item_completed':
      return `${actorName} completed "${itemTitle}"`;
    case 'memory_added':
      return itemTitle
        ? `${actorName} shared a memory of "${itemTitle}"`
        : `${actorName} shared a memory`;
  }
}

export default function ExploreScreen() {
  const { groupId, memories, activity } = useGroup();
  const { photos, refresh } = usePhotoUrls(
    groupId,
    memories.map((m) => m.id)
  );

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.header}>Home</Text>
      </View>
      <ScrollView showsVerticalScrollIndicator={false}>
        {activity.length > 0 && (
          <View style={styles.card}>
            {activity.map((entry) => (
              <Text key={entry.id} style={styles.activity}>
                {describe(entry)}
              </Text>
            ))}
          </View>
        )}
        <Text style={styles.subheader}>See what your friends have kept!</Text>
        {memories.length === 0 && (
          <Text style={styles.meta}>
            No memories yet. Complete something on your bucket list to add the first one.
          </Text>
        )}
        {memories.map((memory) => (
          <View key={memory.id} style={styles.card}>
            <MemoryImage
              photo={photos[memory.id]}
              onExpired={() => refresh(memory.id)}
              style={styles.image}
            />
            <View style={styles.captionRow}>
              <FontAwesome name="user-circle-o" size={22} color="#6B6054" style={{ marginRight: 8 }} />
              <View>
                {memory.itemTitle && (
                  <Text style={styles.caption}>
                    <Text style={{ fontWeight: 'bold' }}>{memory.itemTitle}</Text>
                  </Text>
                )}
                <Text style={styles.meta}>
                  From {memory.createdByName}, {memory.createdAt.toDate().toLocaleDateString()}
                </Text>
              </View>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
    paddingHorizontal: 16,
    paddingTop: 40,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  header: {
    fontSize: 28,
    fontWeight: '700',
    color: '#222',
  },
  subheader: {
    color: '#FFADAD',
    fontWeight: '700',
    fontSize: 16,
    marginBottom: 16,
  },
  card: {
    backgroundColor: '#FFF6F2',
    borderRadius: 20,
    padding: 12,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  image: {
    width: '100%',
    height: 160,
    borderRadius: 16,
    marginBottom: 12,
  },
  captionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  caption: {
    fontSize: 16,
    color: '#222',
    marginBottom: 2,
  },
  meta: {
    fontSize: 13,
    color: '#6B6054',
  },
  activity: {
    fontSize: 14,
    color: '#6B6054',
    paddingVertical: 3,
  },
});
