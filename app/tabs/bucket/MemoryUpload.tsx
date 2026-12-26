import { useRef, useState } from 'react';
import { Alert, Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import Button from '@/components/Button';
import ErrorText from '@/components/ErrorText';
import Screen from '@/components/Screen';
import Text from '@/components/Text';
import { useSubmit } from '@/components/useSubmit';
import { colors } from '@/constants/theme';
import { useGroup } from '@/context/GroupContext';
import { useSession } from '@/context/SessionContext';
import { createMemory, uploadPhoto } from '@/lib/api';
import { personColor } from '@/lib/people';

export default function MemoryUpload() {
  const { activity, itemId } = useLocalSearchParams<{ activity?: string; itemId?: string }>();
  const router = useRouter();
  const [photo, setPhoto] = useState<string | null>(null);
  const { groupId, members } = useGroup();
  const { user } = useSession();
  const { busy, error, submit } = useSubmit();
  // Where the current photo was uploaded, so trying again doesn't upload it
  // twice or post the same memory twice.
  const uploaded = useRef<{ uri: string; path: string } | null>(null);

  const handlePickPhoto = async () => {
    // Alert.alert does nothing on web.
    if (Platform.OS === 'web') {
      await pickImage('library');
      return;
    }
    Alert.alert(
      'Choose Photo Source',
      'Where would you like to get your photo from?',
      [
        {
          text: 'Camera',
          onPress: () => pickImage('camera'),
        },
        {
          text: 'Photo Library',
          onPress: () => pickImage('library'),
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ]
    );
  };

  const pickImage = async (source: 'camera' | 'library') => {
    try {
      const permission = source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert('Permission Required', 'Please grant permission to access your photos/camera');
        return;
      }

      const launch =
        source === 'camera'
          ? ImagePicker.launchCameraAsync
          : ImagePicker.launchImageLibraryAsync;
      const result = await launch({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled) {
        setPhoto(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const handlePostMemory = () =>
    submit(async () => {
      if (!photo || !groupId) return;
      if (uploaded.current?.uri !== photo) {
        uploaded.current = { uri: photo, path: await uploadPhoto(groupId, photo) };
      }
      await createMemory({ groupId, photoPath: uploaded.current.path, itemId });
      // Take this screen off the bucket tab before switching to the feed.
      router.back();
      router.navigate('/tabs/explore');
    });

  return (
    <Screen
      heroColor={personColor(members, user?.uid)}
      hero={
        <>
          <Text variant="hero">You did it!</Text>
          <Text style={styles.intro}>
            Add a photo of <Text variant="strong">{activity || 'what you did'}</Text> so everyone
            remembers it.
          </Text>
        </>
      }
      footer={
        <>
          <Button
            label={busy ? 'Sharing...' : 'Share with the group'}
            onPress={handlePostMemory}
            disabled={busy || !photo}
          />
          <Button label="Skip the photo" variant="quiet" onPress={() => router.back()} />
        </>
      }
    >
      <Pressable
        style={[styles.photoBox, !photo && styles.emptyBox]}
        onPress={handlePickPhoto}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={photo ? 'Change the photo' : 'Choose a photo'}
      >
        {photo ? (
          <>
            <Image source={{ uri: photo }} style={styles.photo} />
            <View style={styles.change}>
              <Text variant="strong" style={styles.changeText}>
                Change
              </Text>
            </View>
          </>
        ) : (
          <>
            <Ionicons name="camera-outline" size={40} color={colors.ink} />
            <Text variant="strong">Choose a photo</Text>
          </>
        )}
      </Pressable>
      <ErrorText>{error}</ErrorText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { marginTop: 10 },
  photoBox: {
    width: '100%',
    aspectRatio: 4 / 3,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    overflow: 'hidden',
    borderRadius: 24,
    backgroundColor: colors.surface,
  },
  emptyBox: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.muted },
  photo: { width: '100%', height: '100%' },
  change: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
  },
  changeText: { fontSize: 14, lineHeight: 18 },
});
