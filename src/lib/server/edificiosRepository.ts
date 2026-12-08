/**
 * ============================================================================
 * REPOSITORIO DE EDIFICIOS
 * ============================================================================
 * UBICACIÓN: src/lib/server/edificiosRepository.ts
 *
 * Lectura y escritura persistente de `src/data/edificios.json`. Mantiene los
 * pisos ordenados y sin duplicados, y degrada al catálogo inicial si el archivo
 * no existe o está corrupto.
 */

import { readJsonDb, writeJsonDb } from './jsonDb';
import edificiosIniciales from '@data/edificios.json';
import type { Edificio } from '@lib/shared/edificios';

const EDIFICIOS_FALLBACK = edificiosIniciales as Edificio[];

function normalizarEdificio(edificio: Edificio): Edificio {
  const pisos = Array.from(
    new Set(
      (Array.isArray(edificio.pisos) ? edificio.pisos : [])
        .map((piso) => Number(piso))
        .filter((piso) => Number.isInteger(piso) && piso >= 1)
    )
  ).sort((a, b) => a - b);

  return {
    ...edificio,
    id: String(edificio.id),
    nombre: String(edificio.nombre),
    pisos: pisos.length > 0 ? pisos : [1]
  };
}

export async function leerEdificios(): Promise<Edificio[]> {
  const edificios = await readJsonDb<Edificio[]>('edificios.json', EDIFICIOS_FALLBACK);
  if (!Array.isArray(edificios) || edificios.length === 0) {
    return EDIFICIOS_FALLBACK.map(normalizarEdificio);
  }
  return edificios.map(normalizarEdificio);
}

export async function guardarEdificios(edificios: Edificio[]): Promise<void> {
  await writeJsonDb('edificios.json', edificios.map(normalizarEdificio));
}
