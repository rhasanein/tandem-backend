import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import AddRow from '@/components/AddRow';
import Button from '@/components/Button';
import CheckRow from '@/components/CheckRow';
import ErrorText from '@/components/ErrorText';
import Screen from '@/components/Screen';
import Text from '@/components/Text';
import { useSubmit } from '@/components/useSubmit';
import { circleColors } from '@/constants/theme';
import { useSession } from '@/context/SessionContext';
import { addBucketItem } from '@/lib/api';

const defaultActivities = [
  'Pull an all-nighter together',
  'Sit in on a random class',
  'Host a dinner in a dorm kitchen',
  'Take a 24-hour group trip',
  'Take graduation photos in a weird outfit',
];

export default function AddActivitiesScreen() {
  const [selected, setSelected] = useState<string[]>([]);
  const [customActivities, setCustomActivities] = useState<string[]>([]);
  const router = useRouter();
  const groupId = useSession().membership?.groupId;
  const { busy, error, submit } = useSubmit();

  const addSelected = () =>
    submit(async () => {
      if (!groupId) return;
      for (const title of selected) {
        await addBucketItem({ groupId, title });
        // Unselect each one once it's saved, so trying again after an error
        // doesn't add it twice.
        setSelected((prev) => prev.filter((a) => a !== title));
      }
      router.replace('/tabs/explore');
    });

  const toggleSelect = (activity: string) => {
    setSelected((prev) =>
      prev.includes(activity)
        ? prev.filter((a) => a !== activity)
        : [...prev, activity]
    );
  };

  const addCustom = (title: string) => {
    if (![...defaultActivities, ...customActivities].includes(title)) {
      setCustomActivities((prev) => [...prev, title]);
    }
    setSelected((prev) => (prev.includes(title) ? prev : [...prev, title]));
    return true;
  };

  const count = selected.length;
  return (
    <Screen
      topInset={false}
      footer={
        <Button
          label={busy ? 'Adding...' : count === 0 ? 'Skip for now' : `Add ${count} to the list`}
          onPress={addSelected}
          disabled={busy || !groupId}
        />
      }
    >
      <Text variant="title">What do you want to do first?</Text>
      <Text style={styles.intro}>Pick a few to start your group&apos;s list, or write your own.</Text>
      <View style={styles.list}>
        {[...defaultActivities, ...customActivities].map((activity, i) => (
          <CheckRow
            key={activity}
            title={activity}
            checked={selected.includes(activity)}
            color={circleColors[i % circleColors.length]}
            onPress={() => toggleSelect(activity)}
          />
        ))}
        <AddRow placeholder="Something else" onAdd={addCustom} />
      </View>
      <ErrorText>{error}</ErrorText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { marginTop: 10 },
  list: { marginTop: 24, gap: 8 },
});
