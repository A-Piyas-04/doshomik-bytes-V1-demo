import { useLocalSearchParams } from 'expo-router';
import { RxCollectionScreen } from '@/features/research-v2/screens/RxCollectionScreen';

/** Research V2 (experimental): one personal collection. */
export default function RxCollectionRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RxCollectionScreen id={id} />;
}
