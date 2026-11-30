import { Badge } from '@/components/ui/badge';
import type { Instrument } from '@/types/instrumentos';
import { INSTRUMENT_SITUATIONS, situationDetail, situationVariant } from './format';

export function InstrumentSituationBadge({ instrument }: { instrument: Instrument }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Badge variant={situationVariant(instrument.situacao)}>
        {INSTRUMENT_SITUATIONS[instrument.situacao]}
      </Badge>
      <span className="text-xs text-muted-foreground">{situationDetail(instrument)}</span>
    </span>
  );
}
