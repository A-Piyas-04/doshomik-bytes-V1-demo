import { useLocalSearchParams } from 'expo-router';
import { BreakdownViewer } from '@/features/research/brief/BreakdownViewer';

/** A paper's five section videos, opened at `section`. */
export default function BreakdownRoute() {
  const { id, section } = useLocalSearchParams<{ id: string; section?: string }>();
  return <BreakdownViewer id={id} section={section} />;
}
