import { useLocalSearchParams } from 'expo-router';
import { ExamScreen } from '@/features/learn/ExamScreen';

export default function ExamRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ExamScreen id={id} />;
}
