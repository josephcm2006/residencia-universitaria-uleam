/**
 * ============================================================================
 * VALIDACIÓN Y NORMALIZACIÓN DEL PADRÓN INSTITUCIONAL
 * ============================================================================
 * UBICACIÓN: src/lib/server/padronValidacion.ts
 *
 * Toda fila que entra al padrón (formulario manual o importación CSV) pasa
 * por aquí antes de tocar disco. Así el JSON nunca queda con cédulas de 3
 * dígitos, géneros escritos como "f" o matrículas como texto libre.
 */

import type { EstadoAcademico, Genero, PadronEstudiante } from '@lib/shared/elegibilidad';

const ESTADOS_ACADEMICOS: EstadoAcademico[] = ['Regular', 'Condicional', 'Sancionado', 'Egresado'];

export interface ResultadoNormalizacion {
  registro?: PadronEstudiante;
  errores: string[];
}

function texto(valor: unknown): string {
  return String(valor ?? '').trim();
}

function booleano(valor: unknown, porDefecto = false): boolean {
  if (typeof valor === 'boolean') return valor;
  if (typeof valor === 'number') return valor === 1;
  const normalizado = texto(valor).toLowerCase();
  if (['true', '1', 'si', 'sí', 's', 'x', 'yes'].includes(normalizado)) return true;
  if (['false', '0', 'no', 'n', ''].includes(normalizado)) return false;
  return porDefecto;
}

export function normalizarGenero(valor: unknown): Genero | null {
  const normalizado = texto(valor).toLowerCase();
  if (['femenino', 'f', 'mujer', 'female'].includes(normalizado)) return 'Femenino';
  if (['masculino', 'm', 'hombre', 'male'].includes(normalizado)) return 'Masculino';
  return null;
}

function normalizarEstadoAcademico(valor: unknown): EstadoAcademico {
  const normalizado = texto(valor).toLowerCase();
  const encontrado = ESTADOS_ACADEMICOS.find((e) => e.toLowerCase() === normalizado);
  return encontrado ?? 'Regular';
}

/**
 * Convierte una fila cruda (formulario o CSV) en un registro de padrón válido.
 */
export function normalizarEstudiantePadron(
  entrada: Record<string, unknown>,
  adminEmail: string
): ResultadoNormalizacion {
  const errores: string[] = [];

  const cedula = texto(entrada.cedula).replace(/\D/g, '');
  const email = texto(entrada.email).toLowerCase();
  const nombreCompleto = texto(entrada.nombreCompleto || entrada.nombre);
  const carrera = texto(entrada.carrera);
  const facultad = texto(entrada.facultad) || 'Facultad Académica ULEAM';
  const periodo = texto(entrada.periodo) || '2026-2';
  const genero = normalizarGenero(entrada.genero);

  if (cedula.length !== 10) {
    errores.push('La cédula debe tener exactamente 10 dígitos numéricos.');
  }
  if (!email || !email.includes('@') || !email.includes('.')) {
    errores.push('El correo institucional no tiene un formato válido.');
  }
  if (nombreCompleto.length < 5) {
    errores.push('El nombre completo es obligatorio (mínimo 5 caracteres).');
  }
  if (!carrera) {
    errores.push('La carrera es obligatoria.');
  }
  if (!genero) {
    errores.push('El género es obligatorio (Femenino o Masculino).');
  }

  if (errores.length > 0) return { errores };

  const registro: PadronEstudiante = {
    cedula,
    email,
    nombreCompleto,
    carrera,
    facultad,
    periodo,
    matriculaVigente: booleano(entrada.matriculaVigente, true),
    estadoAcademico: normalizarEstadoAcademico(entrada.estadoAcademico),
    genero: genero as Genero,
    discapacidad: booleano(entrada.discapacidad, false),
    requiereAccesibilidad: booleano(entrada.requiereAccesibilidad, false),
    grupoVulnerable: texto(entrada.grupoVulnerable) || null,
    activo: booleano(entrada.activo, true),
    verificadoPor: adminEmail,
    fechaVerificacion: new Date().toISOString().slice(0, 10),
    observaciones: texto(entrada.observaciones)
  };

  return { registro, errores: [] };
}
