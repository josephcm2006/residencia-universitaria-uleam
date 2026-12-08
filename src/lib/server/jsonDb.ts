import fs from 'node:fs/promises';
import path from 'node:path';

const DATA_DIR = path.resolve('src/data');

// Vercel monta el proyecto en un sistema de archivos de solo lectura. Para que
// los endpoints no fallen al guardar, se conserva una copia en memoria por
// instancia de función. En desarrollo se sigue leyendo y escribiendo el JSON.
const EN_VERCEL = Boolean(process.env.VERCEL);

type CacheJson = Map<string, unknown>;

const cacheGlobal = globalThis as typeof globalThis & { __uleamJsonDb?: CacheJson };
const cache: CacheJson = cacheGlobal.__uleamJsonDb ?? new Map<string, unknown>();
cacheGlobal.__uleamJsonDb = cache;

let avisoEscrituraMostrado = false;

/**
 * Lee un archivo JSON desde `src/data/` en tiempo de ejecución SSR.
 * Si no existe o falla el parseo, retorna el respaldo importado estáticamente.
 *
 * En Vercel no hay acceso al directorio `src/data`, así que se usa la caché en
 * memoria y, si aún no existe, el respaldo estático que viaja en el bundle.
 */
export async function readJsonDb<T>(filename: string, fallback: T): Promise<T> {
  if (EN_VERCEL) {
    if (cache.has(filename)) return cache.get(filename) as T;

    // Se clona el respaldo para que las mutaciones de un endpoint no alteren
    // el objeto importado que comparten las demás peticiones de la instancia.
    const copia =
      typeof structuredClone === 'function'
        ? structuredClone(fallback)
        : (JSON.parse(JSON.stringify(fallback)) as T);

    cache.set(filename, copia);
    return copia;
  }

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
 *
 * En Vercel no es posible escribir en disco: se actualiza la caché en memoria
 * para que la instancia actual responda con los datos recién guardados.
 * Para persistencia entre instancias o despliegues hace falta una base de
 * datos o un almacenamiento externo (Vercel KV, Postgres, etc.).
 */
export async function writeJsonDb<T>(filename: string, data: T): Promise<void> {
  if (EN_VERCEL) {
    cache.set(filename, data);
    if (!avisoEscrituraMostrado) {
      avisoEscrituraMostrado = true;
      console.warn(
        '[jsonDb] Vercel no permite escribir archivos. Los cambios se guardan en memoria de esta instancia.'
      );
    }
    return;
  }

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
