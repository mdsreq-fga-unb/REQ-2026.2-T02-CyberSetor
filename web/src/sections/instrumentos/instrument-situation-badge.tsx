import { Badge } from '@/components/ui/badge';
import type { Instrument } from '@/types/instrumentos';
import { INSTRUMENT_SITUATIONS, situationDetail, situationVariant } from './format';

export function InstrumentSituationBadge({ instrument }: { instrument: Instrument }) {
  if (!instrument.situacao) return null;
  const detail = situationDetail(instrument);
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Badge variant={situationVariant(instrument.situacao)}>
        {INSTRUMENT_SITUATIONS[instrument.situacao]}
      </Badge>
      {detail && <span className="text-xs text-muted-foreground">{detail}</span>}
    </span>
  );
}
