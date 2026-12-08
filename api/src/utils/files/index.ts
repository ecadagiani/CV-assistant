import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import { API_URL, IS_DEBUG, NODE_APP_PATH, RESOURCES_DIR } from '../../config/index.ts';

export function getImageUrl(imageName: string): string {
  // avoid double slash
  const imagePath = imageName.startsWith('/') ? imageName.slice(1) : imageName;

  if (IS_DEBUG) {
    // check if image exist, and get warning if not
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- path built by the code, not by a visitor
    if (!fs.existsSync(`${RESOURCES_DIR}/images/${imagePath}`)) {
      console.warn(`File: ${imagePath}, does not exist !`);
    }
  }

  return `${API_URL ?? ''}/images/${imagePath}`;
}

// futurdo: Generate optimized images https://dev.to/brainiacneit/generating-optimized-image-formats-with-nodejs-hj3

export function getDocumentUrl(imageName: string): string {
  // avoid double slash
  const imagePath = imageName.startsWith('/') ? imageName.slice(1) : imageName;

  if (IS_DEBUG) {
    // check if image exist, and get warning if not
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- path built by the code, not by a visitor
    if (!fs.existsSync(`${RESOURCES_DIR}/documents/${imagePath}`)) {
      console.warn(`File: ${imagePath}, does not exist !`);
    }
  }

  return `${API_URL ?? ''}/documents/${imagePath}`;
}

export function readRelativeFile(relativeFilePath: string, encoding: BufferEncoding = 'utf-8'): string {
  const directory = path.dirname(fileURLToPath(import.meta.url));
  const filePath = path.join(directory, relativeFilePath);
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- path built by the code, not by a visitor
  return fs.readFileSync(filePath, encoding);
}

export function readRelativeJson(relativeFilePath: string): unknown {
  return JSON.parse(readRelativeFile(relativeFilePath));
}

export function readFile(filePath: string, encoding: BufferEncoding = 'utf-8'): string {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- path built by the code, not by a visitor
  return fs.readFileSync(path.join(NODE_APP_PATH ?? '', filePath), encoding);
}

export function readJson(filePath: string): unknown {
  return JSON.parse(readFile(filePath));
}
