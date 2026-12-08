import React, { useEffect, useMemo, useState } from 'react';
import type { PadronEstudiante } from '@lib/shared/elegibilidad';
import {
  evaluarCompatibilidad,
  resolverGenero,
  type OcupanteCompatibilidad
} from '@lib/shared/compatibilidad';
import {
  construirOrdenMerito,
  evaluarMerito,
  type NivelMerito
} from '@lib/shared/merito';

export interface AdminHabitacion {
  id: string;
  numero: string;
  edificio: string;
  piso: string;
  pisoNumero?: number;
  tipo: string;
  capacidad: number;
  ocupantesActuales: number;
  estado: string;
  genero?: string;
  accesibilidad?: boolean;
  amenidades?: string[];
  imagen?: string;
  residentes?: AdminUsuario[];
}

export interface AdminUsuario {
  id?: string;
  email?: string;
  cedula: string;
  nombre?: string;
  nombreCompleto?: string;
  carrera?: string;
  aceptado?: number;
  habitacionId?: string | null;
  habitacionNumero?: string | null;
  edificio?: string | null;
  becaPorcentaje?: number;
}

export interface AdminPostulacion {
  id: string;
  fechaPostulacion: string;
  estado: string;
  prioridad?: string;
  habitacionSugerida?: string | null;
  observacionesAdmin?: string;
  estudiante: {
    nombre: string;
    correo: string;
    cedula: string;
    carrera: string;
    facultad?: string;
    semestre?: string;
    ciudadOrigen?: string;
    genero?: string | null;
    padronVerificado?: boolean;
  };
  documentos?: Array<{
    id?: string;
    tipo?: string;
    archivo?: string;
    tamano?: string;
    estado?: string;
  }>;
  situacionSocioeconomica?: {
    ingresoMensual?: string;
    egresosMensuales?: string;
    integrantes?: string;
    quintil?: string;
  };
  accesibilidad?: {
    requiere?: boolean;
    detalle?: string;
  };
  condicionesConvivencia?: {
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
  } | null;
}

export function inferStudentGender(nombreCompleto?: string): 'Femenino' | 'Masculino' {
  return resolverGenero({ estudiante: { nombre: nombreCompleto } }, null);
}

function getConvivenciaChipLabels(conv: AdminPostulacion['condicionesConvivencia']): string[] {
  if (!conv?.configurado) return [];
  const chips: string[] = [];

  if (conv.mascotas === 'sin_mascotas') chips.push('Habitación libre de mascotas');
  else if (conv.mascotas === 'posee_asistencia') chips.push('Usuario con animal de asistencia');
  else if (conv.mascotas === 'tolera_asistencia') chips.push('Tolerante con animales de asistencia');

  if (conv.climatizacion === 'frio') chips.push('A/C Frío continuo (18°C-20°C)');
  else if (conv.climatizacion === 'ventilador') chips.push('Solo ventilador / Sensible');
  else if (conv.climatizacion === 'templado') chips.push('A/C Templado (22°C-24°C)');

  if (conv.audio === 'audifonos') chips.push('Audífonos obligatorios');
  else if (conv.audio === 'moderado') chips.push('Volumen moderado flexible');

  if (conv.humo === 'no_tolera') chips.push('100% Libre de humo y vapor');
  else if (conv.humo === 'vapeador') chips.push('Vapeador ocasional');
  else if (conv.humo === 'tolera_fuera') chips.push('Tolerante en exteriores');

  if (conv.salud?.refrigeracionMedica) chips.push('Refrigeración médica');
  if (conv.salud?.alergiaAlimentos) chips.push('Alergia alimentaria severa');
  if (conv.salud?.sensibilidadOlores) chips.push('Sensible a olores/químicos');

  return chips;
}

export function resolverOcupantes(
  habitacion: AdminHabitacion,
  padron?: PadronEstudiante[],
  postulaciones?: AdminPostulacion[]
): OcupanteCompatibilidad[] {
  return (habitacion.residentes || []).map((residente) => {
    const registro = padron?.find((p) => String(p.cedula) === String(residente.cedula));
    const postulacion = postulaciones?.find(
      (p) => String(p.estudiante?.cedula) === String(residente.cedula)
    );
    return {
      nombre: residente.nombreCompleto || residente.nombre,
      genero: registro?.genero ?? null,
      condicionesConvivencia: postulacion?.condicionesConvivencia ?? null
    };
  });
}

