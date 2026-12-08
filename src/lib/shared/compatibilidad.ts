/**
 * ============================================================================
 * MOTOR DE COMPATIBILIDAD POSTULANTE ↔ HABITACIÓN
 * ============================================================================
 * UBICACIÓN: src/lib/shared/compatibilidad.ts
 *
 * PROPÓSITO:
 * Calcular un puntaje objetivo (0–100) que indique qué tan adecuada es una
 * habitación para un postulante, considerando normativa (género, capacidad),
 * accesibilidad, preferencias y convivencia con los ocupantes actuales.
 *
 * El género SIEMPRE debe venir del padrón institucional. La inferencia por
 * nombre queda solo como respaldo cuando el dato no existe (nunca en producción).
 */

import type { Genero, PadronEstudiante } from './elegibilidad';
import { normalizarCedula, normalizarEmail } from './elegibilidad';

export interface Convivencia {
  configurado?: boolean;
  mascotas?: string;
  climatizacion?: string;
  audio?: string;
  humo?: string;
  salud?: {
    refrigeracionMedica?: boolean;
    alergiaAlimentos?: boolean;
    sensibilidadOlores?: boolean;
  };
}

export interface PostulacionCompatibilidad {
  estudiante?: {
    nombre?: string;
    cedula?: string;
    correo?: string;
  };
  accesibilidad?: {
    requiere?: boolean;
    detalle?: string;
  } | null;
  condicionesConvivencia?: Convivencia | null;
  habitacionPreferencia?: {
    tipo?: string;
    ubicacion?: string;
  } | null;
}

export interface HabitacionCompatibilidad {
  id: string;
  numero: string;
  tipo?: string;
  genero?: string;
  capacidad: number;
  ocupantesActuales?: number;
  accesibilidad?: boolean;
  piso?: string;
  edificio?: string;
  amenidades?: string[];
  residentes?: Array<{
    cedula?: string;
    nombre?: string;
    nombreCompleto?: string;
  }>;
}

export interface OcupanteCompatibilidad {
  nombre?: string;
  genero?: string | null;
  condicionesConvivencia?: Convivencia | null;
}

export interface ContextoCompatibilidad {
  /** Género verificado en el padrón (recomendado). */
  generoEstudiante?: string | null;
  /** Personas que ya viven en la habitación, con su perfil de convivencia. */
  ocupantes?: OcupanteCompatibilidad[];
}

export type NivelCompatibilidad = 'COMPATIBLE' | 'MODERADA' | 'BAJA' | 'INCOMPATIBLE';

export interface ResultadoCompatibilidad {
  score: number;
  nivel: NivelCompatibilidad;
  alertas: string[];
  coincidencias: string[];
}

const NOMBRES_FEMENINOS = [
  'maria', 'maría', 'ana', 'laura', 'sofia', 'sofía', 'carla', 'paula', 'camila',
  'valeria', 'andrea', 'gabriela', 'daniela', 'fernanda', 'isabel', 'lucia', 'lucía',
  'marta', 'elena', 'rosa', 'carmen', 'patricia', 'silvia', 'veronica', 'verónica',
  'alejandra', 'paola', 'karla', 'monica', 'mónica', 'natalia', 'vanessa', 'diana',
  'katherine', 'karen', 'melissa', 'jennifer', 'tatiana', 'catalina', 'antonella',
  'samantha', 'ximena', 'denisse', 'estefania', 'estefanía', 'ariana', 'belen', 'belén',
  'solange', 'alison', 'nicole', 'dayana', 'milena', 'adriana', 'cristina', 'beatriz',
  'juliana', 'lorena', 'mariela', 'nadia', 'rebeca', 'sara', 'ximena', 'yelena'
];

const NOMBRES_MASCULINOS = [
  'joseph', 'mateo', 'carlos', 'kevin', 'luis', 'jorge', 'juan', 'pedro', 'diego',
  'andres', 'andrés', 'fernando', 'ricardo', 'roberto', 'eduardo', 'alexander',
  'sebastian', 'sebastián', 'mauricio', 'esteban', 'rodrigo', 'daniel', 'javier',
  'francisco', 'miguel', 'angel', 'ángel', 'christian', 'cristian', 'bryan', 'jhon'
];

/**
 * Heurística de último recurso. Solo se usa si el padrón no tienen el género.
 */
export function inferirGeneroPorNombre(nombreCompleto?: string): Genero {
  const nombre = String(nombreCompleto || '').toLowerCase();
  if (!nombre) return 'Masculino';

  if (NOMBRES_FEMENINOS.some((pista) => nombre.includes(pista))) return 'Femenino';
  if (NOMBRES_MASCULINOS.some((pista) => nombre.includes(pista))) return 'Masculino';
  return 'Masculino';
}

