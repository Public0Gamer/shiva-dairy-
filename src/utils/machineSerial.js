export function isSerialSupported() {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}

/**
 * Parses output from EKOMILK Ultra PRO / Everest DPU / Milk Analyzers.
 * Supports:
 * 1) Key-value DPU/Analyzer lines: "ID:101 FAT:4.8 SNF:7.0 DEN:23.9 RATE:45.0 QTY:5.0 AMT:225.0"
 * 2) Ekomilk raw numeric frames: "04.80 07.00 23.90 ..." or "4.8,7.0,23.9"
 */
export function parseAnalyzerLine(rawLine) {
  const line = String(rawLine || '').trim();
  if (!line) return null;

  const result = {};

  const idMatch = line.match(/(?:ID|CODE|MEM|ACC|NO)\s*[:=]\s*([A-Za-z0-9-]+)/i);
  if (idMatch) result.memberId = idMatch[1].toUpperCase();

  const fatMatch = line.match(/(?:FAT|F)\s*[:=]\s*(\d+(?:\.\d+)?)/i);
  if (fatMatch) result.fat = parseFloat(fatMatch[1]);

  const snfMatch = line.match(/(?:SNF|S)\s*[:=]\s*(\d+(?:\.\d+)?)/i);
  if (snfMatch) result.snf = parseFloat(snfMatch[1]);

  const denMatch = line.match(/(?:DEN|DENSITY|CLR|D)\s*[:=]\s*(\d+(?:\.\d+)?)/i);
  if (denMatch) result.density = parseFloat(denMatch[1]);

  const rateMatch = line.match(/(?:RATE|RT|R)\s*[:=]\s*(\d+(?:\.\d+)?)/i);
  if (rateMatch) result.rate = parseFloat(rateMatch[1]);

  const qtyMatch = line.match(/(?:QTY|WT|LIT|L|Q)\s*[:=]\s*(\d+(?:\.\d+)?)/i);
  if (qtyMatch) result.quantity = parseFloat(qtyMatch[1]);

  // Fallback for Ekomilk Ultra PRO space/comma-separated frames: FAT SNF [DENSITY] [RATE] [QTY]
  if (result.fat === undefined && result.snf === undefined) {
    const nums = line
      .split(/[\s,;]+/)
      .map((t) => parseFloat(t))
      .filter((n) => !Number.isNaN(n) && n >= 0 && n < 10000);

    if (nums.length >= 2 && nums[0] <= 15 && nums[1] <= 15) {
      result.fat = nums[0];
      result.snf = nums[1];
      if (nums.length >= 3 && nums[2] >= 15 && nums[2] <= 45) {
        result.density = nums[2];
        if (nums.length >= 4) result.rate = nums[3];
        if (nums.length >= 5) result.quantity = nums[4];
      } else {
        if (nums.length >= 3) result.rate = nums[2];
        if (nums.length >= 4) result.quantity = nums[3];
      }
    }
  }

  return Object.keys(result).length > 0 ? result : null;
}

export async function connectMilkAnalyzer({ baudRate = 9600, onReading, onRawLine, onDisconnect }) {
  if (!isSerialSupported()) {
    throw new Error(
      'USB Serial browser me sirf PC/Laptop ke Chrome ya Edge me chalta hai. Mobile par USB OTG ke liye Android APK (Capacitor) ya PC bridge use karein.'
    );
  }

  const port = await navigator.serial.requestPort();
  await port.open({ baudRate: Number(baudRate) || 9600 });

  const decoder = new TextDecoderStream();
  const inputDone = port.readable.pipeTo(decoder.writable);
  const reader = decoder.readable.getReader();

  let buffer = '';
  let closed = false;

  (async () => {
    try {
      while (!closed) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) {
          buffer += value;
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() || '';
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            if (onRawLine) onRawLine(trimmed);
            const parsed = parseAnalyzerLine(trimmed);
            if (parsed && onReading) onReading(parsed);
          }
        }
      }
    } catch {
      // Port disconnected
    } finally {
      if (onDisconnect) onDisconnect();
    }
  })();

  return {
    disconnect: async () => {
      closed = true;
      try {
        await reader.cancel();
      } catch {}
      try {
        await inputDone;
      } catch {}
      try {
        await port.close();
      } catch {}
    },
  };
}
