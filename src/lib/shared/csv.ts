/**
 * ============================================================================
 * LECTOR BÁSICO DE CSV
 * ============================================================================
 * UBICACIÓN: src/lib/shared/csv.ts
 *
 * Convierte texto CSV (coma o punto y coma) en filas clave/valor. Se usa para
 * importar el padrón de estudiantes desde la consola de administración.
 */

export type FilaCsv = Record<string, string>;

export function parseCsv(texto: string): FilaCsv[] {
  const lineas = String(texto || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((linea) => linea.trim())
    .filter(Boolean);

  if (lineas.length < 2) return [];

  const comas = (lineas[0].match(/,/g) || []).length;
  const puntosYComa = (lineas[0].match(/;/g) || []).length;
  const separador = puntosYComa > comas ? ';' : ',';

  const cabeceras = lineas[0]
    .split(separador)
    .map((cabecera) => cabecera.trim().replace(/^"|"$/g, ''));

  return lineas.slice(1).map((linea) => {
    const valores = linea.split(separador).map((valor) => valor.trim().replace(/^"|"$/g, ''));
    const fila: FilaCsv = {};
    cabeceras.forEach((cabecera, indice) => {
      fila[cabecera] = valores[indice] ?? '';
    });
    return fila;
  });
}
