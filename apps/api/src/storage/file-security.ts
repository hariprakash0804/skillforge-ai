import { BadRequestException } from '@nestjs/common';
import { randomBytes, randomUUID } from 'node:crypto';

export interface AllowedFileType {
  mime: string;
  extension: string;
  matchesSignature: (buf: Buffer) => boolean;
}

const PDF_MAGIC = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-
const DOC_MAGIC = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]); // OLE2 CFBF
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]); // PK.. (DOCX/OOXML)

export const ALLOWED_DOCUMENT_TYPES: Record<string, AllowedFileType> = {
  'application/pdf': {
    mime: 'application/pdf',
    extension: 'pdf',
    matchesSignature: (buf) => buf.length >= 5 && buf.subarray(0, 5).equals(PDF_MAGIC),
  },
  'application/msword': {
    mime: 'application/msword',
    extension: 'doc',
    matchesSignature: (buf) => buf.length >= 8 && buf.subarray(0, 8).equals(DOC_MAGIC),
  },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    extension: 'docx',
    matchesSignature: (buf) => buf.length >= 4 && buf.subarray(0, 4).equals(ZIP_MAGIC),
  },
};

export const DEFAULT_MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export function sanitizeFileName(rawName: string): string {
  const base = rawName.split(/[/\\]/).pop() ?? 'document';
  const cleaned = base
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+/, '');
  return (cleaned || 'document').slice(0, 120);
}

export function buildContentDisposition(safeFileName: string): string {
  const escaped = safeFileName.replace(/["\\\r\n]/g, '_');
  return `attachment; filename="${escaped}"`;
}

/**
 * Validates file size, extension, declared MIME type, AND actual magic-byte signature.
 * Never trusts the MIME type supplied by the browser alone.
 */
export function validateUploadedDocument(params: {
  content: Buffer;
  fileName: string;
  declaredMimeType: string;
  maxBytes?: number;
}): { safeFileName: string; verifiedMimeType: string; extension: string } {
  const maxBytes = params.maxBytes ?? DEFAULT_MAX_UPLOAD_BYTES;
  if (!params.content || params.content.length === 0) {
    throw new BadRequestException('Uploaded file is empty');
  }
  if (params.content.length > maxBytes) {
    throw new BadRequestException(`File exceeds maximum allowed size (${maxBytes} bytes)`);
  }

  const normalizedMime = params.declaredMimeType.trim().toLowerCase();
  const typeDef = ALLOWED_DOCUMENT_TYPES[normalizedMime];
  if (!typeDef) {
    throw new BadRequestException('Only PDF, DOC, and DOCX files are permitted');
  }

  const safeFileName = sanitizeFileName(params.fileName);
  const ext = safeFileName.includes('.')
    ? safeFileName.split('.').pop()!.toLowerCase()
    : '';
  if (ext !== typeDef.extension) {
    throw new BadRequestException(
      `File extension ".${ext || 'none'}" does not match declared type "${normalizedMime}"`,
    );
  }

  if (!typeDef.matchesSignature(params.content)) {
    throw new BadRequestException('File signature does not match the declared document type');
  }

  return {
    safeFileName,
    verifiedMimeType: typeDef.mime,
    extension: typeDef.extension,
  };
}

/**
 * Generates a non-guessable, tenant-scoped object key with random UUID + hex suffix.
 */
export function buildPrivateObjectKey(
  namespace: string,
  ownerId: string,
  extension: string,
): string {
  const safeNs = namespace.replace(/[^a-z0-9_-]/gi, '').toLowerCase() || 'files';
  const safeOwner = ownerId.replace(/[^a-z0-9_-]/gi, '');
  const safeExt = extension.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin';
  return `${safeNs}/${safeOwner}/${randomUUID()}-${randomBytes(8).toString('hex')}.${safeExt}`;
}
