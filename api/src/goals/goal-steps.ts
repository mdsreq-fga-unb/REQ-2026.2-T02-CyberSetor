export const MAX_STEP_TEXT = 500;

/** A etapa é numerada dentro da meta: 1, 1.1, 1.2. */
export function goalNumber(ordem: number, metaPai: { ordem: number } | null): string {
  return metaPai ? `${metaPai.ordem}.${ordem}` : String(ordem);
}

type Numbered = { ordem: number; metaPai: { ordem: number } | null };

/** Ordem do plano: a meta antes das suas etapas, e as etapas pela ordem. */
export function compareGoalNumber(a: Numbered, b: Numbered): number {
  return (
    (a.metaPai?.ordem ?? a.ordem) - (b.metaPai?.ordem ?? b.ordem) ||
    Number(a.metaPai !== null) - Number(b.metaPai !== null) ||
    a.ordem - b.ordem
  );
}

const NUMBER = String.raw`\d+(?:\.\d+)*`;
const PREFIX = new RegExp(
  String.raw`^(?:etapa\s*${NUMBER}\s*[-–—:).]?|${NUMBER}\s*[-–—:)]|${NUMBER}\.(?=\s))\s*`,
  'i',
);

/** Tira o número que vem do quadro do plano ("Etapa 1.3 -", "1.3)", "1.3:"); a numeração sai da ordem. */
export function stepText(line: string): string {
  return line.trim().replace(PREFIX, '').trim();
}

export function stepTexts(lines: readonly string[]): string[] {
  return lines.map(stepText).filter((text) => text.length > 0);
}
