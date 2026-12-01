import { detectDocumentType } from '../instruments/document-type.js';

export { MAX_DOCUMENT_BYTES as MAX_PROJECT_FILE_BYTES } from '../instruments/document-type.js';

export interface ProjectFileType {
  contentType: string;
  extension: 'pdf' | 'docx' | 'jpg' | 'png';
}

const JPG: ProjectFileType = { contentType: 'image/jpeg', extension: 'jpg' };
const PNG: ProjectFileType = { contentType: 'image/png', extension: 'png' };
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Tipo pelo conteúdo: PDF e DOCX como no documento formal, JPG e PNG pela assinatura. */
export function detectProjectFileType(body: Buffer): ProjectFileType | null {
  const document = detectDocumentType(body);
  if (document) return document;
  if (body.length >= 3 && body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff) return JPG;
  if (body.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) return PNG;
  return null;
}

/** Nome em UTF-8, sem caminho nem controle, limitado e terminado na extensão conferida. */
export function projectFileName(original: string, type: ProjectFileType): string {
  const decoded = Buffer.from(original, 'latin1').toString('utf8');
  const base = (decoded.split(/[\\/]/).pop() ?? '').replace(/[\p{Cc}]/gu, '').trim();
  const stem =
    base
      .replace(/\.(pdf|docx?|jpe?g|png)$/i, '')
      .trim()
      .slice(0, 190) || 'arquivo';
  return `${stem}.${type.extension}`;
}
