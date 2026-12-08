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
 *
 * La escritura es atómica: primero se crea un archivo temporal y luego se
 * renombra sobre el original. Así ninguna lectura concurrente puede encontrar
 * un JSON a medio escribir y caer por error en los datos de respaldo.
 */
export async function writeJsonDb<T>(filename: string, data: T): Promise<void> {
  const filePath = path.join(DATA_DIR, filename);
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  const payload = JSON.stringify(data, null, 2);

  await fs.writeFile(tempPath, payload, 'utf-8');
  try {
    await fs.rename(tempPath, filePath);
  } catch {
    // En Windows el renombrado puede fallar si el destino está abierto:
    // se escribe directamente y se limpia el temporal.
    await fs.writeFile(filePath, payload, 'utf-8');
    await fs.rm(tempPath, { force: true });
  }
}
