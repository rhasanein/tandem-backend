import { ActivityIndicator, View } from 'react-native';

export default function Loading() {
  return (
    <View style={{ flex: 1, justifyContent: 'center', backgroundColor: '#FDF3EC' }}>
      <ActivityIndicator size="large" color="#FFADAD" />
    </View>
  );
}
