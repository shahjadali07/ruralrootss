const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const WATERMARK_PATH = path.join(__dirname, "../assets/receipt-watermark.png");
let cachedWatermark = null;

function escapePdfText(str) {
  return String(str || "")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .replace(/[^\x20-\x7E]/g, " ");
}

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/**
 * Decodes receipt-watermark.png into a downsampled, lightened RGB PDF stream
 * (14% opacity blended on white) so it acts as a clean background watermark.
 */
function loadWatermarkImage() {
  if (cachedWatermark) return cachedWatermark;
  try {
    if (!fs.existsSync(WATERMARK_PATH)) return null;
    const buf = fs.readFileSync(WATERMARK_PATH);
    if (buf.toString("ascii", 1, 4) !== "PNG") return null;

    let offset = 8;
    let width = 0;
    let height = 0;
    let bitDepth = 8;
    let colorType = 6;
    const idatChunks = [];

    while (offset < buf.length) {
      const length = buf.readUInt32BE(offset);
      const type = buf.toString("ascii", offset + 4, offset + 8);
      const data = buf.subarray(offset + 8, offset + 8 + length);
      if (type === "IHDR") {
        width = data.readUInt32BE(0);
        height = data.readUInt32BE(4);
        bitDepth = data[8];
        colorType = data[9];
      } else if (type === "IDAT") {
        idatChunks.push(data);
      } else if (type === "IEND") {
        break;
      }
      offset += 12 + length;
    }

    if (bitDepth !== 8 || (colorType !== 6 && colorType !== 2)) return null;
    const bpp = colorType === 6 ? 4 : 3;
    const raw = zlib.inflateSync(Buffer.concat(idatChunks));
    const stride = width * bpp;
    const pixels = Buffer.alloc(height * stride);

    for (let y = 0; y < height; y++) {
      const filterType = raw[y * (stride + 1)];
      const rowStart = y * (stride + 1) + 1;
      const outStart = y * stride;
      for (let x = 0; x < stride; x++) {
        const val = raw[rowStart + x];
        const a = x >= bpp ? pixels[outStart + x - bpp] : 0;
        const b = y > 0 ? pixels[outStart - stride + x] : 0;
        const c = y > 0 && x >= bpp ? pixels[outStart - stride + x - bpp] : 0;
        let recon = val;
        if (filterType === 1) recon = (val + a) & 0xff;
        else if (filterType === 2) recon = (val + b) & 0xff;
        else if (filterType === 3) recon = (val + ((a + b) >> 1)) & 0xff;
        else if (filterType === 4) recon = (val + paethPredictor(a, b, c)) & 0xff;
        pixels[outStart + x] = recon;
      }
    }

    // Downsample to 200x200 RGB blended at 14% opacity onto white (255,255,255)
    const targetW = Math.min(200, width);
    const targetH = Math.min(200, height);
    const rgb = Buffer.alloc(targetW * targetH * 3);
    const opacity = 0.14;

    for (let ty = 0; ty < targetH; ty++) {
      const sy = Math.floor((ty * height) / targetH);
      for (let tx = 0; tx < targetW; tx++) {
        const sx = Math.floor((tx * width) / targetW);
        const srcIdx = (sy * width + sx) * bpp;
        const r = pixels[srcIdx];
        const g = pixels[srcIdx + 1];
        const b = pixels[srcIdx + 2];
        const a = bpp === 4 ? (pixels[srcIdx + 3] / 255) * opacity : opacity;

        const dstIdx = (ty * targetW + tx) * 3;
        rgb[dstIdx] = Math.round(255 * (1 - a) + r * a);
        rgb[dstIdx + 1] = Math.round(255 * (1 - a) + g * a);
        rgb[dstIdx + 2] = Math.round(255 * (1 - a) + b * a);
      }
    }

    cachedWatermark = {
      width: targetW,
      height: targetH,
      compressed: zlib.deflateSync(rgb),
    };
    return cachedWatermark;
  } catch {
    return null;
  }
}

/**
 * Generates a valid PDF 1.4 Buffer for a simulated RuralRoots payment receipt
 * with the RuralRoots logo watermark and itemized Farm Experiences.
 */
