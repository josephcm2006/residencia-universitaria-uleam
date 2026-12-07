/**
 * ============================================================================
 * MOTOR DE PUNTAJE SOCIAL Y ORDEN DE MÉRITO
 * ============================================================================
 * UBICACIÓN: src/lib/shared/merito.ts
 *
 * PROPÓSITO:
 * Convertir los datos socioeconómicos, académicos y de vulnerabilidad de una
 * postulación en un puntaje objetivo (0–100) y un orden de prelación auditable.
 *
 * RELACIÓN CON LOS OTROS MOTORES:
 * - `elegibilidad.ts` responde  "¿puede postular?"
 * - `compatibilidad.ts` responde "¿en qué habitación encaja?"
 * - `merito.ts` responde        "¿en qué orden debe ser atendido?"
 *
 * IMPORTANTE:
 * El mérito es una recomendación técnica. La adjudicación final la confirma
 * el coordinador de residencias; este motor no asigna plazas por sí solo.
 */

import type { Genero, PadronEstudiante } from './elegibilidad';
import { buscarEnPadron, normalizarCedula } from './elegibilidad';

export type NivelMerito =
  | 'Prioridad alta'
  | 'Prioridad media-alta'
  | 'Prioridad media'
  | 'Prioridad baja'
  | 'Prioridad mínima';

export type SituacionMerito = 'EN_CONCURSO' | 'ADJUDICADO' | 'RECHAZADA';

export interface DocumentoMerito {
  tipo?: string;
  archivo?: string;
  estado?: string;
}

export interface MeritoPostulacion {
  id?: string;
  estado?: string;
  prioridad?: string;
  fechaPostulacion?: string;
  situacionSocioeconomica?: {
    ingresoMensual?: string;
    egresosMensuales?: string;
    integrantes?: string;
    dependientes?: string;
    quintil?: string;
  } | null;
  accesibilidad?: {
    requiere?: boolean;
    detalle?: string;
    grupoVulnerable?: string | null;
  } | null;
  estudiante?: {
    nombre?: string;
    cedula?: string;
    correo?: string;
    ciudadOrigen?: string;
    carrera?: string;
  };
  documentos?: DocumentoMerito[];
}

export interface ComponenteMerito {
  clave: string;
  etiqueta: string;
  puntaje: number;
  maximo: number;
  detalle: string;
}

export interface ResultadoMerito {
  puntaje: number;
  nivel: NivelMerito;
  componentes: ComponenteMerito[];
  perCapita: number | null;
  quintil: number | null;
  observaciones: string[];
}

export interface FilaMerito {
  postulacion: MeritoPostulacion;
  padron: PadronEstudiante | null;
  genero: Genero | 'Sin dato';
  resultado: ResultadoMerito;
  situacion: SituacionMerito;
  posicion: number | null;
  posicionGenero: number | null;
  posicionGlobal: number;
}

export interface ResumenMerito {
  total: number;
  enConcurso: number;
  adjudicados: number;
  rechazadas: number;
  promedio: number;
  prioridadAlta: number;
  lider: FilaMerito | null;
}

/**
 * Rúbrica oficial del puntaje social. La suma de `maximo` es 100.
 * Se exporta para que la consola muestre exactamente las mismas reglas que
 * aplica el cálculo (sin duplicar la tabla en la interfaz).
 */
