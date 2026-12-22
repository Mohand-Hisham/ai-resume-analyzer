const LIMIT = 90_000;

/** Reads the text in a picture inside the browser. English only; nothing is uploaded. */
export async function readImage(image: Blob): Promise<string> {
  const [{ createWorker }, worker, core] = await Promise.all([
    import("tesseract.js"),
    import("tesseract.js/dist/worker.min.js?url"),
    import("tesseract.js-core/tesseract-core-lstm.wasm.js?url"),
  ]);
  const full = (path: string) => new URL(path, location.href).href;
  const read = async () => {
    const reader = await createWorker("eng", 1, {
      workerPath: full(worker.default),
      corePath: full(core.default),
      langPath: full("/ocr"),
    });
    try {
      return (await reader.recognize(image)).data.text;
    } finally {
      await reader.terminate();
    }
  };
  // Some worker failures never settle, so don't wait forever.
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Reading the scan took too long.")), LIMIT);
  });
  return Promise.race([read(), timeout]).finally(() => clearTimeout(timer));
}
