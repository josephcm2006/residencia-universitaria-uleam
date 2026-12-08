/**
 * ============================================================================
 * TIPOS Y UTILIDADES COMPARTIDAS DE EDIFICIOS Y HABITACIONES
 * ============================================================================
 * UBICACIÓN: src/lib/shared/edificios.ts
 *
 * Este módulo no usa Node ni el sistema de archivos, por lo que puede ser
 * importado tanto por endpoints SSR como por componentes React del cliente.
 */

export interface Edificio {
  id: string;
  nombre: string;
  descripcion?: string;
  direccion?: string;
  /** Números de piso habilitados, por ejemplo [1, 2, 3]. */
  pisos: number[];
  creadoEn?: string;
}

export const EDIFICIO_HOTEL_ID = 'hotel-uleam';
export const PISO_MINIMO = 1;
export const PISO_MAXIMO = 60;
export const CAPACIDAD_MINIMA = 1;
export const CAPACIDAD_MAXIMA = 2;

export const TIPOS_HABITACION = [
  { tipo: 'Individual', capacidad: 1 },
  { tipo: 'Dual', capacidad: 2 }
] as const;

export const GENEROS_HABITACION = ['Masculino', 'Femenino', 'Mixto'] as const;

export const AMENIDADES_SUGERIDAS: Record<string, string[]> = {
  Individual: ['Baño privado', 'Cama 1.5 plazas', 'Escritorio', 'Closet', 'Wi-Fi Eduroam'],
  Dual: ['Baño compartido', '2 camas', '2 escritorios', 'Closet', 'Wi-Fi Eduroam']
};

export function amenidadesSugeridas(tipo: string): string[] {
  return AMENIDADES_SUGERIDAS[tipo] || ['Wi-Fi Eduroam', 'Escritorio'];
}

/** Convierte un valor de formulario en un número de piso válido o null. */
export function normalizarNumeroPiso(valor: unknown): number | null {
  const numero = Number(valor);
  if (!Number.isInteger(numero)) return null;
  if (numero < PISO_MINIMO || numero > PISO_MAXIMO) return null;
  return numero;
}

/**
 * Obtiene el número de piso de una habitación. Prioriza `pisoNumero` y, si no
 * existe, interpreta el texto de `piso` (por ejemplo "Piso 2").
 */
export function numeroPisoDesdeHabitacion(habitacion: {
  pisoNumero?: number | string | null;
  piso?: string | null;
}): number | null {
  const directo = Number(habitacion?.pisoNumero);
  if (Number.isInteger(directo) && directo >= PISO_MINIMO) return directo;

  const coincidencia = String(habitacion?.piso || '').match(/(\d+)/);
  if (!coincidencia) return null;

  const numero = Number(coincidencia[1]);
  return Number.isInteger(numero) && numero >= PISO_MINIMO ? numero : null;
}

/**
 * Calcula el siguiente código de habitación para un piso.
 *
 * Regla institucional:
 *   Piso 1 -> 101, 102, 103...
 *   Piso 2 -> 201, 202, 203...
 *   Piso 3 -> 301, 302, 303...
 *
 * Continúa la secuencia con el mayor sufijo existente + 1, de modo que un
 * código eliminado no se reutilice y no se mezcle con registros históricos.
 */
export function calcularSiguienteNumero(
  numerosExistentes: Array<string | number | null | undefined>,
  piso: number
): string {
  const prefijo = String(piso);
  let maximo = 0;

  for (const valor of numerosExistentes) {
    const numero = String(valor ?? '').trim();
    if (!numero.startsWith(prefijo)) continue;
    const sufijo = numero.slice(prefijo.length);
    if (!/^\d{2,}$/.test(sufijo)) continue;
    maximo = Math.max(maximo, Number(sufijo));
  }

  const secuencia = maximo + 1;
  return `${prefijo}${String(secuencia).padStart(2, '0')}`;
}
