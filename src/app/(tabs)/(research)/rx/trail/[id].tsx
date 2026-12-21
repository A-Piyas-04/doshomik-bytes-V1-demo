import { useLocalSearchParams } from 'expo-router';
import { RxTrailScreen } from '@/features/research-v2/screens/RxTrailScreen';

/** Research V2 (experimental): a learning or evolution trail. */
export default function RxTrailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RxTrailScreen id={id} />;
}
