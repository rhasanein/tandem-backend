import { View, StyleSheet, SafeAreaView, Text, Modal, TextInput, Button } from 'react-native';
import DropDownPicker from 'react-native-dropdown-picker';
import { useState } from 'react';
import { useRouter } from 'expo-router';

import ErrorText from '@/components/ErrorText';
import { useSubmit } from '@/components/useSubmit';
import { BucketItem, useGroup } from '@/context/GroupContext';
import { useSession } from '@/context/SessionContext';
import { addBucketItem, completeBucketItem } from '@/lib/api';
import Header from './Header';
import BucketSummary from './BucketSummary';
import BucketList from './BucketList';

export default function BucketScreen() {
  const router = useRouter();
  const uid = useSession().user?.uid ?? '';
  const { groupId, members, items } = useGroup();
  const [pickedUser, setSelectedUser] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [addTarget, setAddTarget] = useState<'shared' | 'individual' | null>(null);
  const adding = useSubmit();
  const completing = useSubmit();

  // Start on your own list, and go back to it if the person you picked leaves.
  const selectedUser = members.some((m) => m.id === pickedUser) ? pickedUser : uid;
  const isOwnList = selectedUser === uid;
  const sharedItems = items.filter((i) => i.ownerUid === null);
  const personalItems = items.filter((i) => i.ownerUid === selectedUser);

  const handleComplete = (item: BucketItem) =>
    completing.submit(async () => {
      if (!groupId) return;
      const { alreadyCompleted } = await completeBucketItem({ groupId, itemId: item.id });
      // If a friend got to it first, there's nothing to celebrate twice.
      if (alreadyCompleted) return;
      router.push({
        pathname: '/tabs/bucket/MemoryUpload',
        params: { activity: item.title, itemId: item.id },
      });
    });

  const closeModal = () => {
    setAddTarget(null);
    setNewItemTitle('');
  };

  const handleSubmitNewItem = () =>
    adding.submit(async () => {
      const title = newItemTitle.trim();
      if (!title || !groupId) return;
      await addBucketItem({ groupId, title, personal: addTarget === 'individual' });
      closeModal();
    });

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <Header />
        <ErrorText>{completing.error}</ErrorText>

        <Text style={styles.listHeader}>Shared Bucket List</Text>
        <BucketSummary
          total={sharedItems.length}
          completed={sharedItems.filter((i) => i.completed).length}
          onAdd={() => setAddTarget('shared')}
        />
        <BucketList items={sharedItems} onComplete={handleComplete} />

        <View style={styles.individualHeader}>
          <Text style={styles.listHeader}>Individual Bucket List: </Text>
          <DropDownPicker
            open={open}
            value={selectedUser}
            items={members.map((m) => ({
              label: m.id === uid ? `${m.firstName} (you)` : m.firstName,
              value: m.id,
            }))}
            setOpen={setOpen}
            setValue={setSelectedUser}
            containerStyle={{ flex: 1 }}
            style={styles.picker}
            textStyle={styles.pickerText}
            dropDownContainerStyle={styles.dropdownContainer}
            listItemLabelStyle={styles.pickerText}
            zIndex={1000}
          />
        </View>

        {/* Only you can add to your own list or complete things on it. */}
        <BucketSummary
          total={personalItems.length}
          completed={personalItems.filter((i) => i.completed).length}
          onAdd={isOwnList ? () => setAddTarget('individual') : undefined}
        />
        <BucketList items={personalItems} onComplete={isOwnList ? handleComplete : undefined} />

        {/* Modal for adding new item */}
        <Modal
          visible={addTarget !== null}
          transparent
          animationType="slide"
          onRequestClose={closeModal}
        >
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.3)' }}>
            <View style={{ backgroundColor: '#fff', padding: 24, borderRadius: 12, width: 300 }}>
              <Text style={{ fontWeight: '700', fontSize: 18, marginBottom: 12 }}>Add New Bucket List Item</Text>
              <TextInput
                placeholder="Enter item title"
                value={newItemTitle}
                onChangeText={setNewItemTitle}
                maxLength={100}
                style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 8, marginBottom: 16 }}
              />
              <ErrorText>{adding.error}</ErrorText>
              <Button title="Add" onPress={handleSubmitNewItem} disabled={adding.busy} />
              <Button title="Cancel" color="#999" onPress={closeModal} />
            </View>
          </View>
        </Modal>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFEFE8',
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  listHeader: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 20,
    marginBottom: 8,
  },
  individualHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 8,
    zIndex: 1000,
  },
  picker: {
    height: 40,
    width: 100,
    backgroundColor: 'transparent',
    borderColor: '#000000',
    marginRight: 6,
  },
  pickerText: {
    fontSize: 14,
    fontWeight: '500',
  },
  dropdownContainer: {
    backgroundColor: '#FFEFE8',
    borderColor: '#000000',
  },
});