export const PESOS_MERITO: Array<{ clave: string; etiqueta: string; maximo: number; criterio: string }> = [
  {
    clave: 'economica',
    etiqueta: 'Vulnerabilidad económica',
    maximo: 30,
    criterio: 'Ingreso per cápita del hogar: ≤$80 → 30 pts; ≤$130 → 24; ≤$180 → 18; ≤$240 → 11; ≤$320 → 5; mayor → 2.'
  },
  {
    clave: 'quintil',
    etiqueta: 'Quintil de pobreza',
    maximo: 15,
    criterio: 'Quintil 1 → 15 pts; Q2 → 12; Q3 → 8; Q4 → 4; Q5 → 1. Sin dato → 0.'
  },
  {
    clave: 'grupoPrioritario',
    etiqueta: 'Atención prioritaria',
    maximo: 15,
    criterio: 'Discapacidad o accesibilidad acreditada → 15 pts; grupo vulnerable (movilidad humana, pueblos) → 12.'
  },
  {
    clave: 'prioridad',
    etiqueta: 'Prioridad de la solicitud',
    maximo: 8,
    criterio: 'Prioridad alta → 8 pts; media → 5; baja → 2.'
  },
  {
    clave: 'lejania',
    etiqueta: 'Lejanía del domicilio',
    maximo: 10,
    criterio: 'Foráneo / otra provincia → 10 pts; otra ciudad de Manabí → 6; Manta → 2.'
  },
  {
    clave: 'trayectoria',
    etiqueta: 'Trayectoria académica',
    maximo: 10,
    criterio: 'Matrícula vigente y estado regular → 10 pts; condicional → 5; sin matrícula → 2.'
  },
  {
    clave: 'expediente',
    etiqueta: 'Expediente documental',
    maximo: 7,
    criterio: 'Documentos cargados: 7 o más → 7 pts; 5–6 → 5; 3–4 → 3; 1–2 → 1.'
  },
  {
    clave: 'padron',
    etiqueta: 'Verificación en padrón',
    maximo: 5,
    criterio: 'Registro activo en el padrón institucional → 5 pts.'
  }
];

const ETIQUETAS_GRUPO: Record<string, string> = {
  movilidad: 'Movilidad humana',
  pueblos: 'Pueblos y nacionalidades',
  discapacidad: 'Discapacidad',
  genero: 'Violencia de género',
  otro: 'Otro grupo prioritario'
};

/** Convierte "$ 1.200,50" o "$ 250" en número. */
function extraerNumero(valor?: string | null): number | null {
  if (valor == null || String(valor).trim() === '') return null;
  const limpio = String(valor)
    .replace(/[^\d.,]/g, '')
    .replace(/\./g, '')
    .replace(',', '.');
  const numero = Number.parseFloat(limpio);
  return Number.isFinite(numero) && numero > 0 ? numero : null;
}

function extraerIntegrantes(valor?: string | null): number | null {
  if (!valor) return null;
  const coincidencia = String(valor).match(/\d+/);
  if (!coincidencia) return null;
  const numero = Number.parseInt(coincidencia[0], 10);
  return numero > 0 ? numero : null;
}

function extraerQuintil(valor?: string | null): number | null {
  if (!valor) return null;
  const coincidencia = String(valor).match(/quintil\s*([1-5])/i);
  if (!coincidencia) return null;
  return Number.parseInt(coincidencia[1], 10);
}

