export async function sha256File(file: File): Promise<`0x${string}`> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return `0x${Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")}`;
}

export function parseCertificateId(value: string): bigint | undefined {
  if (!/^[1-9]\d*$/.test(value.trim())) return undefined;
  const id = BigInt(value.trim());
  return id <= (1n << 256n) - 1n ? id : undefined;
}

export function formatIssueDate(timestamp: bigint): string {
  return new Date(Number(timestamp) * 1000).toLocaleString("ru-RU");
}
