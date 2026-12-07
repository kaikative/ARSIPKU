import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { drawWatermarkOnPage } from "@/lib/watermark/applyWatermark";

export interface MergeAttachmentInput {
  bytes: Buffer;
  mimeType: string;
  fileName: string;
}

export interface MergePdfOptions {
  watermarkText?: string;
}

export interface MergePdfResult {
  bytes: Uint8Array;
  pageCount: number;
}

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;
const PAGE_MARGIN = 24;

function drawCenteredImageOnA4(
  pdfDoc: PDFDocument,
  image: Awaited<ReturnType<PDFDocument["embedPng"]>>
) {
  const page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
  const maxW = A4_WIDTH - PAGE_MARGIN * 2;
  const maxH = A4_HEIGHT - PAGE_MARGIN * 2;
  const scale = Math.min(maxW / image.width, maxH / image.height, 1);
  const drawW = image.width * scale;
  const drawH = image.height * scale;
  const x = (A4_WIDTH - drawW) / 2;
  const y = (A4_HEIGHT - drawH) / 2;

  page.drawImage(image, { x, y, width: drawW, height: drawH });
}

function addFallbackNoticePage(
  pdfDoc: PDFDocument,
  font: Awaited<ReturnType<PDFDocument["embedFont"]>>,
  fileName: string
) {
  const page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
  page.drawText("Lampiran tidak dapat dirender ke halaman PDF secara langsung:", {
    x: 48,
    y: A4_HEIGHT - 96,
    size: 12,
    font,
    color: rgb(0.12, 0.23, 0.37),
  });
  page.drawText(fileName.slice(0, 80), {
    x: 48,
    y: A4_HEIGHT - 120,
    size: 11,
    font,
    color: rgb(0.3, 0.33, 0.38),
  });
}

/**
 * Menggabungkan daftar lampiran PDF maupun gambar (PNG/JPG) menjadi 1 berkas PDF A4,
 * lalu membubuhkan watermark dinamis pada seluruh halaman bila watermarkText diisi.
 */
export async function mergeAttachmentsToPdf(
  items: MergeAttachmentInput[],
  options: MergePdfOptions = {}
): Promise<MergePdfResult> {
  const merged = await PDFDocument.create();
  const helvetica = await merged.embedFont(StandardFonts.Helvetica);

  for (const item of items) {
    if (item.mimeType === "application/pdf") {
      try {
        const srcDoc = await PDFDocument.load(item.bytes, { ignoreEncryption: true });
        const copied = await merged.copyPages(srcDoc, srcDoc.getPageIndices());
        for (const page of copied) {
          merged.addPage(page);
        }
      } catch {
        addFallbackNoticePage(merged, helvetica, item.fileName);
      }
      continue;
    }

    if (item.mimeType === "image/png") {
      try {
        const img = await merged.embedPng(item.bytes);
        drawCenteredImageOnA4(merged, img);
      } catch {
        addFallbackNoticePage(merged, helvetica, item.fileName);
      }
      continue;
    }

    if (item.mimeType === "image/jpeg" || item.mimeType === "image/jpg") {
      try {
        const img = await merged.embedJpg(item.bytes);
        drawCenteredImageOnA4(merged, img);
      } catch {
        addFallbackNoticePage(merged, helvetica, item.fileName);
      }
      continue;
    }

    addFallbackNoticePage(merged, helvetica, item.fileName);
  }

  const watermarkText = options.watermarkText?.trim();
  if (watermarkText) {
    const boldFont = await merged.embedFont(StandardFonts.HelveticaBold);
    for (const page of merged.getPages()) {
      drawWatermarkOnPage(page, boldFont, watermarkText);
    }
  }

  const bytes = await merged.save({ useObjectStreams: false });
  return {
    bytes,
    pageCount: merged.getPageCount(),
  };
}
