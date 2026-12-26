import { StyleSheet, View } from 'react-native';
import BackButton from '@/components/BackButton';
import Screen from '@/components/Screen';
import Text from '@/components/Text';

const TERMS = [
  ['Look out for your group', 'Share activities and moments with intention, and respect what your group cares about.'],
  ['Share respectfully', 'Only post things your group would feel comfortable seeing.'],
  ['Be real', 'Tandem is for close friends, not for clout.'],
  ['No harm', 'Bullying, harassment and leaving people out will get you removed from the app.'],
  ['Your group stays private', "Only your group can see what's posted in it."],
];

export default function TermsScreen() {
  return (
    <Screen>
      <BackButton />
      <Text variant="title">Terms</Text>
      <Text style={styles.intro}>
        Tandem is a space for trust, joy and shared memories between real friends. By using it, you
        agree to these.
      </Text>
      <View style={styles.list}>
        {TERMS.map(([title, body]) => (
          <View key={title}>
            <Text variant="heading">{title}</Text>
            <Text>{body}</Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { marginTop: 10 },
  list: { marginTop: 28, gap: 20 },
});