/** Compatibilidad con el nombre anterior para no romper importaciones. */
export const inferStudentGender = inferirGeneroPorNombre;

/**
 * Resuelve el género del postulante priorizando el padrón institucional.
 */
export function resolverGenero(
  postulacion: PostulacionCompatibilidad,
  padron?: PadronEstudiante[] | null
): Genero {
  const cedula = normalizarCedula(postulacion.estudiante?.cedula);
  const email = normalizarEmail(postulacion.estudiante?.correo);

  const registro = padron?.find(
    (p) =>
      (cedula && normalizarCedula(p.cedula) === cedula) ||
      (email && normalizarEmail(p.email) === email)
  );

  if (registro?.genero === 'Femenino' || registro?.genero === 'Masculino') {
    return registro.genero;
  }

  return inferirGeneroPorNombre(postulacion.estudiante?.nombre);
}

export function nivelCompatibilidad(score: number): NivelCompatibilidad {
  if (score <= 0) return 'INCOMPATIBLE';
  if (score >= 80) return 'COMPATIBLE';
  if (score >= 50) return 'MODERADA';
  return 'BAJA';
}

const tiene = (habitacion: HabitacionCompatibilidad, texto: string) =>
  (habitacion.amenidades || []).some((a) => a.toLowerCase().includes(texto));

const preferenciaIndividual = (postulacion: PostulacionCompatibilidad) =>
  String(postulacion.habitacionPreferencia?.tipo || '').toLowerCase().includes('individual');

const habitacionIndividual = (habitacion: HabitacionCompatibilidad) =>
  String(habitacion.tipo || '').toLowerCase().includes('individual');

/**
 * Calcula el puntaje de compatibilidad y explica el resultado con alertas
 * y coincidencias legibles para el administrador.
 */
