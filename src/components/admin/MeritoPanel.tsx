import React, { useMemo, useState } from 'react';
import {
  PESOS_MERITO,
  resumenMerito,
  type FilaMerito,
  type NivelMerito,
  type SituacionMerito
} from '@lib/shared/merito';
import type { AdminHabitacion } from './ExpedienteModal';

interface Props {
  filas: FilaMerito[];
  habitaciones: AdminHabitacion[];
  onOpenExpediente: (postulacionId: string) => void;
}

type VistaMerito = 'concurso' | 'todos';

const COLORES_NIVEL: Record<NivelMerito, { bg: string; border: string; text: string }> = {
  'Prioridad alta': { bg: '#F0FDF4', border: '#86EFAC', text: '#166534' },
  'Prioridad media-alta': { bg: '#EFF6FF', border: '#BFDBFE', text: '#1D4ED8' },
  'Prioridad media': { bg: '#FFFBEB', border: '#FDE68A', text: '#B45309' },
  'Prioridad baja': { bg: '#FFF7ED', border: '#FED7AA', text: '#C2410C' },
  'Prioridad mínima': { bg: '#F9FAFB', border: '#E5E7EB', text: '#6B7280' }
};

const COLORES_SITUACION: Record<SituacionMerito, { bg: string; border: string; text: string; label: string }> = {
  EN_CONCURSO: { bg: '#EFF6FF', border: '#BFDBFE', text: '#1D4ED8', label: 'En concurso' },
  ADJUDICADO: { bg: '#F0FDF4', border: '#86EFAC', text: '#166534', label: 'Adjudicado' },
  RECHAZADA: { bg: '#FEF2F2', border: '#FECACA', text: '#B91C1C', label: 'Rechazada' }
};

const chip: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '4px 9px',
  fontSize: '10.5px',
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  border: '1px solid'
};

