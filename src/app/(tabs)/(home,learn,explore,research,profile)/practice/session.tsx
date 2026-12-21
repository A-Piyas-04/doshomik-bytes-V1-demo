import { useLocalSearchParams } from 'expo-router';
import { PracticeSessionScreen } from '@/features/learn/PracticeSession';

const MODES = ['mistakes', 'recent'] as const;

export default function PracticeSessionRoute() {
  const { field, topic, course, quiz, mode, ids } = useLocalSearchParams<{
    field?: string;
    topic?: string;
    course?: string;
    quiz?: string;
    mode?: string;
    ids?: string;
  }>();
  return (
    <PracticeSessionScreen
      quiz={quiz}
      filter={{
        field,
        topic,
        course,
        mode: MODES.find((m) => m === mode),
        ids: ids ? ids.split(',').filter(Boolean) : undefined,
      }}
    />
  );
}
