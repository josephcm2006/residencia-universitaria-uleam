/**
 * ============================================================================
 * MOTOR DE ELEGIBILIDAD Y PADRÓN INSTITUCIONAL
 * ============================================================================
 * UBICACIÓN: src/lib/shared/elegibilidad.ts
 *
 * PROPÓSITO:
 * Centralizar la regla de negocio que responde "¿este estudiante puede
 * postular a la residencia universitaria?". Es código puro (sin Node ni DOM)
 * para poder usarse tanto en el servidor (Astro / endpoints) como en el
 * cliente (consola de administración).
 *
 * IMPORTANTE:
 * El padrón es la fuente de verdad de la identidad académica. El estudiante
 * nunca escribe su género, matrícula o carrera: eso lo verifica el
 * administrador y el sistema lo hereda.
 */

export type Genero = 'Femenino' | 'Masculino';

export type EstadoAcademico = 'Regular' | 'Condicional' | 'Sancionado' | 'Egresado';

export interface PadronEstudiante {
  cedula: string;
  email: string;
  nombreCompleto: string;
  carrera: string;
  facultad: string;
  periodo: string;
  matriculaVigente: boolean;
  estadoAcademico: EstadoAcademico;
  genero: Genero;
  discapacidad: boolean;
  requiereAccesibilidad: boolean;
  grupoVulnerable?: string | null;
  activo?: boolean;
  verificadoPor?: string;
  fechaVerificacion?: string;
  observaciones?: string;
}

export interface Convocatoria {
  id: string;
  periodo: string;
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
  fechaFinTexto: string;
  cupos: number;
  estado: 'Abierta' | 'Cerrada' | 'Publicada';
}

export type CodigoElegibilidad =
  | 'ELEGIBLE'
  | 'SIN_PADRON'
  | 'REGISTRO_INACTIVO'
  | 'MATRICULA_NO_VIGENTE'
  | 'ESTADO_ACADEMICO'
  | 'PERIODO_DISTINTO'
  | 'CONVOCATORIA_CERRADA'
  | 'YA_RESIDENTE'
  | 'YA_POSTULADO';

export interface ResultadoElegibilidad {
  elegible: boolean;
  codigo: CodigoElegibilidad;
  mensaje: string;
  padron: PadronEstudiante | null;
}

interface PostulacionResumen {
  id?: string;
  estado?: string;
  estudiante?: {
    cedula?: string;
    correo?: string;
  };
}

interface UsuarioResumen {
  cedula?: string;
  aceptado?: number;
  habitacionId?: string | null;
}

export interface EntradaElegibilidad {
  cedula?: string;
  email?: string;
  padron: PadronEstudiante[];
  postulaciones?: PostulacionResumen[];
  usuario?: UsuarioResumen | null;
  convocatoria?: Convocatoria | null;
  fecha?: Date;
}

const MSG = {
  SIN_PADRON:
    'Tu cédula o correo no consta en el padrón de matriculados del periodo. Contacta a Bienestar Estudiantil para regularizar tu registro.',
  REGISTRO_INACTIVO:
    'Tu registro en el padrón se encuentra inactivo. Acércate a la Dirección de Bienestar Estudiantil.',
  MATRICULA_NO_VIGENTE:
    'Tu matrícula no está vigente en el periodo. Primero debes matricularte o legalizar tu situación académica.',
  ESTADO_ACADEMICO:
    'Tu estado académico no permite postular a la residencia (debe ser "Regular").',
  PERIODO_DISTINTO:
    'Tu registro en el padrón corresponde a otro periodo académico, no al de la convocatoria activa.',
  CONVOCATORIA_CERRADA:
    'La convocatoria de residencia no se encuentra abierta en este momento.',
  YA_RESIDENTE:
    'Ya cuentas con una plaza habitacional adjudicada. Usa el proceso de renovación en lugar de una nueva postulación.',
  YA_POSTULADO:
    'Ya registraste una postulación en este periodo. Solo se permite una solicitud por estudiante.'
} as const;

/** Normaliza cédulas y correos para comparaciones seguras. */
export function normalizarCedula(valor?: string | null): string {
  return String(valor ?? '').replace(/\D/g, '').trim();
}

export function normalizarEmail(valor?: string | null): string {
  return String(valor ?? '').toLowerCase().trim();
}

/** Busca a un estudiante en el padrón por cédula (prioridad) o correo. */
export function buscarEnPadron(
  padron: PadronEstudiante[],
  criterio: { cedula?: string; email?: string }
): PadronEstudiante | null {
  const cedula = normalizarCedula(criterio.cedula);
  const email = normalizarEmail(criterio.email);

  const porCedula = cedula
    ? padron.find((p) => normalizarCedula(p.cedula) === cedula)
    : undefined;
  if (porCedula) return porCedula;

  const porEmail = email
    ? padron.find((p) => normalizarEmail(p.email) === email)
    : undefined;
  return porEmail ?? null;
}

