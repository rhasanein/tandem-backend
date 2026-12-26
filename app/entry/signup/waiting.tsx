import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import Loading from '@/components/Loading';
import LogoCircles from '@/components/LogoCircles';
import { useSession } from '@/context/SessionContext';

/** Where people wait after using an invite code. It updates by itself. */
export default function WaitingScreen() {
  const router = useRouter();
  const { joinRequest, membership } = useSession();
  if (!joinRequest) return <Loading />;

  const { groupId, groupName, status } = joinRequest;
  const anotherCode = () => router.replace('/entry/signup/join-friendgroup');

  if (status === 'accepted') {
    // The membership can load a moment after the answer.
    if (membership?.groupId !== groupId) return <Loading />;
    return (
      <Message
        title="You're in!"
        subtitle={`Welcome to ${groupName}.`}
        button="Start Adding Activities"
        onPress={() => router.replace('/entry/signup/add-activities')}
      />
    );
  }
  if (status === 'declined') {
    return (
      <Message
        title="Request declined"
        subtitle={`You weren't let into ${groupName}. You can ask again with a new invite code.`}
        button="Enter Another Code"
        onPress={anotherCode}
      />
    );
  }
  return (
    <Message
      title="Almost there"
      subtitle={`We asked ${groupName} to let you in. This page updates when they answer.`}
      button="Enter Another Code"
      onPress={anotherCode}
    />
  );
}

interface MessageProps {
  title: string;
  subtitle: string;
  button: string;
  onPress: () => void;
}

function Message({ title, subtitle, button, onPress }: MessageProps) {
  return (
    <View style={styles.container}>
      <View style={styles.logoContainer}>
        <LogoCircles />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
      <TouchableOpacity style={styles.button} onPress={onPress} accessibilityRole="button">
        <Text style={styles.buttonText}>{button}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FDF3EC',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    textAlign: 'center',
    color: '#222',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    color: '#222',
    marginBottom: 32,
  },
  button: {
    backgroundColor: '#FFB6B6',
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 32,
    alignItems: 'center',
  },
  buttonText: {
    color: '#222',
    fontSize: 18,
    fontWeight: '700',
  },
});
