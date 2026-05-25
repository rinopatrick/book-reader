export async function recognizeScannedPdf(file, pdfjs, { language = "eng+ind", onProgress = () => {} } = {}) {
  onProgress(2, "Menyiapkan OCR...");
  const Tesseract = await loadTesseract();
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const worker = await createOcrWorker(Tesseract, language, onProgress);
  const pages = [];

  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      onProgress(8 + Math.round((pageNumber / pdf.numPages) * 82), `OCR halaman ${pageNumber} dari ${pdf.numPages}...`);
      const page = await pdf.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d", { willReadFrequently: true });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      await page.render({ canvasContext: context, viewport }).promise;
      const result = await worker.recognize(canvas);
      pages.push(result.data.text || "");
    }
  } finally {
    await worker.terminate();
  }

  return pages.join("\n\n");
}

async function loadTesseract() {
  if (window.Tesseract) return window.Tesseract;
  await new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "/vendor/tesseract/tesseract.min.js";
    script.async = true;
    script.onload = resolve;
    script.onerror = () => reject(new Error("OCR engine gagal dimuat."));
    document.head.appendChild(script);
  });
  return window.Tesseract;
}

async function createOcrWorker(Tesseract, language, onProgress) {
  try {
    return await Tesseract.createWorker(language, 1, {
      workerPath: "/vendor/tesseract/worker.min.js",
      corePath: "/vendor/tesseract-core",
      langPath: "/vendor/tessdata",
      logger: (message) => {
        if (message.status && typeof message.progress === "number") {
          onProgress(null, `OCR ${message.status}: ${Math.round(message.progress * 100)}%`);
        }
      }
    });
  } catch (error) {
    if (language !== "eng") return createOcrWorker(Tesseract, "eng", onProgress);
    throw error;
  }
}