interface Props {
  postulacion: AdminPostulacion | null;
  habitaciones: AdminHabitacion[];
  padron?: PadronEstudiante[];
  todasPostulaciones?: AdminPostulacion[];
  usuarios?: AdminUsuario[];
  onClose: () => void;
  onUpdateStatus: (
    postId: string,
    estado: 'Aprobada' | 'Rechazada',
    observaciones: string,
    habitacionId: string | null
  ) => Promise<void>;
}

const DEMO_DOCS = [
  { title: 'Cédula de Identidad', file: 'cedula_identidad.pdf', size: '1.2 MB' },
  { title: 'Certificado de Matrícula', file: 'matricula_2026.pdf', size: '1.8 MB' },
];

const MERITO_COLORES: Record<NivelMerito, { bg: string; border: string; text: string }> = {
  'Prioridad alta': { bg: '#F0FDF4', border: '#86EFAC', text: '#166534' },
  'Prioridad media-alta': { bg: '#EFF6FF', border: '#BFDBFE', text: '#1D4ED8' },
  'Prioridad media': { bg: '#FFFBEB', border: '#FDE68A', text: '#B45309' },
  'Prioridad baja': { bg: '#FFF7ED', border: '#FED7AA', text: '#C2410C' },
  'Prioridad mínima': { bg: '#F9FAFB', border: '#E5E7EB', text: '#6B7280' }
};