function normalizarTexto(valor?: string | null): string {
  return String(valor || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function nivelMerito(puntaje: number): NivelMerito {
  if (puntaje >= 80) return 'Prioridad alta';
  if (puntaje >= 60) return 'Prioridad media-alta';
  if (puntaje >= 40) return 'Prioridad media';
  if (puntaje >= 20) return 'Prioridad baja';
  return 'Prioridad mínima';
}

export function etiquetaGrupoVulnerable(valor?: string | null): string {
  if (!valor) return '';
  return ETIQUETAS_GRUPO[normalizarTexto(valor)] || String(valor);
}

function puntajeEconomica(perCapita: number | null): { puntos: number; detalle: string } {
  if (perCapita == null) {
    return { puntos: 0, detalle: 'Sin dato de ingreso o tamaño del hogar.' };
  }
  if (perCapita <= 80) return { puntos: 30, detalle: `$${perCapita.toFixed(2)} per cápita (≤ $80).` };
  if (perCapita <= 130) return { puntos: 24, detalle: `$${perCapita.toFixed(2)} per cápita (≤ $130).` };
  if (perCapita <= 180) return { puntos: 18, detalle: `$${perCapita.toFixed(2)} per cápita (≤ $180).` };
  if (perCapita <= 240) return { puntos: 11, detalle: `$${perCapita.toFixed(2)} per cápita (≤ $240).` };
  if (perCapita <= 320) return { puntos: 5, detalle: `$${perCapita.toFixed(2)} per cápita (≤ $320).` };
  return { puntos: 2, detalle: `$${perCapita.toFixed(2)} per cápita (mayor a $320).` };
}

function puntajeQuintil(quintil: number | null): { puntos: number; detalle: string } {
  if (quintil == null) return { puntos: 0, detalle: 'Quintil no declarado.' };
  const tabla: Record<number, number> = { 1: 15, 2: 12, 3: 8, 4: 4, 5: 1 };
  return { puntos: tabla[quintil] ?? 0, detalle: `Quintil ${quintil} de ingreso.` };
}

function puntajeGrupoPrioritario(
  postulacion: MeritoPostulacion,
  registro: PadronEstudiante | null
): { puntos: number; detalle: string } {
  const requiereAccesibilidad = Boolean(
    postulacion.accesibilidad?.requiere || registro?.requiereAccesibilidad || registro?.discapacidad
  );
  if (requiereAccesibilidad) {
    return { puntos: 15, detalle: 'Accesibilidad / discapacidad acreditada.' };
  }

  const grupo = postulacion.accesibilidad?.grupoVulnerable || registro?.grupoVulnerable;
  if (grupo) {
    return { puntos: 12, detalle: `Grupo vulnerable: ${etiquetaGrupoVulnerable(grupo)}.` };
  }

  return { puntos: 0, detalle: 'Sin condición de atención prioritaria.' };
}

function puntajePrioridad(prioridad?: string | null): { puntos: number; detalle: string } {
  const valor = normalizarTexto(prioridad);
  if (valor === 'alta') return { puntos: 8, detalle: 'Prioridad alta declarada.' };
  if (valor === 'media') return { puntos: 5, detalle: 'Prioridad media declarada.' };
  if (valor === 'baja') return { puntos: 2, detalle: 'Prioridad baja declarada.' };
  return { puntos: 0, detalle: 'Sin prioridad declarada.' };
}

function puntajeLejania(ciudadOrigen?: string | null): { puntos: number; detalle: string } {
  const origen = normalizarTexto(ciudadOrigen);
  if (!origen) return { puntos: 3, detalle: 'Domicilio de origen no registrado.' };
  if (/forane|otra provincia|extranjer|fuera de la provincia/.test(origen)) {
    return { puntos: 10, detalle: 'Procede de otra provincia (foráneo).' };
  }
  if (/manta/.test(origen)) {
    return { puntos: 2, detalle: 'Reside en Manta (sede matriz).' };
  }
  return { puntos: 6, detalle: `Procede de ${ciudadOrigen} (otra ciudad de Manabí).` };
}

function puntajeTrayectoria(registro: PadronEstudiante | null): { puntos: number; detalle: string } {
  if (!registro) return { puntos: 0, detalle: 'Sin registro en el padrón institucional.' };
  if (!registro.matriculaVigente) return { puntos: 2, detalle: 'Matrícula no vigente.' };
  if (registro.estadoAcademico === 'Regular') {
    return { puntos: 10, detalle: 'Matrícula vigente y estado académico regular.' };
  }
  if (registro.estadoAcademico === 'Condicional') {
    return { puntos: 5, detalle: 'Estado académico condicional.' };
  }
  return { puntos: 2, detalle: `Estado académico: ${registro.estadoAcademico}.` };
}

function puntajeExpediente(documentos?: DocumentoMerito[]): { puntos: number; detalle: string } {
  const cargados = (documentos || []).filter((doc) => {
    if (!doc) return false;
    if (doc.estado) return doc.estado === 'Cargado' || doc.estado === 'Verificado';
    return Boolean(doc.archivo);
  }).length;

  if (cargados >= 7) return { puntos: 7, detalle: `${cargados} documentos cargados.` };
  if (cargados >= 5) return { puntos: 5, detalle: `${cargados} documentos cargados.` };
  if (cargados >= 3) return { puntos: 3, detalle: `${cargados} documentos cargados.` };
  if (cargados >= 1) return { puntos: 1, detalle: `${cargados} documento(s) cargado(s).` };
  return { puntos: 0, detalle: 'Sin documentos cargados.' };
}

/**
 * Calcula el puntaje social de una postulación (0–100) con su desglose.
 */
export function evaluarMerito(
  postulacion: MeritoPostulacion,
  padron?: PadronEstudiante | null
): ResultadoMerito {
  const registro = padron || null;
  const ingreso = extraerNumero(postulacion.situacionSocioeconomica?.ingresoMensual);
  const integrantes = extraerIntegrantes(postulacion.situacionSocioeconomica?.integrantes);
  const perCapita = ingreso != null ? Number((ingreso / (integrantes || 1)).toFixed(2)) : null;
  const quintil = extraerQuintil(postulacion.situacionSocioeconomica?.quintil);

  const observaciones: string[] = [];
  if (ingreso == null) observaciones.push('Falta el ingreso mensual declarado.');
  if (integrantes == null) observaciones.push('Falta el número de integrantes del hogar.');
  if (quintil == null) observaciones.push('Falta el quintil de pobreza.');
  if (!registro) observaciones.push('La cédula no está verificada en el padrón.');
  if (registro && registro.activo === false) observaciones.push('El registro del padrón está inactivo.');

  const economica = puntajeEconomica(perCapita);
  const quintilResultado = puntajeQuintil(quintil);
  const grupo = puntajeGrupoPrioritario(postulacion, registro);
  const prioridad = puntajePrioridad(postulacion.prioridad);
  const lejania = puntajeLejania(postulacion.estudiante?.ciudadOrigen);
  const trayectoria = puntajeTrayectoria(registro);
  const expediente = puntajeExpediente(postulacion.documentos);
  const padronVerificado = registro && registro.activo !== false
    ? { puntos: 5, detalle: 'Registro activo en el padrón institucional.' }
    : { puntos: 0, detalle: 'Registro no verificado o inactivo.' };

  const componentes: ComponenteMerito[] = [
    { clave: 'economica', etiqueta: 'Vulnerabilidad económica', puntaje: economica.puntos, maximo: 30, detalle: economica.detalle },
    { clave: 'quintil', etiqueta: 'Quintil de pobreza', puntaje: quintilResultado.puntos, maximo: 15, detalle: quintilResultado.detalle },
    { clave: 'grupoPrioritario', etiqueta: 'Atención prioritaria', puntaje: grupo.puntos, maximo: 15, detalle: grupo.detalle },
    { clave: 'prioridad', etiqueta: 'Prioridad de la solicitud', puntaje: prioridad.puntos, maximo: 8, detalle: prioridad.detalle },
    { clave: 'lejania', etiqueta: 'Lejanía del domicilio', puntaje: lejania.puntos, maximo: 10, detalle: lejania.detalle },
    { clave: 'trayectoria', etiqueta: 'Trayectoria académica', puntaje: trayectoria.puntos, maximo: 10, detalle: trayectoria.detalle },
    { clave: 'expediente', etiqueta: 'Expediente documental', puntaje: expediente.puntos, maximo: 7, detalle: expediente.detalle },
    { clave: 'padron', etiqueta: 'Verificación en padrón', puntaje: padronVerificado.puntos, maximo: 5, detalle: padronVerificado.detalle }
  ];

  const puntaje = Math.max(
    0,
    Math.min(100, Math.round(componentes.reduce((total, componente) => total + componente.puntaje, 0)))
  );

  return {
    puntaje,
    nivel: nivelMerito(puntaje),
    componentes,
    perCapita,
    quintil,
    observaciones
  };
}

function claveOrden(fila: FilaMerito): [number, number, number, string] {
  return [
    -fila.resultado.puntaje,
    fila.resultado.perCapita ?? Number.POSITIVE_INFINITY,
    fechaComoNumero(fila.postulacion.fechaPostulacion),
    normalizarTexto(fila.postulacion.estudiante?.nombre)
  ];
}

/** Convierte "26 oct 2026" en un número ordenable (menor = más antiguo). */
function fechaComoNumero(valor?: string): number {
  if (!valor) return Number.POSITIVE_INFINITY;
  const meses: Record<string, number> = {
    ene: 0, feb: 1, mar: 2, abr: 3, may: 4, jun: 5,
    jul: 6, ago: 7, sep: 8, oct: 9, nov: 10, dic: 11
  };
  const coincidencia = normalizarTexto(valor).match(/(\d{1,2})\s+([a-z]{3})[a-z]*\s+(\d{4})/);
  if (!coincidencia) {
    const fecha = new Date(valor);
    return Number.isNaN(fecha.getTime()) ? Number.POSITIVE_INFINITY : fecha.getTime();
  }
  const dia = Number.parseInt(coincidencia[1], 10);
  const mes = meses[coincidencia[2]] ?? 0;
  const anio = Number.parseInt(coincidencia[3], 10);
  return new Date(anio, mes, dia).getTime();
}

/**
 * Construye el orden de mérito completo. Solo las postulaciones EN_CONCURSO
 * reciben puesto; las adjudicadas y rechazadas se muestran como referencia.
 */
export function construirOrdenMerito(entrada: {
  postulaciones: MeritoPostulacion[];
  padron?: PadronEstudiante[] | null;
  usuarios?: Array<{ cedula?: string; aceptado?: number; habitacionId?: string | null }>;
}): FilaMerito[] {
  const { postulaciones, padron = [], usuarios = [] } = entrada;

  const filas: FilaMerito[] = postulaciones.map((postulacion) => {
    const registro = buscarEnPadron(padron, {
      cedula: postulacion.estudiante?.cedula,
      email: postulacion.estudiante?.correo
    });
    const cedula = normalizarCedula(postulacion.estudiante?.cedula);
    const usuario = usuarios.find((u) => normalizarCedula(u.cedula) === cedula);
    const adjudicado = Boolean(usuario && (usuario.aceptado === 1 || usuario.habitacionId));
    const situacion: SituacionMerito =
      postulacion.estado === 'Rechazada' ? 'RECHAZADA' : adjudicado ? 'ADJUDICADO' : 'EN_CONCURSO';

    return {
      postulacion,
      padron: registro,
      genero: registro?.genero ?? 'Sin dato',
      resultado: evaluarMerito(postulacion, registro),
      situacion,
      posicion: null,
      posicionGenero: null,
      posicionGlobal: 0
    };
  });

  filas.sort((a, b) => {
    const [pA, cA, fA, nA] = claveOrden(a);
    const [pB, cB, fB, nB] = claveOrden(b);
    if (pA !== pB) return pA - pB;
    if (cA !== cB) return cA - cB;
    if (fA !== fB) return fA - fB;
    return nA.localeCompare(nB);
  });

  let posicionGlobal = 0;
  let posicionConcurso = 0;
  const posicionPorGenero: Record<string, number> = {};

  for (const fila of filas) {
    posicionGlobal += 1;
    fila.posicionGlobal = posicionGlobal;

    if (fila.situacion !== 'EN_CONCURSO') continue;

    posicionConcurso += 1;
    fila.posicion = posicionConcurso;
    posicionPorGenero[fila.genero] = (posicionPorGenero[fila.genero] || 0) + 1;
    fila.posicionGenero = posicionPorGenero[fila.genero];
  }

  return filas;
}

export function resumenMerito(filas: FilaMerito[]): ResumenMerito {
  const enConcurso = filas.filter((fila) => fila.situacion === 'EN_CONCURSO');
  const promedio = enConcurso.length > 0
    ? Math.round(enConcurso.reduce((total, fila) => total + fila.resultado.puntaje, 0) / enConcurso.length)
    : 0;

  return {
    total: filas.length,
    enConcurso: enConcurso.length,
    adjudicados: filas.filter((fila) => fila.situacion === 'ADJUDICADO').length,
    rechazadas: filas.filter((fila) => fila.situacion === 'RECHAZADA').length,
    promedio,
    prioridadAlta: enConcurso.filter((fila) => fila.resultado.nivel === 'Prioridad alta').length,
    lider: enConcurso[0] || null
  };
}