function convocatoriaVigente(
  convocatoria: Convocatoria | null | undefined,
  fecha: Date
): boolean {
  if (!convocatoria) return true; // Sin convocatoria cargada no se bloquea la demo
  if (convocatoria.estado !== 'Abierta') return false;

  const inicio = new Date(`${convocatoria.fechaInicio}T00:00:00`);
  const fin = new Date(`${convocatoria.fechaFin}T23:59:59`);
  if (Number.isNaN(inicio.getTime()) || Number.isNaN(fin.getTime())) return true;
  return fecha >= inicio && fecha <= fin;
}

/**
 * Evalúa las 8 reglas de elegibilidad en cascada.
 * El primer bloqueo encontrado es el que se muestra al estudiante.
 */
export function evaluarElegibilidad(entrada: EntradaElegibilidad): ResultadoElegibilidad {
  const {
    cedula,
    email,
    padron,
    postulaciones = [],
    usuario = null,
    convocatoria = null,
    fecha = new Date()
  } = entrada;

  const registro = buscarEnPadron(padron, { cedula, email });

  if (!registro) {
    return { elegible: false, codigo: 'SIN_PADRON', mensaje: MSG.SIN_PADRON, padron: null };
  }

  if (registro.activo === false) {
    return { elegible: false, codigo: 'REGISTRO_INACTIVO', mensaje: MSG.REGISTRO_INACTIVO, padron: registro };
  }

  if (!registro.matriculaVigente) {
    return { elegible: false, codigo: 'MATRICULA_NO_VIGENTE', mensaje: MSG.MATRICULA_NO_VIGENTE, padron: registro };
  }

  if (registro.estadoAcademico !== 'Regular') {
    return { elegible: false, codigo: 'ESTADO_ACADEMICO', mensaje: MSG.ESTADO_ACADEMICO, padron: registro };
  }

  if (convocatoria && registro.periodo && convocatoria.periodo && registro.periodo !== convocatoria.periodo) {
    return { elegible: false, codigo: 'PERIODO_DISTINTO', mensaje: MSG.PERIODO_DISTINTO, padron: registro };
  }

  if (!convocatoriaVigente(convocatoria, fecha)) {
    return { elegible: false, codigo: 'CONVOCATORIA_CERRADA', mensaje: MSG.CONVOCATORIA_CERRADA, padron: registro };
  }

  if (usuario?.aceptado === 1 || usuario?.habitacionId) {
    return { elegible: false, codigo: 'YA_RESIDENTE', mensaje: MSG.YA_RESIDENTE, padron: registro };
  }

  const cedulaNorm = normalizarCedula(registro.cedula || cedula);
  const emailNorm = normalizarEmail(registro.email || email);
  const yaPostulo = postulaciones.some((p) => {
    // Una postulación rechazada no bloquea un nuevo intento.
    if (p.estado === 'Rechazada') return false;

    const pCedula = normalizarCedula(p.estudiante?.cedula);
    const pEmail = normalizarEmail(p.estudiante?.correo);
    return (cedulaNorm && pCedula === cedulaNorm) || (emailNorm && pEmail === emailNorm);
  });

  if (yaPostulo) {
    return { elegible: false, codigo: 'YA_POSTULADO', mensaje: MSG.YA_POSTULADO, padron: registro };
  }

  return {
    elegible: true,
    codigo: 'ELEGIBLE',
    mensaje: `Elegibilidad verificada: ${registro.nombreCompleto} · ${registro.carrera} · Periodo ${registro.periodo}.`,
    padron: registro
  };
}

export interface ResumenPadron {
  total: number;
  activos: number;
  elegibles: number;
  residentes: number;
  postulados: number;
  conMatricula: number;
  sinPadron: number;
}

/** Agrega los conteos que la consola de administración muestra como KPIs. */
export function resumenPadron(
  padron: PadronEstudiante[],
  usuarios: UsuarioResumen[],
  postulaciones: PostulacionResumen[],
  convocatoria?: Convocatoria | null,
  fecha: Date = new Date()
): ResumenPadron {
  let elegibles = 0;
  let residentes = 0;
  let postulados = 0;

  for (const registro of padron) {
    const usuario = usuarios.find((u) => normalizarCedula(u.cedula) === normalizarCedula(registro.cedula));
    const resultado = evaluarElegibilidad({
      cedula: registro.cedula,
      email: registro.email,
      padron,
      postulaciones,
      usuario,
      convocatoria,
      fecha
    });

    if (resultado.elegible) elegibles += 1;
    if (resultado.codigo === 'YA_RESIDENTE') residentes += 1;
    if (resultado.codigo === 'YA_POSTULADO') postulados += 1;
  }

  return {
    total: padron.length,
    activos: padron.filter((p) => p.activo !== false).length,
    elegibles,
    residentes,
    postulados,
    conMatricula: padron.filter((p) => p.matriculaVigente).length,
    sinPadron: 0
  };
}