function generatePaymentReceiptPdf({
  receiptNumber,
  touristName,
  farmName,
  bookingReference,
  bookingDates,
  visitors = 1,
  experiences = [],
  amount,
  currency = "INR",
  paymentMethod,
  paymentReference,
  paymentDate,
}) {
  const lines = [
    { text: "RURALROOTS AGRI-TOURISM", size: 18, y: 740, bold: true },
    {
      text: "DEMO TRANSACTION RECEIPT (NO REAL MONEY CHARGED)",
      size: 11,
      y: 716,
      bold: true,
    },
    { text: "------------------------------------------------------------", size: 10, y: 696 },
    { text: `Receipt Number    : ${receiptNumber}`, size: 11, y: 674 },
    { text: `Payment Reference : ${paymentReference}`, size: 11, y: 656 },
    { text: `Payment Date      : ${paymentDate}`, size: 11, y: 638 },
    { text: `Payment Status    : SUCCESS (DEMO MODE)`, size: 11, y: 620 },
    { text: "------------------------------------------------------------", size: 10, y: 602 },
    { text: `Tourist Name      : ${touristName}`, size: 11, y: 580 },
    { text: `Farm Name         : ${farmName}`, size: 11, y: 562 },
    { text: `Booking Reference : ${bookingReference}`, size: 11, y: 544 },
    { text: `Booking Dates     : ${bookingDates}`, size: 11, y: 526 },
    { text: `Guests            : ${visitors}`, size: 11, y: 508 },
    { text: `Payment Method    : ${paymentMethod} (Simulated)`, size: 11, y: 490 },
  ];

  let cursorY = 468;

  if (Array.isArray(experiences) && experiences.length > 0) {
    lines.push({
      text: "------------------------------------------------------------",
      size: 10,
      y: cursorY,
    });
    cursorY -= 20;
    lines.push({
      text: "Added Farm Experiences:",
      size: 11,
      y: cursorY,
      bold: true,
    });
    cursorY -= 18;

    experiences.forEach((exp, idx) => {
      const name = String(exp.experienceName || "Farm Experience").slice(0, 30);
      const priceLabel = exp.isFree
        ? "Free"
        : `${currency} ${Number(exp.totalExperiencePrice || 0).toFixed(2)} (${currency} ${Number(
            exp.pricePerPerson || 0
          ).toFixed(0)} x ${visitors})`;
      lines.push({
        text: `  ${idx + 1}. ${name} : ${priceLabel}`,
        size: 10,
        y: cursorY,
      });
      cursorY -= 16;
    });
  }

  cursorY -= 6;
  lines.push({
    text: "------------------------------------------------------------",
    size: 10,
    y: cursorY,
  });
  cursorY -= 22;
  lines.push({
    text: `Total Amount Paid : ${currency} ${Number(amount).toFixed(2)}`,
    size: 12,
    y: cursorY,
    bold: true,
  });
  cursorY -= 24;
  lines.push({
    text: "------------------------------------------------------------",
    size: 10,
    y: cursorY,
  });
  cursorY -= 24;
  lines.push({
    text: "SIMULATED PAYMENT - NO REAL MONEY TRANSFERRED",
    size: 10,
    y: cursorY,
    bold: true,
  });
  cursorY -= 20;
  lines.push({
    text: "Thank you for supporting local farming families on RuralRoots.",
    size: 10,
    y: cursorY,
  });

  const watermark = loadWatermarkImage();
  const contentParts = [];
  if (watermark) {
    // Center 320x320 watermark behind text on 612x792 page
    contentParts.push("q 320 0 0 320 146 236 cm /Im1 Do Q");
  }
  contentParts.push("BT");
  for (const l of lines) {
    const font = l.bold ? "/F2" : "/F1";
    contentParts.push(
      `${font} ${l.size} Tf 1 0 0 1 56 ${l.y} Tm (${escapePdfText(l.text)}) Tj`
    );
  }
  contentParts.push("ET");
  const streamCommands = contentParts.join("\n");

  const objects = [];
  objects.push(Buffer.from("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n", "utf8"));
  objects.push(Buffer.from("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n", "utf8"));

  const xObjectRes = watermark ? " /XObject << /Im1 7 0 R >>" : "";
  objects.push(
    Buffer.from(
      `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >>${xObjectRes} >> >>\nendobj\n`,
      "utf8"
    )
  );
  objects.push(
    Buffer.from(
      `4 0 obj\n<< /Length ${Buffer.byteLength(streamCommands, "utf8")} >>\nstream\n${streamCommands}\nendstream\nendobj\n`,
      "utf8"
    )
  );
  objects.push(
    Buffer.from(
      "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n",
      "utf8"
    )
  );
  objects.push(
    Buffer.from(
      "6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>\nendobj\n",
      "utf8"
    )
  );

  if (watermark) {
    const imgHeader = Buffer.from(
      `7 0 obj\n<< /Type /XObject /Subtype /Image /Width ${watermark.width} /Height ${watermark.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${watermark.compressed.length} >>\nstream\n`,
      "utf8"
    );
    const imgFooter = Buffer.from("\nendstream\nendobj\n", "utf8");
    objects.push(Buffer.concat([imgHeader, watermark.compressed, imgFooter]));
  }

  const header = Buffer.from("%PDF-1.4\n", "utf8");
  const chunks = [header];
  const offsets = [0];
  let currentLength = header.length;

  for (const obj of objects) {
    offsets.push(currentLength);
    chunks.push(obj);
    currentLength += obj.length;
  }

  const xrefOffset = currentLength;
  let xrefStr = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    xrefStr += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  xrefStr += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(Buffer.from(xrefStr, "utf8"));

  return Buffer.concat(chunks);
}

module.exports = { generatePaymentReceiptPdf };
