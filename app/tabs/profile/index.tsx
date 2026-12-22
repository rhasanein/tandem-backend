import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { signOut } from 'firebase/auth';
import ErrorText from '@/components/ErrorText';
import { useSubmit } from '@/components/useSubmit';
import { useSession } from '@/context/SessionContext';
import { createInvite } from '@/lib/api';
import { auth } from '@/lib/firebase';
import Colors from '../../../constants/Colors';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, profile, membership } = useSession();
  const [code, setCode] = useState<string | null>(null);
  const { busy, error, submit } = useSubmit();
  // The backend checks this too. Hiding the button just avoids a dead end.
  const canInvite = membership?.role === 'owner' || membership?.role === 'admin';

  const getCode = () =>
    submit(async () => {
      if (!membership) return;
      setCode((await createInvite({ groupId: membership.groupId })).code);
    });

  return (
    <View style={styles.container}>
      <View style={styles.avatarContainer}>
        <View style={styles.avatarCircle}>
          <FontAwesome name="user" size={64} color="#FFADAD" />
        </View>
      </View>
      <View style={styles.infoRow}>
        <Text style={styles.label}>First Name</Text>
        <Text style={styles.input}>{profile?.firstName}</Text>
      </View>
      <View style={styles.infoRow}>
        <Text style={styles.label}>Email</Text>
        <Text style={styles.input}>{user?.email}</Text>
      </View>
      <View style={styles.infoRow}>
        <Text style={styles.label}>Group Role</Text>
        <Text style={styles.input}>{membership?.role}</Text>
      </View>
      {canInvite && (
        <View style={styles.infoRow}>
          <Text style={styles.label}>Your Friend Group Code</Text>
          {code ? (
            <Text style={styles.code} selectable>
              {code}
            </Text>
          ) : (
            <TouchableOpacity onPress={getCode} disabled={busy} accessibilityRole="button">
              <Text style={styles.code}>{busy ? 'Getting code...' : 'Get a code'}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
      <ErrorText>{error}</ErrorText>
      <TouchableOpacity style={styles.termsButton} onPress={() => router.push('/tabs/profile/terms')}>
        <Text style={styles.termsButtonText}>View Terms and Conditions</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.termsButton} onPress={() => submit(() => signOut(auth))}>
        <Text style={styles.termsButtonText}>Sign Out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
    padding: 24,
  },
  avatarContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  avatarCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#FFEFE8',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 16,
    color: '#222',
    width: 120,
  },
  input: {
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
    fontSize: 16,
    color: '#222',
    flex: 1,
    marginLeft: 8,
  },
  code: {
    fontSize: 16,
    color: '#6B6054',
    fontWeight: 'bold',
    marginLeft: 8,
    backgroundColor: '#E5DED8',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
  },
  termsButton: {
    backgroundColor: '#FFEFE8',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 24,
    alignSelf: 'center',
    marginTop: 24,
  },
  termsButtonText: {
    color: '#6B6054',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
});
