/*
 * Utilitário de compressão/redimensionamento de imagens no cliente.
 *
 * Motivo: fotos tiradas por celular costumam ter vários MB, estourando o limite
 * de upload (2MB) do app. Em vez de rejeitar a imagem, redimensionamos o maior
 * lado para um máximo e reexportamos em JPEG, reduzindo a qualidade até caber no
 * tamanho alvo. Tudo roda no navegador com <canvas>, sem dependência extra.
 */

interface CompressOptions {
  /** Maior lado da imagem (px) após o redimensionamento. Padrão: 1600. */
  maxDimension?: number;
  /** Tamanho alvo máximo do arquivo final, em bytes. Padrão: ~1.8MB. */
  maxBytes?: number;
  /** Tipo MIME de saída. Padrão: 'image/jpeg'. */
  mimeType?: string;
}

// Carrega um arquivo como <img> a partir de um object URL (revogado ao final).
function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Falha ao carregar a imagem'));
    };
    img.src = url;
  });
}

// Converte um canvas em Blob (Promise), já que toBlob usa callback.
function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

/**
 * Comprime/redimensiona uma imagem para caber em `maxBytes`.
 * Se o arquivo não for uma imagem, ou se algo falhar, devolve o arquivo original
 * (quem chama ainda deve validar o tamanho final).
 */
export async function compressImage(file: File, options?: CompressOptions): Promise<File> {
  if (!file.type.startsWith('image/')) return file;

  const {
    maxDimension = 1600,
    maxBytes = 1.8 * 1024 * 1024,
    mimeType = 'image/jpeg',
  } = options ?? {};

  try {
    const img = await loadImage(file);

    // Calcula a escala para que o maior lado não ultrapasse maxDimension
    // (nunca aumenta a imagem — escala máxima é 1).
    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const width = Math.round(img.width * scale);
    const height = Math.round(img.height * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);

    // Reduz a qualidade progressivamente até caber no tamanho alvo.
    let quality = 0.9;
    let blob = await canvasToBlob(canvas, mimeType, quality);
    while (blob && blob.size > maxBytes && quality > 0.4) {
      quality -= 0.1;
      blob = await canvasToBlob(canvas, mimeType, quality);
    }

    if (!blob) return file;

    // Mantém o nome base do arquivo, trocando a extensão para .jpg.
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'foto';
    return new File([blob], `${baseName}.jpg`, { type: mimeType });
  } catch {
    // Em caso de erro, devolve o original e deixa a validação de tamanho decidir.
    return file;
  }
}
