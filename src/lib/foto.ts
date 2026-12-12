// Foto do relato (tela 05): reduzida no aparelho antes de subir para o bucket fotos-report.
// Lado maior de até 1280 px em JPEG, o que deixa a foto do celular em poucas centenas de KB
// e cabe na fila do aparelho (localStorage) quando a internet cai.

const LADO_MAIOR = 1280;
const QUALIDADE = 0.78;

/** Reduz a imagem e devolve um data URL JPEG. Respeita a orientação gravada pela câmera. */
export async function reduzirFoto(arquivo: File): Promise<string> {
  const imagem = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  try {
    const escala = Math.min(1, LADO_MAIOR / Math.max(imagem.width, imagem.height));
    const largura = Math.round(imagem.width * escala);
    const altura = Math.round(imagem.height * escala);
    const tela = document.createElement('canvas');
    tela.width = largura;
    tela.height = altura;
    const ctx = tela.getContext('2d');
    if (!ctx) throw new Error('canvas 2d indisponível');
    ctx.drawImage(imagem, 0, 0, largura, altura);
    return tela.toDataURL('image/jpeg', QUALIDADE);
  } finally {
    imagem.close();
  }
}

/** Data URL de volta para Blob, para o upload. */
export function blobDaFoto(dataUrl: string): Blob {
  const [cabecalho, base64] = dataUrl.split(',', 2);
  const tipo = /data:([^;]+)/.exec(cabecalho)?.[1] ?? 'image/jpeg';
  const bytes = atob(base64);
  const lista = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) lista[i] = bytes.charCodeAt(i);
  return new Blob([lista], { type: tipo });
}
