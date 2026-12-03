import fs from 'node:fs/promises';
import path from 'node:path';

const DATA_DIR = path.resolve('src/data');

/**
 * Lee un archivo JSON desde `src/data/` en tiempo de ejecución SSR.
 * Si no existe o falla el parseo, retorna el respaldo importado estáticamente.
 */
export async function readJsonDb<T>(filename: string, fallback: T): Promise<T> {
  try {
    const filePath = path.join(DATA_DIR, filename);
    const raw = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Escribe de forma persistente datos JSON formateados dentro de `src/data/`.
 */
export async function writeJsonDb<T>(filename: string, data: T): Promise<void> {
  const filePath = path.join(DATA_DIR, filename);
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
}
