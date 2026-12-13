import QRCode from "qrcode";
import { useMemo } from "react";

export default function BookingQrCode({ value, size = 128, label }) {
  const svgData = useMemo(() => {
    const content = String(value || "").trim();
    if (!content) return null;
    try {
      const qr = QRCode.create(content, { errorCorrectionLevel: "M" });
      const modules = qr.modules;
      const count = modules.size;
      const margin = 2;
      const fullSize = count + margin * 2;
      const parts = [];
      for (let r = 0; r < count; r += 1) {
        for (let c = 0; c < count; c += 1) {
          if (modules.data[r * count + c]) {
            parts.push(`M${c + margin},${r + margin}h1v1h-1z`);
          }
        }
      }
      return {
        viewBox: `0 0 ${fullSize} ${fullSize}`,
        path: parts.join(""),
      };
    } catch {
      return null;
    }
  }, [value]);

  if (!svgData) {
    return (
      <div
        className="flex items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-[11px] font-semibold text-slate-500"
        style={{ width: size, height: size }}
      >
        Unavailable
      </div>
    );
  }

  return (
    <svg
      data-testid="ticket-qr-svg"
      role="img"
      aria-label={label || `QR code for booking ${value}`}
      viewBox={svgData.viewBox}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className="rounded-lg border border-slate-200 bg-white p-1.5"
    >
      <rect width="100%" height="100%" fill="#ffffff" />
      <path d={svgData.path} fill="#0f172a" />
    </svg>
  );
}
