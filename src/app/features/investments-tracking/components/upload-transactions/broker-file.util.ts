import {
  BrokerName,
  MAX_UPLOAD_FILE_SIZE_BYTES,
} from '@models/asset-request.model';

export interface BrokerFormatSpec {
  extension: '.xlsx' | '.csv';
  accept: string;
  formatLabel: string;
  description: string;
  note?: string;
}

export const BROKER_FORMAT_SPECS: Record<BrokerName, BrokerFormatSpec> = {
  ZERODHA: {
    extension: '.xlsx',
    accept: '.xlsx',
    formatLabel: 'XLSX',
    description:
      'Raw Zerodha equity or mutual fund tradebook (.xlsx, Max 20 MB).',
  },
  UPSTOX: {
    extension: '.xlsx',
    accept: '.xlsx',
    formatLabel: 'XLSX',
    description:
      'Raw Upstox equity or mutual fund trade statement (.xlsx, Max 20 MB).',
  },
  FYERS: {
    extension: '.csv',
    accept: '.csv',
    formatLabel: 'CSV',
    description: 'Raw Fyers UTF-8 tradebook export (.csv, Max 20 MB).',
    note: 'Fyers CSV exports omit exchange — select NSE or BSE above (supports Delivery, Intraday, and "-" product types).',
  },
};

export function formatFileSize(size: number): string {
  return size < 1024 * 1024
    ? `${(size / 1024).toFixed(2)} KB`
    : `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

export function getFileExtension(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.');
  return dotIndex >= 0 ? fileName.slice(dotIndex).toLowerCase() : '';
}

export function validateBrokerFile(
  file: File,
  brokerName: BrokerName,
): string | null {
  const spec = BROKER_FORMAT_SPECS[brokerName];
  const ext = getFileExtension(file.name);
  if (ext !== spec.extension) {
    return `${brokerName} tradebooks must be ${spec.extension} files. Your file is ${ext || 'unknown type'}.`;
  }
  if (file.size > MAX_UPLOAD_FILE_SIZE_BYTES) {
    return `Maximum size is 20 MB. Yours is ${formatFileSize(file.size)}.`;
  }
  return null;
}
