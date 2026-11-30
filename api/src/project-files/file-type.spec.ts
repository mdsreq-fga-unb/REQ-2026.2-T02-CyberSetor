import { detectProjectFileType, projectFileName } from './file-type.js';

describe('tipo do arquivo do projeto', () => {
  it('reconhece PDF, JPG e PNG pelo conteúdo', () => {
    expect(detectProjectFileType(Buffer.from('%PDF-1.7\n'))?.extension).toBe('pdf');
    expect(detectProjectFileType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]))?.extension).toBe(
      'jpg',
    );
    expect(
      detectProjectFileType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]))
        ?.extension,
    ).toBe('png');
  });

  it('recusa conteúdo de outro tipo, mesmo com extensão aceita no nome', () => {
    expect(detectProjectFileType(Buffer.from('GIF89a'))).toBeNull();
    expect(detectProjectFileType(Buffer.from('texto qualquer'))).toBeNull();
    expect(detectProjectFileType(Buffer.from([0xff, 0xd8]))).toBeNull();
  });

  it('nomeia pelo tipo conferido, sem caminho', () => {
    const jpg = { contentType: 'image/jpeg', extension: 'jpg' } as const;
    expect(projectFileName('../../fotos/oficina.JPEG', jpg)).toBe('oficina.jpg');
    expect(projectFileName('lista.pdf', jpg)).toBe('lista.jpg');
    expect(projectFileName('', jpg)).toBe('arquivo.jpg');
  });
});