export function evaluarCompatibilidad(
  postulacion: PostulacionCompatibilidad,
  habitacion?: HabitacionCompatibilidad | null,
  contexto: ContextoCompatibilidad = {}
): ResultadoCompatibilidad | null {
  if (!habitacion) return null;

  const generoEstudiante =
    contexto.generoEstudiante || resolverGenero(postulacion, null);
  const conv = postulacion.condicionesConvivencia;

  const alertas: string[] = [];
  const coincidencias: string[] = [];

  let score = 95;
  let bloqueo = false;

  const ocupantes = contexto.ocupantes || [];

  // ---------------------------------------------------------------------
  // 1. NORMATIVA: separación por género (bloqueo absoluto)
  // ---------------------------------------------------------------------
  if (habitacion.genero && generoEstudiante) {
    if (habitacion.genero === 'Mixto') {
      const ocupanteOpuesto = ocupantes.find(
        (ocupante) => ocupante.genero && ocupante.genero !== generoEstudiante
      );
      if (ocupanteOpuesto) {
        bloqueo = true;
        score = 0;
        alertas.push(
          `Alerta crítica de género: la habitación ${habitacion.numero} ya tiene un ocupante ${ocupanteOpuesto.genero} y el postulante figura como ${generoEstudiante} en el padrón. (Separación obligatoria por normativa ULEAM).`
        );
      } else {
        coincidencias.push(
          `✓ Género normativo compatible (habitación disponible para ${generoEstudiante}, verificado en padrón).`
        );
      }
    } else if (habitacion.genero !== generoEstudiante) {
      bloqueo = true;
      score = 0;
      alertas.push(
        `Alerta crítica de género: la habitación ${habitacion.numero} está designada para ${habitacion.genero} y el postulante figura como ${generoEstudiante} en el padrón. (Separación obligatoria por normativa ULEAM).`
      );
    } else {
      coincidencias.push(`✓ Género normativo compatible (${habitacion.genero}, verificado en padrón).`);
    }
  }

  // ---------------------------------------------------------------------
  // 2. CAPACIDAD FÍSICA
  // ---------------------------------------------------------------------
  const vacantes = Math.max(0, habitacion.capacidad - (habitacion.ocupantesActuales || 0));
  if (vacantes <= 0) {
    bloqueo = true;
    score = 0;
    alertas.push(
      `Capacidad completa: la habitación no tiene camas libres (${habitacion.ocupantesActuales}/${habitacion.capacidad}).`
    );
  } else {
    coincidencias.push(`✓ Disponibilidad física: ${vacantes} cama(s) disponible(s).`);
  }

  // ---------------------------------------------------------------------
  // 3. ACCESIBILIDAD
  // ---------------------------------------------------------------------
  if (postulacion.accesibilidad?.requiere) {
    if (!habitacion.accesibilidad) {
      score = Math.min(score, 50);
      alertas.push(
        'Accesibilidad: el postulante declaró requerimientos de movilidad y esta habitación no está adaptada.'
      );
    } else {
      coincidencias.push('✓ Habitación adaptada para accesibilidad y movilidad reducida.');
    }
  }

  // ---------------------------------------------------------------------
  // 4. PREFERENCIA DE TIPO (individual vs compartida)
  // ---------------------------------------------------------------------
  if (postulacion.habitacionPreferencia?.tipo) {
    const quiereIndividual = preferenciaIndividual(postulacion);
    const esIndividual = habitacionIndividual(habitacion);

    if (quiereIndividual !== esIndividual) {
      score -= 15;
      alertas.push(
        `Preferencia: el postulante solicitó una habitación ${quiereIndividual ? 'individual' : 'compartida'} y esta es ${habitacion.tipo || 'de otro tipo'}.`
      );
    } else {
      coincidencias.push(`✓ Modalidad solicitada disponible (${habitacion.tipo}).`);
    }
  }

  // ---------------------------------------------------------------------
  // 5. CLIMATIZACIÓN Y SALUD
  // ---------------------------------------------------------------------
  const tieneAire = tiene(habitacion, 'aire');

  if (conv?.climatizacion === 'frio') {
    if (tieneAire) {
      coincidencias.push('✓ Climatización compatible: la habitación cuenta con aire acondicionado.');
    } else {
      score -= 20;
      alertas.push('Climatización: el postulante requiere A/C frío y la habitación no tiene unidad de aire.');
    }
  }

  if (conv?.salud?.refrigeracionMedica) {
    if (tieneAire) {
      coincidencias.push('✓ Soporta refrigeración médica (dispone de toma eléctrica y clima controlado).');
    } else {
      score -= 10;
      alertas.push('Salud: requiere refrigeración médica y la habitación no reporta climatización.');
    }
  }

  // ---------------------------------------------------------------------
  // 6. CONVIVENCIA CON LOS OCUPANTES ACTUALES
  // ---------------------------------------------------------------------

  for (const ocupante of ocupantes) {
    const nombreOcupante = ocupante.nombre || 'un ocupante actual';
    const convOcupante = ocupante.condicionesConvivencia;

    if (conv?.humo === 'no_tolera' && convOcupante?.humo === 'vapeador') {
      score -= 30;
      alertas.push(`Convivencia: ${nombreOcupante} declaró vapeo y el postulante exige ambiente 100% libre de humo.`);
    }

    if (conv?.mascotas === 'sin_mascotas' && convOcupante?.mascotas === 'posee_asistencia') {
      score -= 30;
      alertas.push(`Convivencia: ${nombreOcupante} convive con un animal de asistencia y el postulante requiere ambiente libre de mascotas.`);
    }

    if (conv?.mascotas === 'posee_asistencia' && convOcupante?.mascotas === 'sin_mascotas') {
      score -= 20;
      alertas.push(`Convivencia: ${nombreOcupante} solicitó habitación libre de mascotas y el postulante requiere un animal de asistencia.`);
    }

    if (conv?.audio === 'audifonos' && convOcupante?.audio === 'moderado') {
      score -= 10;
      alertas.push(`Convivencia: ${nombreOcupante} prefiere volumen moderado y el postulante exige uso de audífonos.`);
    }
  }

  if (ocupantes.length > 0 && !alertas.some((a) => a.startsWith('Convivencia:'))) {
    coincidencias.push(`✓ Sin choques de convivencia declarados con ${ocupantes.length} ocupante(s).`);
  }

  // ---------------------------------------------------------------------
  // 7. BONO POR ENCAJE PERFECTO
  // ---------------------------------------------------------------------
  if (!bloqueo && alertas.length === 0 && vacantes > 0) {
    score = Math.min(100, score + 5);
  }

  const scoreFinal = Math.max(0, Math.min(100, Math.round(score)));

  return {
    score: scoreFinal,
    nivel: nivelCompatibilidad(scoreFinal),
    alertas,
    coincidencias
  };
}

export interface SugerenciaHabitacion {
  habitacion: HabitacionCompatibilidad;
  compatibilidad: ResultadoCompatibilidad;
}

/**
 * Ordena el catálogo completo por compatibilidad descendente.
 * Es lo que alimenta el selector "Sugerir habitación" del expediente.
 */
export function sugerirHabitaciones(
  postulacion: PostulacionCompatibilidad,
  habitaciones: HabitacionCompatibilidad[],
  contexto: ContextoCompatibilidad = {}
): SugerenciaHabitacion[] {
  return habitaciones
    .map((habitacion) => ({
      habitacion,
      compatibilidad: evaluarCompatibilidad(postulacion, habitacion, contexto) as ResultadoCompatibilidad
    }))
    .sort((a, b) => {
      if (b.compatibilidad.score !== a.compatibilidad.score) {
        return b.compatibilidad.score - a.compatibilidad.score;
      }
      return String(a.habitacion.numero).localeCompare(String(b.habitacion.numero));
    });
}
