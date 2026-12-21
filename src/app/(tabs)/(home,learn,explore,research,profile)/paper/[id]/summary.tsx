import { useLocalSearchParams } from 'expo-router';
import { SummaryAllScreen } from '@/features/research/summary/SummaryAllScreen';

/** A paper's card, every part on one page (View all). */
export default function PaperSummaryRoute() {
  const { id, lang } = useLocalSearchParams<{ id: string; lang?: string }>();
  return <SummaryAllScreen id={id} lang={lang === 'bn' || lang === 'en' ? lang : undefined} />;
}
