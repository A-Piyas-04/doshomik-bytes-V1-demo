import { useLocalSearchParams } from 'expo-router';
import { RxPaperScreen } from '@/features/research-v2/screens/RxPaperScreen';

/** Research V2 (experimental): a paper. */
export default function RxPaperRoute() {
  const { key } = useLocalSearchParams<{ key: string }>();
  return <RxPaperScreen paperKey={key} />;
}