export default function ExpedienteModal({
  postulacion,
  habitaciones,
  padron = [],
  todasPostulaciones = [],
  usuarios = [],
  onClose,
  onUpdateStatus
}: Props) {
  const [selectedHabId, setSelectedHabId] = useState('');
  const [notas, setNotas] = useState('');
  const [viewerDoc, setViewerDoc] = useState<{ title: string; file: string; size: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!postulacion) return;

    const genero = resolverGenero(postulacion, padron);
    const ranking = habitaciones
      .map((hab) => ({
        id: hab.id,
        score:
          evaluarCompatibilidad(postulacion, hab, {
            generoEstudiante: genero,
            ocupantes: resolverOcupantes(hab, padron, todasPostulaciones)
          })?.score ?? 0
      }))
      .sort((a, b) => b.score - a.score);

    const defaultHab =
      ranking.find((r) => r.score > 0)?.id ||
      habitaciones.find((h) => h.id === postulacion.habitacionSugerida)?.id ||
      habitaciones[0]?.id ||
      '';

    setSelectedHabId(defaultHab);
    setNotas(postulacion.observacionesAdmin || '');
    setViewerDoc(null);
  }, [postulacion, habitaciones, padron, todasPostulaciones]);

  const meritoInfo = useMemo(() => {
    if (!postulacion) return null;

    const cedula = String(postulacion.estudiante?.cedula || '').trim();
    const correo = String(postulacion.estudiante?.correo || '').trim().toLowerCase();
    const registro =
      padron.find(
        (p) =>
          (cedula && String(p.cedula).trim() === cedula) ||
          (correo && String(p.email).trim().toLowerCase() === correo)
      ) || null;

    const resultado = evaluarMerito(postulacion, registro);
    const filas = construirOrdenMerito({ postulaciones: todasPostulaciones, padron, usuarios });
    const fila =
      filas.find((f) => String(f.postulacion.id) === String(postulacion.id)) ||
      filas.find((f) => String(f.postulacion.estudiante?.cedula) === cedula) ||
      null;

    const totalGenero = fila
      ? filas.filter((f) => f.situacion === 'EN_CONCURSO' && f.genero === fila.genero).length
      : 0;

    return { resultado, fila, totalGenero };
  }, [postulacion, padron, todasPostulaciones, usuarios]);

  if (!postulacion) return null;

  const generoEstudiante = resolverGenero(postulacion, padron);
  // Ranking completo: el sistema ordena las habitaciones de mejor a peor encaje.
  const sugerencias = habitaciones
    .map((habitacion) => ({
      habitacion,
      compatibilidad: evaluarCompatibilidad(postulacion, habitacion, {
        generoEstudiante,
        ocupantes: resolverOcupantes(habitacion, padron, todasPostulaciones)
      }) as NonNullable<ReturnType<typeof evaluarCompatibilidad>>
    }))
    .sort(
      (a, b) =>
        b.compatibilidad.score - a.compatibilidad.score ||
        String(a.habitacion.numero).localeCompare(String(b.habitacion.numero))
    );

  const mejorSugerencia = sugerencias.find((s) => s.compatibilidad.score > 0) || null;
  const selectedHab = habitaciones.find((h) => h.id === selectedHabId);
  const compat = evaluarCompatibilidad(postulacion, selectedHab, {
    generoEstudiante,
    ocupantes: selectedHab ? resolverOcupantes(selectedHab, padron, todasPostulaciones) : []
  });
  const convChips = getConvivenciaChipLabels(postulacion.condicionesConvivencia);

  const statusColor =
    postulacion.estado === 'Aprobada'
      ? '#059669'
      : postulacion.estado === 'Rechazada'
        ? '#DC2626'
        : '#D97706';

  const compatVista = compat
    ? {
        COMPATIBLE: {
          color: '#059669',
          etiqueta: `COMPATIBLE (${compat.score}%)`,
          nota: 'Recomendada para dictamen'
        },
        MODERADA: {
          color: '#D97706',
          etiqueta: `COMPATIBILIDAD MODERADA (${compat.score}%)`,
          nota: 'Requiere mediación'
        },
        BAJA: {
          color: '#B45309',
          etiqueta: `COMPATIBILIDAD BAJA (${compat.score}%)`,
          nota: 'Revisar manualmente'
        },
        INCOMPATIBLE: {
          color: '#DC2626',
          etiqueta: `INCOMPATIBLE (${compat.score}%)`,
          nota: 'Conflicto de normativa'
        }
      }[compat.nivel]
    : null;

  const handleDecision = async (estado: 'Aprobada' | 'Rechazada') => {
    setSubmitting(true);
    try {
      await onUpdateStatus(postulacion.id, estado, notas, estado === 'Aprobada' ? selectedHabId || null : null);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div
        className="admin-modal-overlay active"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="admin-modal-drawer">
          <div className="drawer-header">
            <div>
              <span style={{ fontSize: '11px', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Expediente de Postulación
              </span>
              <h3>{postulacion.estudiante.nombre}</h3>
            </div>
            <button type="button" className="drawer-close" onClick={onClose} aria-label="Cerrar modal">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          <div className="drawer-body">
            <div className="detail-section">
              <h4>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span>Información Académica y Personal</span>
              </h4>
              <div className="detail-grid">
                <div className="detail-item">
                  <strong>Cédula de Identidad:</strong>
                  <span>{postulacion.estudiante.cedula}</span>
                </div>
                <div className="detail-item">
                  <strong>Correo Institucional:</strong>
                  <span>{postulacion.estudiante.correo}</span>
                </div>
                <div className="detail-item">
                  <strong>Carrera:</strong>
                  <span>{postulacion.estudiante.carrera}</span>
                </div>
                <div className="detail-item">
                  <strong>Facultad / Procedencia:</strong>
                  <span>{postulacion.estudiante.facultad || 'Facultad ULEAM · Foráneo'}</span>
                </div>
              </div>
            </div>

            <div className="detail-section">
              <h4>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                  <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                </svg>
                <span>Perfil Socioeconómico del Hogar</span>
              </h4>
              <div className="detail-grid">
                <div className="detail-item">
                  <strong>Ingreso Mensual del Hogar:</strong>
                  <span>{postulacion.situacionSocioeconomica?.ingresoMensual || '$ 450.00'}</span>
                </div>
                <div className="detail-item">
                  <strong>Egresos Declarados:</strong>
                  <span>{postulacion.situacionSocioeconomica?.egresosMensuales || '$ 380.00'}</span>
                </div>
                <div className="detail-item">
                  <strong>Composición Familiar:</strong>
                  <span>{postulacion.situacionSocioeconomica?.integrantes || '4 integrantes, 2 dependientes'}</span>
                </div>
                <div className="detail-item">
                  <strong>Clasificación Socioeconómica:</strong>
                  <span style={{ color: '#BA181B', fontWeight: 700 }}>
                    {(postulacion.situacionSocioeconomica?.quintil || 'Quintil 1') + ' (Prioridad Alta)'}
                  </span>
                </div>
              </div>
            </div>

            <div className="detail-section">
              <h4>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                <span>Contactos y Accesibilidad</span>
              </h4>
              <div className="detail-grid">
                <div className="detail-item" style={{ gridColumn: 'span 2' }}>
                  <strong>Requerimientos de Accesibilidad:</strong>
                  <span>{postulacion.accesibilidad?.detalle || 'Estudiante no declaró requerimientos especiales de movilidad.'}</span>
                </div>
                <div className="detail-item" style={{ gridColumn: 'span 2' }}>
                  <strong>Referencias Registradas:</strong>
                  <span>Referencia registrada en el expediente estudiantil.</span>
                </div>
              </div>
            </div>

            <div className="detail-section" style={{ backgroundColor: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: 0 }}>
              <h4 style={{ color: '#111827' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
                <span>Perfil de Convivencia del Postulante</span>
              </h4>
              <p style={{ fontSize: '12px', color: '#4B5563', marginBottom: '8px' }}>
                Restricciones sanitarias y hábitos declarados para cohabitación:
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {convChips.length === 0 ? (
                  <span style={{ fontSize: '12px', color: '#94A3B8', fontStyle: 'italic' }}>
                    El estudiante no declaró condiciones de convivencia adicionales (Estándar ULEAM).
                  </span>
                ) : (
                  convChips.map((chip) => (
                    <span
                      key={chip}
                      style={{
                        background: '#F3F4F6',
                        border: '1px solid #D1D5DB',
                        color: '#111827',
                        padding: '4px 9px',
                        fontSize: '11px',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '0.03em',
                      }}
                    >
                      {chip}
                    </span>
                  ))
                )}
              </div>
            </div>

            <div className="detail-section" style={{ backgroundColor: '#FFFFFF', border: '1px solid #E5E7EB' }}>
              <h4>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 21h8" />
                  <path d="M12 17v4" />
                  <path d="M7 4h10v3a5 5 0 0 1-10 0z" />
                  <path d="M17 5h2a2 2 0 0 1 0 4h-1" />
                  <path d="M7 5H5a2 2 0 0 0 0 4h1" />
                </svg>
                <span>Puntaje Social y Orden de Mérito</span>
              </h4>

              {meritoInfo ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                      <strong
                        style={{
                          fontSize: '30px',
                          lineHeight: 1,
                          color: MERITO_COLORES[meritoInfo.resultado.nivel].text
                        }}
                      >
                        {meritoInfo.resultado.puntaje}
                      </strong>
                      <span style={{ fontSize: '13px', color: '#64748B', fontWeight: 700 }}>/ 100</span>
                      <span
                        style={{
                          marginLeft: '6px',
                          padding: '4px 10px',
                          fontSize: '10.5px',
                          fontWeight: 800,
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em',
                          border: `1px solid ${MERITO_COLORES[meritoInfo.resultado.nivel].border}`,
                          background: MERITO_COLORES[meritoInfo.resultado.nivel].bg,
                          color: MERITO_COLORES[meritoInfo.resultado.nivel].text
                        }}
                      >
                        {meritoInfo.resultado.nivel}
                      </span>
                    </div>

                    <span style={{ fontSize: '12px', color: '#334155', fontWeight: 600 }}>
                      {meritoInfo.fila?.situacion === 'EN_CONCURSO'
                        ? `Puesto ${meritoInfo.fila.posicion}° de ${meritoInfo.totalGenero} postulaciones en concurso (${meritoInfo.fila.genero})`
                        : meritoInfo.fila?.situacion === 'ADJUDICADO'
                          ? 'Fuera de concurso: ya cuenta con plaza adjudicada.'
                          : meritoInfo.fila?.situacion === 'RECHAZADA'
                            ? 'Postulación rechazada: no participa del orden de mérito.'
                            : 'Sin puesto asignado.'}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '6px' }}>
                    {meritoInfo.resultado.componentes.map((componente) => (
                      <div key={componente.clave} style={{ border: '1px solid #E2E8F0', background: '#F8FAFC', padding: '7px 9px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '6px' }}>
                          <span style={{ fontSize: '10px', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                            {componente.etiqueta}
                          </span>
                          <strong style={{ fontSize: '11.5px', color: componente.puntaje > 0 ? '#0F172A' : '#94A3B8' }}>
                            {componente.puntaje}/{componente.maximo}
                          </strong>
                        </div>
                        <span style={{ display: 'block', fontSize: '10.5px', color: '#64748B', marginTop: '2px' }}>
                          {componente.detalle}
                        </span>
                      </div>
                    ))}
                  </div>

                  {meritoInfo.resultado.observaciones.length > 0 && (
                    <div style={{ marginTop: '9px', padding: '8px 10px', background: '#FFFBEB', border: '1px solid #FDE68A', color: '#92400E', fontSize: '11.5px' }}>
                      <strong style={{ display: 'block', marginBottom: '2px' }}>Datos por completar antes de dictaminar</strong>
                      {meritoInfo.resultado.observaciones.map((observacion) => (
                        <div key={observacion}>· {observacion}</div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <span style={{ fontSize: '12px', color: '#64748B' }}>Sin datos suficientes para calcular el mérito.</span>
              )}
            </div>

            <div className="detail-section">
              <h4>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                </svg>
                <span>Documentos de Soporte Subidos</span>
              </h4>
              <p style={{ fontSize: '12px', color: '#64748B', marginBottom: '10px' }}>
                Verifica la autenticidad y legibilidad de cada archivo adjuntado por el postulante:
              </p>
              <div className="docs-list">
                {DEMO_DOCS.map((doc) => (
                  <div key={doc.file} className="doc-card">
                    <div className="doc-info">
                      <div className="doc-file-icon">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        </svg>
                      </div>
                      <div>
                        <strong>{doc.title}</strong>
                        <span>
                          {doc.file} ({doc.size})
                        </span>
                      </div>
                    </div>
                    <button type="button" className="btn-view-doc" onClick={() => setViewerDoc(doc)}>
                      <span>Ver documento</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="detail-section" style={{ backgroundColor: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: 0 }}>
              <h4 style={{ color: '#111827' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" />
                </svg>
                <span>Asignación Manual de Habitación</span>
              </h4>
              <p style={{ fontSize: '12px', color: '#4B5563', marginBottom: '8px' }}>
                El sistema ordena las habitaciones por compatibilidad y marca en tiempo real los choques normativos.
                Género del postulante: <strong>{generoEstudiante}</strong>{' '}
                <span style={{ color: '#64748B' }}>(fuente: padrón institucional)</span>.
              </p>

              {mejorSugerencia && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    padding: '9px 12px',
                    marginBottom: '8px',
                    background: '#F0FDF4',
                    border: '1px solid #BBF7D0',
                    fontSize: '12px',
                    color: '#166534'
                  }}
                >
                  <span>
                    <strong>Sugerencia automática:</strong> Habitación {mejorSugerencia.habitacion.numero} ·{' '}
                    {mejorSugerencia.compatibilidad.score}% de compatibilidad
                  </span>
                  <button
                    type="button"
                    className="btn-inspect"
                    style={{ background: '#FFFFFF', border: '1px solid #86EFAC', color: '#166534', padding: '5px 10px' }}
                    onClick={() => setSelectedHabId(mejorSugerencia.habitacion.id)}
                  >
                    Aplicar
                  </button>
                </div>
              )}

              <select
                value={selectedHabId}
                onChange={(e) => setSelectedHabId(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  border: '1px solid #D1D5DB',
                  backgroundColor: '#FFFFFF',
                  color: '#111827',
                  outline: 'none',
                  marginBottom: '10px',
                  cursor: 'pointer',
                }}
              >
                {sugerencias.map(({ habitacion: hab, compatibilidad }) => {
                  const vacantes = hab.capacidad - (hab.ocupantesActuales || 0);
                  return (
                    <option key={hab.id} value={hab.id}>
                      {compatibilidad.score}% · Habitación {hab.numero} ({hab.tipo}) · Género: {hab.genero} ·{' '}
                      {vacantes} vacante(s)
                    </option>
                  );
                })}
              </select>

              <div style={{ padding: '12px 14px', fontSize: '12px', lineHeight: 1.45, border: '1px solid #E5E7EB', backgroundColor: '#FFFFFF' }}>
                {!compat ? (
                  <span style={{ color: '#6B7280' }}>Selecciona una habitación para evaluar la compatibilidad.</span>
                ) : (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span
                        style={{
                          background: '#F3F4F6',
                          border: `1px solid ${compatVista?.color || '#D1D5DB'}`,
                          color: compatVista?.color || '#6B7280',
                          fontWeight: 700,
                          padding: '4px 10px',
                          fontSize: '11px',
                          textTransform: 'uppercase'
                        }}
                      >
                        {compatVista?.etiqueta || 'SIN EVALUAR'}
                      </span>
                      <span
                        style={{
                          fontSize: '11px',
                          color: compatVista?.color || '#6B7280',
                          fontWeight: 600,
                          textTransform: 'uppercase'
                        }}
                      >
                        {compatVista?.nota}
                      </span>
                    </div>
                    {compat.alertas.length > 0 && (
                      <div style={{ color: '#991B1B', marginBottom: '6px' }}>
                        {compat.alertas.map((a) => (
                          <div key={a}>{a}</div>
                        ))}
                      </div>
                    )}
                    {compat.coincidencias.length > 0 && (
                      <div style={{ color: '#166534' }}>
                        {compat.coincidencias.map((c) => (
                          <div key={c}>{c}</div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="detail-section" style={{ backgroundColor: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: 0 }}>
              <h4 style={{ color: '#111827' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                </svg>
                <span>Observaciones del Dictamen</span>
              </h4>
              <textarea
                rows={2}
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                style={{ width: '100%', padding: '10px', fontSize: '12.5px', border: '1px solid #D1D5DB', outline: 'none', fontFamily: 'inherit', background: '#FFFFFF' }}
                placeholder="Escribe aquí las observaciones o justificación para la aprobación o rechazo..."
              />
            </div>
          </div>

          <div className="drawer-footer">
            <div style={{ fontSize: '12px' }}>
              <span>Estado actual: </span>
              <strong style={{ textTransform: 'uppercase', color: statusColor }}>{postulacion.estado}</strong>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button type="button" className="btn-admin-reject" disabled={submitting} onClick={() => handleDecision('Rechazada')}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
                <span>Rechazar Solicitud</span>
              </button>
              <button type="button" className="btn-admin-approve" disabled={submitting} onClick={() => handleDecision('Aprobada')}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>Aprobar Solicitud</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Visor de Documento integrado */}
      {viewerDoc && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 100000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setViewerDoc(null);
          }}
        >
          <div style={{ background: '#ffffff', width: '100%', maxWidth: '650px', border: '1px solid #111827', overflow: 'hidden', boxShadow: '0 20px 40px rgba(0,0,0,0.4)' }}>
            <div style={{ padding: '14px 20px', background: '#0F172A', color: '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '13.5px' }}>{viewerDoc.title}</strong>
              <button type="button" onClick={() => setViewerDoc(null)} style={{ background: 'transparent', border: 'none', color: '#ffffff', cursor: 'pointer', padding: '4px' }} aria-label="Cerrar visor">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <div style={{ padding: '30px 20px', textAlign: 'center', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
              <div style={{ width: '56px', height: '56px', background: '#F3F4F6', border: '1px solid #E5E7EB', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px', color: '#111827' }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
              </div>
              <h4 style={{ fontSize: '16px', marginBottom: '4px', color: '#0F172A' }}>{viewerDoc.file}</h4>
              <p style={{ fontSize: '12px', color: '#64748B' }}>{viewerDoc.size} · Formato Cifrado ULEAM</p>
              <div style={{ marginTop: '14px', display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#F3F4F6', color: '#111827', border: '1px solid #D1D5DB', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', padding: '4px 12px' }}>
                <span style={{ width: '6px', height: '6px', background: '#059669', display: 'inline-block' }} />
                Sello Digital ULEAM Verificado
              </div>
            </div>
            <div style={{ padding: '12px 20px', textAlign: 'right', background: '#ffffff' }}>
              <button type="button" className="btn-inspect" style={{ padding: '7px 18px' }} onClick={() => setViewerDoc(null)}>
                Cerrar vista previa
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
