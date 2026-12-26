import { useRouter } from 'expo-router';
import Button from '@/components/Button';
import Loading from '@/components/Loading';
import Message from '@/components/Message';
import Text from '@/components/Text';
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
        footer={
          <Button
            label="Pick a few activities"
            onPress={() => router.replace('/entry/signup/add-activities')}
          />
        }
      >
        <Text>Welcome to {groupName}.</Text>
      </Message>
    );
  }
  if (status === 'declined') {
    return (
      <Message
        title="Request declined"
        openSpot
        footer={<Button label="Enter another code" onPress={anotherCode} />}
      >
        <Text>You weren&apos;t let into {groupName}. You can ask again with a new invite code.</Text>
      </Message>
    );
  }
  return (
    <Message
      title="Almost there"
      openSpot
      footer={<Button label="Enter another code" variant="secondary" onPress={anotherCode} />}
    >
      <Text>We asked {groupName} to let you in. This page updates when they answer.</Text>
    </Message>
  );
}
