import QRCode from "qrcode";

function formatTlv(id: string, value: string): string {
  const len = value.length.toString().padStart(2, "0");
  return `${id}${len}${value}`;
}

function crc16Ccitt(data: string): string {
  let crc = 0xffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/**
 * Generates an EMVCo-compliant Thai PromptPay QR payload string.
 * Supports 10-digit mobile phone numbers, 13-digit National/Tax ID, or 15-digit e-Wallet ID.
 */
export function generatePromptPayPayload(
  rawTarget: string,
  amount?: number
): string {
  const target = rawTarget.replace(/[^0-9]/g, "");
  let targetSubTag = "";

  if (target.length >= 15) {
    targetSubTag = formatTlv("03", target);
  } else if (target.length === 13) {
    targetSubTag = formatTlv("02", target);
  } else {
    const normalizedPhone = target.startsWith("0")
      ? `0066${target.slice(1)}`
      : `0066${target}`;
    targetSubTag = formatTlv("01", normalizedPhone);
  }

  const merchantAccount = formatTlv(
    "29",
    formatTlv("00", "A000000677010111") + targetSubTag
  );

  const parts = [
    formatTlv("00", "01"), // Payload Format Indicator
    formatTlv("01", amount && amount > 0 ? "12" : "11"), // Dynamic (with amount) or Static
    merchantAccount,
    formatTlv("58", "TH"), // Country Code
    formatTlv("53", "764"), // THB Currency
  ];

  if (amount && amount > 0) {
    parts.push(formatTlv("54", amount.toFixed(2)));
  }

  const dataWithCrcHeader = parts.join("") + "6304";
  const checksum = crc16Ccitt(dataWithCrcHeader);
  return dataWithCrcHeader + checksum;
}

export async function generatePromptPayQrDataUrl(
  promptPayId: string,
  amount?: number
): Promise<string> {
  const payload = generatePromptPayPayload(promptPayId, amount);
  return QRCode.toDataURL(payload, {
    width: 320,
    margin: 2,
    color: {
      dark: "#0f172a",
      light: "#ffffff",
    },
  });
}
