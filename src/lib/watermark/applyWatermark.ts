import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";

export interface WatermarkResult {
  bytes: Uint8Array;
  mimeType: string;
  extension: string;
}

export function drawWatermarkOnPage(
  page: ReturnType<PDFDocument["getPages"]>[number],
  font: Awaited<ReturnType<PDFDocument["embedFont"]>>,
  text: string
) {
  const { width, height } = page.getSize();
  const fontSize = Math.max(12, Math.min(24, Math.floor(width / 24)));
  const cleanText = text.trim() || "SALINAN DOKUMEN ARSIPKU";

  // Gambar dua baris diagonal agar sulit dipotong namun tetap menjaga keterbacaan angka dokumen
  const positions = [
    { x: width * 0.1, y: height * 0.3 },
    { x: width * 0.15, y: height * 0.68 },
  ];

  for (const pos of positions) {
    page.drawText(cleanText, {
      x: pos.x,
      y: pos.y,
      size: fontSize,
      font,
      color: rgb(0.7, 0.25, 0.1),
      opacity: 0.32,
      rotate: degrees(28),
    });
  }
}

/**
 * Membubuhkan teks watermark dinamis pada berkas PDF maupun gambar (JPG/PNG)
 * dan menghasilkan PDF siap unduh/bagikan tanpa mengubah berkas asli.
 */
export async function applyDynamicWatermark(
  fileBytes: Buffer,
  mimeType: string,
  watermarkText: string
): Promise<WatermarkResult> {
  if (mimeType === "application/pdf") {
    const pdfDoc = await PDFDocument.load(fileBytes, { ignoreEncryption: true });
    const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    for (const page of pdfDoc.getPages()) {
      drawWatermarkOnPage(page, font, watermarkText);
    }
    const bytes = await pdfDoc.save({ useObjectStreams: false });
    return { bytes, mimeType: "application/pdf", extension: ".pdf" };
  }

  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  if (mimeType === "image/png") {
    const img = await pdfDoc.embedPng(fileBytes);
    const page = pdfDoc.addPage([img.width, img.height]);
    page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
    drawWatermarkOnPage(page, font, watermarkText);
  } else if (mimeType === "image/jpeg") {
    const img = await pdfDoc.embedJpg(fileBytes);
    const page = pdfDoc.addPage([img.width, img.height]);
    page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
    drawWatermarkOnPage(page, font, watermarkText);
  } else {
    const page = pdfDoc.addPage([595, 842]);
    drawWatermarkOnPage(page, font, watermarkText);
  }

  const bytes = await pdfDoc.save({ useObjectStreams: false });
  return { bytes, mimeType: "application/pdf", extension: ".pdf" };
}
