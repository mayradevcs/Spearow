/**
 * Corta no centro na proporção pedida e reduz no navegador, sem ampliar:
 * a imagem sai pequena e sem os metadados do arquivo.
 */
export async function shrinkImage(file: File, width: number, height: number): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(bitmap.width / width, bitmap.height / height);
  const [cropWidth, cropHeight] = [width * scale, height * scale];
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * Math.min(1, scale));
  canvas.height = Math.round(height * Math.min(1, scale));
  const context = canvas.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, (bitmap.width - cropWidth) / 2, (bitmap.height - cropHeight) / 2, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const webp = canvas.toDataURL("image/webp", 0.85);
  if (webp.startsWith("data:image/webp")) return webp;
  // Navegador que não grava WebP devolve PNG, bem maior: usa JPEG com fundo no lugar da transparência.
  context.globalCompositeOperation = "destination-over";
  context.fillStyle = "#111622";
  context.fillRect(0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}