const fmtMoneda = (valor: number | null) =>
  valor == null ? '—' : `$${valor.toLocaleString('es-EC', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function ChipNivel({ nivel }: { nivel: NivelMerito }) {
  const color = COLORES_NIVEL[nivel];
  return (
    <span style={{ ...chip, background: color.bg, borderColor: color.border, color: color.text }}>
      {nivel.replace('Prioridad ', '').toUpperCase()}
    </span>
  );
}

function BarraPuntaje({ puntaje }: { puntaje: number }) {
  const color = puntaje >= 80 ? '#059669' : puntaje >= 60 ? '#2563EB' : puntaje >= 40 ? '#D97706' : '#DC2626';
  return (
    <div style={{ marginTop: '5px', width: '100%', maxWidth: '120px', height: '5px', background: '#E5E7EB' }}>
      <div style={{ width: `${Math.max(2, puntaje)}%`, height: '100%', background: color }} />
    </div>
  );
}

export default function MeritoPanel({ filas, habitaciones, onOpenExpediente }: Props) {
  const [vista, setVista] = useState<VistaMerito>('concurso');
  const [genero, setGenero] = useState<'todos' | 'Femenino' | 'Masculino'>('todos');
  const [busqueda, setBusqueda] = useState('');
  const [detalleId, setDetalleId] = useState<string | null>(null);

  const resumen = useMemo(() => resumenMerito(filas), [filas]);

  const totalPorGenero = useMemo(() => {
    const acumulado: Record<string, number> = {};
    filas
      .filter((fila) => fila.situacion === 'EN_CONCURSO')
      .forEach((fila) => {
        acumulado[fila.genero] = (acumulado[fila.genero] || 0) + 1;
      });
    return acumulado;
  }, [filas]);

  const camasLibres = useMemo(
    () => habitaciones.reduce((total, hab) => total + Math.max(0, hab.capacidad - (hab.ocupantesActuales || 0)), 0),
    [habitaciones]
  );

  const visibles = useMemo(() => {
    const q = busqueda.toLowerCase().trim();
    return filas.filter((fila) => {
      if (vista === 'concurso' && fila.situacion !== 'EN_CONCURSO') return false;
      if (genero !== 'todos' && fila.genero !== genero) return false;
      if (!q) return true;
      const texto = `${fila.postulacion.estudiante?.nombre || ''} ${fila.postulacion.estudiante?.cedula || ''} ${fila.postulacion.estudiante?.carrera || ''}`;
      return texto.toLowerCase().includes(q);
    });
  }, [filas, vista, genero, busqueda]);

  const podio = useMemo(
    () => filas.filter((fila) => fila.situacion === 'EN_CONCURSO').slice(0, 3),
    [filas]
  );

  return (
    <main className="admin-content-view">
      <div className="view-header">
        <div>
          <h1>Orden de Mérito y Puntaje Social</h1>
          <p>
            Prioriza las solicitudes con criterios verificables de vulnerabilidad socioeconómica, atención prioritaria,
            lejanía y trayectoria académica. El puntaje ordena la revisión; la adjudicación final sigue siendo del
            coordinador.
          </p>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-info">
            <span>En concurso</span>
            <h2>{resumen.enConcurso}</h2>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-info">
            <span>Puntaje promedio</span>
            <h2>{resumen.promedio}</h2>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-info">
            <span>Prioridad alta</span>
            <h2>{resumen.prioridadAlta}</h2>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-info">
            <span>Camas libres</span>
            <h2>{camasLibres}</h2>
          </div>
        </div>
      </div>

      {podio.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${podio.length}, minmax(0, 1fr))`,
            gap: '12px',
            marginBottom: '18px'
          }}
        >
          {podio.map((fila, indice) => {
            const color = COLORES_NIVEL[fila.resultado.nivel];
            return (
              <div
                key={`${fila.postulacion.id}-podio`}
                style={{
                  background: '#FFFFFF',
                  border: indice === 0 ? `2px solid ${color.border}` : '1px solid #E5E7EB',
                  padding: '14px 16px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <span style={{ fontSize: '10.5px', fontWeight: 800, color: indice === 0 ? color.text : '#64748B', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    {indice === 0 ? '★ Primer lugar' : `Lugar ${indice + 1}`}
                  </span>
                  <strong style={{ fontSize: '18px', color: color.text }}>{fila.resultado.puntaje}</strong>
                </div>
                <strong style={{ display: 'block', fontSize: '13px', color: '#0F172A', lineHeight: 1.3 }}>
                  {fila.postulacion.estudiante?.nombre}
                </strong>
                <span style={{ display: 'block', fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>
                  {fila.postulacion.estudiante?.carrera}
                </span>
                <span style={{ display: 'block', fontSize: '11px', color: '#475569', marginTop: '6px' }}>
                  {fila.genero} · {fila.resultado.quintil ? `Quintil ${fila.resultado.quintil}` : 'Sin quintil'} ·{' '}
                  {fmtMoneda(fila.resultado.perCapita)} per cápita
                </span>
                <BarraPuntaje puntaje={fila.resultado.puntaje} />
              </div>
            );
          })}
        </div>
      )}

      <div className="filters-bar">
        <div className="search-input-wrapper">
          <span className="search-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </span>
          <input
            type="text"
            className="search-input"
            placeholder="Buscar por nombre, cédula o carrera..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>

        <div className="filter-tags">
          <button
            type="button"
            className={`filter-btn ${vista === 'concurso' ? 'active' : ''}`}
            onClick={() => setVista('concurso')}
          >
            En concurso ({resumen.enConcurso})
          </button>
          <button
            type="button"
            className={`filter-btn ${vista === 'todos' ? 'active' : ''}`}
            onClick={() => setVista('todos')}
          >
            Todos ({resumen.total})
          </button>
          <select
            value={genero}
            onChange={(e) => setGenero(e.target.value as 'todos' | 'Femenino' | 'Masculino')}
            style={{
              padding: '8px 10px',
              fontSize: '11.5px',
              fontWeight: 600,
              border: '1px solid #D1D5DB',
              background: '#FFFFFF',
              color: '#111827',
              outline: 'none'
            }}
          >
            <option value="todos">Todos los géneros</option>
            <option value="Femenino">Femenino</option>
            <option value="Masculino">Masculino</option>
          </select>
        </div>
      </div>

      <div className="table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: '70px' }}>Puesto</th>
              <th>Estudiante</th>
              <th>Género</th>
              <th>Puntaje social</th>
              <th>Perfil socioeconómico</th>
              <th>Atención prioritaria</th>
              <th>Situación</th>
              <th style={{ textAlign: 'right' }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {visibles.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '50px 20px', color: '#64748B' }}>
                  <strong style={{ fontSize: '15px', color: '#1E293B', display: 'block', marginBottom: '6px' }}>
                    No hay postulaciones que coincidan
                  </strong>
                  <span style={{ fontSize: '12.5px' }}>
                    Ajusta los filtros o espera nuevas solicitudes de la convocatoria.
                  </span>
                </td>
              </tr>
            ) : (
              visibles.map((fila) => {
                const id = fila.postulacion.id || '';
                const colorNivel = COLORES_NIVEL[fila.resultado.nivel];
                const colorSituacion = COLORES_SITUACION[fila.situacion];
                const totalGenero = totalPorGenero[fila.genero] || 0;
                const prioritaria = fila.resultado.componentes.find((c) => c.clave === 'grupoPrioritario');

                return (
                  <React.Fragment key={id || `${fila.postulacion.estudiante?.cedula}-fila`}>
                    <tr style={fila.situacion === 'RECHAZADA' ? { opacity: 0.65 } : undefined}>
                      <td>
                        {fila.posicion ? (
                          <>
                            <strong style={{ fontSize: '17px', color: '#0F172A' }}>#{fila.posicion}</strong>
                            <span style={{ display: 'block', fontSize: '10.5px', color: '#64748B', marginTop: '2px' }}>
                              {fila.posicionGenero}° de {totalGenero} {fila.genero}
                            </span>
                          </>
                        ) : (
                          <span style={{ fontSize: '12px', color: '#94A3B8' }}>—</span>
                        )}
                      </td>
                      <td>
                        <div className="student-meta">
                          <strong>{fila.postulacion.estudiante?.nombre}</strong>
                          <span>{fila.postulacion.estudiante?.correo}</span>
                        </div>
                        <span style={{ display: 'block', fontSize: '11px', color: '#94A3B8', marginTop: '2px' }}>
                          C.I: {fila.postulacion.estudiante?.cedula} · {fila.postulacion.estudiante?.carrera}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>{fila.genero}</span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <strong style={{ fontSize: '19px', color: colorNivel.text }}>{fila.resultado.puntaje}</strong>
                          <div>
                            <ChipNivel nivel={fila.resultado.nivel} />
                          </div>
                        </div>
                        <BarraPuntaje puntaje={fila.resultado.puntaje} />
                      </td>
                      <td>
                        <span style={{ display: 'block', fontSize: '12px', color: '#334155', fontWeight: 600 }}>
                          {fila.resultado.perCapita != null ? `${fmtMoneda(fila.resultado.perCapita)} per cápita` : 'Ingreso no declarado'}
                        </span>
                        <span style={{ display: 'block', fontSize: '11px', color: '#64748B' }}>
                          {fila.resultado.quintil ? `Quintil ${fila.resultado.quintil}` : 'Sin quintil'} ·{' '}
                          {fila.resultado.componentes.find((c) => c.clave === 'expediente')?.detalle}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontSize: '12px', color: prioritaria && prioritaria.puntaje > 0 ? '#92400E' : '#64748B' }}>
                          {prioritaria?.puntaje ? prioritaria.detalle : 'Sin condición prioritaria'}
                        </span>
                      </td>
                      <td>
                        <span style={{ ...chip, background: colorSituacion.bg, borderColor: colorSituacion.border, color: colorSituacion.text }}>
                          <span
                            style={{
                              width: '5px',
                              height: '5px',
                              background: colorSituacion.text,
                              display: 'inline-block'
                            }}
                          />
                          {colorSituacion.label}
                        </span>
                        <span style={{ display: 'block', fontSize: '10.5px', color: '#94A3B8', marginTop: '3px' }}>
                          {fila.postulacion.estado || 'Sin estado'} · {fila.postulacion.fechaPostulacion || 'sin fecha'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="action-buttons" style={{ justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn-inspect"
                            onClick={() => setDetalleId(detalleId === id ? null : id)}
                          >
                            {detalleId === id ? 'Ocultar' : 'Desglose'}
                          </button>
                          <button type="button" className="btn-inspect" onClick={() => onOpenExpediente(id)}>
                            Expediente
                          </button>
                        </div>
                      </td>
                    </tr>

                    {detalleId === id && (
                      <tr>
                        <td colSpan={8} style={{ background: '#F8FAFC', padding: '16px 18px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                            <strong style={{ fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#475569' }}>
                              Desglose del puntaje · {fila.postulacion.estudiante?.nombre}
                            </strong>
                            <span style={{ fontSize: '12px', fontWeight: 700, color: colorNivel.text }}>
                              Total {fila.resultado.puntaje}/100
                            </span>
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '8px' }}>
                            {fila.resultado.componentes.map((componente) => (
                              <div
                                key={componente.clave}
                                style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', padding: '9px 11px' }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
                                  <span style={{ fontSize: '10.5px', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                    {componente.etiqueta}
                                  </span>
                                  <strong style={{ fontSize: '12.5px', color: componente.puntaje > 0 ? '#0F172A' : '#94A3B8' }}>
                                    {componente.puntaje}/{componente.maximo}
                                  </strong>
                                </div>
                                <span style={{ display: 'block', fontSize: '11px', color: '#64748B', marginTop: '3px' }}>
                                  {componente.detalle}
                                </span>
                              </div>
                            ))}
                          </div>

                          {fila.resultado.observaciones.length > 0 && (
                            <div style={{ marginTop: '10px', padding: '9px 11px', background: '#FFFBEB', border: '1px solid #FDE68A', color: '#92400E', fontSize: '11.5px' }}>
                              <strong style={{ display: 'block', marginBottom: '3px' }}>Datos por completar</strong>
                              {fila.resultado.observaciones.map((observacion) => (
                                <div key={observacion}>· {observacion}</div>
                              ))}
                            </div>
                          )}

                          <button
                            type="button"
                            className="btn-admin-approve"
                            style={{ marginTop: '12px', padding: '8px 16px' }}
                            onClick={() => onOpenExpediente(id)}
                          >
                            Abrir expediente y evaluar habitación
                          </button>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <details
        style={{
          marginTop: '16px',
          background: '#FFFFFF',
          border: '1px solid #E5E7EB',
          padding: '14px 16px'
        }}
      >
        <summary style={{ cursor: 'pointer', fontSize: '12.5px', fontWeight: 800, color: '#0F172A' }}>
          Ver rúbrica oficial del puntaje social (100 puntos)
        </summary>
        <p style={{ fontSize: '12px', color: '#64748B', margin: '10px 0' }}>
          Los datos se toman del expediente y del padrón. Si falta información, el componente suma 0 y se marca como
          dato por completar; nunca se inventan valores.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '8px' }}>
          {PESOS_MERITO.map((peso) => (
            <div key={peso.clave} style={{ border: '1px solid #E2E8F0', padding: '9px 11px', background: '#F8FAFC' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                <strong style={{ fontSize: '12px', color: '#0F172A' }}>{peso.etiqueta}</strong>
                <span style={{ fontSize: '12px', fontWeight: 800, color: '#1D4ED8' }}>{peso.maximo} pts</span>
              </div>
              <span style={{ display: 'block', fontSize: '11px', color: '#64748B', marginTop: '3px' }}>
                {peso.criterio}
              </span>
            </div>
          ))}
        </div>
        <p style={{ fontSize: '11.5px', color: '#64748B', margin: '10px 0 0' }}>
          Desempate: mayor puntaje → menor ingreso per cápita → postulación más antigua → orden alfabético. El ranking
          por género se calcula por separado porque las habitaciones son segregadas por normativa.
        </p>
      </details>
    </main>
  );
}
