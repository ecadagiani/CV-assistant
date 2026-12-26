import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { API_URL, IS_PRODUCTION, RESOURCES_DIR } from '../config.ts';

/* eslint-disable security/detect-non-literal-fs-filename -- the code writes these paths, never a visitor */

export function getImageUrl(fileName: string): string {
  return getResourceUrl('images', fileName);
}

export function getDocumentUrl(fileName: string): string {
  return getResourceUrl('documents', fileName);
}

/** Reads a JSON file from its path in the `api` folder. */
export function readJson(filePath: string): unknown {
  return JSON.parse(readFileSync(filePath, 'utf8'));
}

function getResourceUrl(folder: 'documents' | 'images', fileName: string): string {
  const filePath = path.posix.join(folder, fileName);
  if (!IS_PRODUCTION && !existsSync(path.join(RESOURCES_DIR, filePath))) {
    console.warn(`Missing resource file: ${filePath}`);
  }
  return `${API_URL ?? ''}/${filePath}`;
}
