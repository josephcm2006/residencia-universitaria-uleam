import React, { useEffect, useMemo, useState } from 'react';
import '@styles/components/incidencias-panel.css';

export type EstadoIncidencia = 'Pendiente' | 'En Proceso' | 'Resuelta';

export interface AdminIncidencia {
  id: string;
  estudianteCedula?: string;
  estudianteNombre?: string;
  estudianteCorreo?: string;
  habitacionId?: string;
  habitacion?: string;
  categoria?: string;
  urgencia?: string;
  asunto?: string;
  descripcion?: string;
  evidencias?: Array<string | { nombre?: string; tipo?: string }>;
  fechaReporte?: string;
  estado?: EstadoIncidencia | string;
  respuestaAdmin?: string;
  fechaActualizacion?: string;
  fechaResolucion?: string;
  atendidoPor?: string;
}

interface Props {
  incidencias: AdminIncidencia[];
  onUpdateStatus: (
    id: string,
    estado: EstadoIncidencia,
    respuestaAdmin: string
  ) => Promise<boolean>;
  onIncidenciasChange: (incidencias: AdminIncidencia[]) => void;
}

type Filtro = 'todas' | EstadoIncidencia;

const ESTADOS: EstadoIncidencia[] = ['Pendiente', 'En Proceso', 'Resuelta'];

const ETIQUETA_URGENCIA: Record<string, string> = {
  Baja: 'baja',
  Media: 'media',
  Alta: 'alta',
  Urgente: 'urgente'
};

function nombreEvidencia(evidencia: string | { nombre?: string }): string {
  return typeof evidencia === 'string' ? evidencia : evidencia?.nombre || 'Evidencia';
}

function claseEstado(estado?: string): string {
  if (estado === 'Resuelta') return 'resuelta';
  if (estado === 'En Proceso') return 'en-proceso';
  return 'pendiente';
}

export default function IncidenciasPanel({
  incidencias,
  onUpdateStatus,
  onIncidenciasChange
}: Props) {
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [busqueda, setBusqueda] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [estadoForm, setEstadoForm] = useState<EstadoIncidencia>('Pendiente');
  const [respuestaForm, setRespuestaForm] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [refrescando, setRefrescando] = useState(false);
  const [ultimaActualizacion, setUltimaActualizacion] = useState<string | null>(null);
  const [errorModal, setErrorModal] = useState<string | null>(null);

  const actualizar = async (silencioso = false) => {
    if (!silencioso) setRefrescando(true);
    try {
      const respuesta = await fetch('/api/incidencias/list', {
        headers: { Accept: 'application/json' }
      });
      if (!respuesta.ok) return;
      const data = await respuesta.json();
      if (data.success && Array.isArray(data.incidencias)) {
        onIncidenciasChange(data.incidencias);
        setUltimaActualizacion(
          new Date().toLocaleTimeString('es-EC', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
          })
        );
      }
    } catch {
      // Si falla la red se mantiene la última lista conocida.
    } finally {
      if (!silencioso) setRefrescando(false);
    }
  };

  // Sincroniza los reportes nuevos mientras la consola permanece abierta.
  useEffect(() => {
    const intervalo = window.setInterval(() => actualizar(true), 25000);
    return () => window.clearInterval(intervalo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const conteos = useMemo(() => {
    const base = { pendientes: 0, enProceso: 0, resueltas: 0 };
    for (const incidencia of incidencias) {
      if (incidencia.estado === 'Resuelta') base.resueltas += 1;
      else if (incidencia.estado === 'En Proceso') base.enProceso += 1;
      else base.pendientes += 1;
    }
    return base;
  }, [incidencias]);

  const filtradas = useMemo(() => {
    const q = busqueda.toLowerCase().trim();
    return incidencias.filter((incidencia) => {
      const estadoActual = incidencia.estado || 'Pendiente';
      if (filtro !== 'todas' && estadoActual !== filtro) return false;
      if (!q) return true;
      const texto = [
        incidencia.id,
        incidencia.estudianteNombre,
        incidencia.estudianteCedula,
        incidencia.habitacion,
        incidencia.categoria,
        incidencia.asunto,
        incidencia.descripcion
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return texto.includes(q);
    });
  }, [incidencias, filtro, busqueda]);

  const seleccionada = useMemo(
    () => incidencias.find((incidencia) => incidencia.id === selectedId) || null,
    [incidencias, selectedId]
  );

  const abrirDetalle = (incidencia: AdminIncidencia) => {
    setSelectedId(incidencia.id);
    setEstadoForm((incidencia.estado as EstadoIncidencia) || 'Pendiente');
    setRespuestaForm(incidencia.respuestaAdmin || '');
    setErrorModal(null);
  };

  const cerrarDetalle = () => {
    if (guardando) return;
    setSelectedId(null);
    setErrorModal(null);
  };

  const guardar = async () => {
    if (!seleccionada) return;
    setGuardando(true);
    setErrorModal(null);
    try {
      const ok = await onUpdateStatus(seleccionada.id, estadoForm, respuestaForm.trim());
      if (ok) {
        setSelectedId(null);
      } else {
        setErrorModal('No fue posible guardar los cambios. Intenta nuevamente.');
      }
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-info">
            <span>Total reportados</span>
            <h2>{incidencias.length}</h2>
          </div>
          <div className="kpi-icon blue">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-info">
            <span>Pendientes</span>
            <h2>{conteos.pendientes}</h2>
          </div>
          <div className="kpi-icon yellow">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-info">
            <span>En proceso</span>
            <h2>{conteos.enProceso}</h2>
          </div>
          <div className="kpi-icon blue">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" />
            </svg>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-info">
            <span>Resueltas</span>
            <h2>{conteos.resueltas}</h2>
          </div>
          <div className="kpi-icon green">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
        </div>
      </div>

      <div className="inc-toolbar">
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
            placeholder="Buscar por ticket, estudiante, habitación o asunto..."
            value={busqueda}
            onChange={(event) => setBusqueda(event.target.value)}
          />
        </div>

        <div className="inc-filters">
          {(
            [
              ['todas', `Todas (${incidencias.length})`],
              ['Pendiente', `Pendientes (${conteos.pendientes})`],
              ['En Proceso', `En proceso (${conteos.enProceso})`],
              ['Resuelta', `Resueltas (${conteos.resueltas})`]
            ] as Array<[Filtro, string]>
          ).map(([clave, etiqueta]) => (
            <button
              key={clave}
              type="button"
              className={`inc-filter-btn ${filtro === clave ? 'active' : ''}`}
              onClick={() => setFiltro(clave)}
            >
              {etiqueta}
            </button>
          ))}
        </div>

        <div className="inc-refresh">
          <button
            type="button"
            className="inc-refresh-btn"
            onClick={() => actualizar()}
            disabled={refrescando}
          >
            {refrescando ? 'Actualizando...' : 'Actualizar'}
          </button>
          {ultimaActualizacion && (
            <span className="inc-refresh-meta">Actualizado {ultimaActualizacion}</span>
          )}
        </div>
      </div>

      {filtradas.length === 0 ? (
        <div className="inc-empty">
          <strong>No hay incidencias para mostrar</strong>
          <p>
            Los reportes de mantenimiento enviados por los estudiantes aparecerán aquí en cuanto
            sean registrados.
          </p>
        </div>
      ) : (
        <div className="table-card">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ticket</th>
                <th>Estudiante</th>
                <th>Habitación</th>
                <th>Categoría</th>
                <th>Urgencia</th>
                <th>Reportado</th>
                <th>Estado</th>
                <th style={{ textAlign: 'right' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtradas.map((incidencia) => (
                <tr key={incidencia.id}>
                  <td>
                    <span className="inc-ticket">{incidencia.id}</span>
                  </td>
                  <td>
                    <strong style={{ display: 'block', fontSize: '13px', color: '#111827' }}>
                      {incidencia.estudianteNombre || 'Estudiante'}
                    </strong>
                    <span style={{ fontSize: '11.5px', color: '#6B7280' }}>
                      C.I: {incidencia.estudianteCedula || '—'}
                    </span>
                  </td>
                  <td style={{ fontSize: '12.5px', color: '#374151' }}>
                    {incidencia.habitacion || '—'}
                  </td>
                  <td style={{ fontSize: '12.5px', color: '#374151' }}>
                    {incidencia.categoria || '—'}
                  </td>
                  <td>
                    <span className={`inc-urg ${ETIQUETA_URGENCIA[incidencia.urgencia || ''] || 'media'}`}>
                      {incidencia.urgencia || 'Media'}
                    </span>
                  </td>
                  <td style={{ fontSize: '12px', color: '#6B7280' }}>
                    {incidencia.fechaReporte || '—'}
                  </td>
                  <td>
                    <span className={`inc-badge ${claseEstado(incidencia.estado)}`}>
                      <span className="inc-badge-dot" />
                      {incidencia.estado || 'Pendiente'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      className="inc-manage-btn"
                      onClick={() => abrirDetalle(incidencia)}
                    >
                      Gestionar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {seleccionada && (
        <div
          className="admin-modal-overlay active"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(5px)',
            zIndex: 999999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) cerrarDetalle();
          }}
        >
          <div className="inc-modal-card">
            <header className="inc-modal-header">
              <div>
                <span className="inc-modal-kicker">
                  {seleccionada.categoria || 'Incidencia'} · {seleccionada.id}
                </span>
                <h3>{seleccionada.asunto || 'Reporte de mantenimiento'}</h3>
                <p>
                  {seleccionada.habitacion || 'Habitación no indicada'} · Reportado el{' '}
                  {seleccionada.fechaReporte || '—'}
                </p>
              </div>
              <button type="button" className="inc-modal-close" onClick={cerrarDetalle}>
                ✕
              </button>
            </header>

            <div className="inc-modal-body">
              <div className="inc-detail-grid">
                <div>
                  <span>Estudiante</span>
                  <strong>{seleccionada.estudianteNombre || 'Estudiante'}</strong>
                </div>
                <div>
                  <span>Cédula</span>
                  <strong>{seleccionada.estudianteCedula || '—'}</strong>
                </div>
                <div>
                  <span>Correo</span>
                  <strong style={{ fontSize: '12px' }}>
                    {seleccionada.estudianteCorreo || '—'}
                  </strong>
                </div>
                <div>
                  <span>Urgencia</span>
                  <strong>{seleccionada.urgencia || 'Media'}</strong>
                </div>
              </div>

              <div className="inc-detail-block">
                <span className="inc-detail-label">Descripción del reporte</span>
                <p>{seleccionada.descripcion || 'Sin descripción registrada.'}</p>
              </div>

              {Array.isArray(seleccionada.evidencias) && seleccionada.evidencias.length > 0 && (
                <div className="inc-detail-block">
                  <span className="inc-detail-label">Evidencias adjuntas</span>
                  <div className="inc-evidencias">
                    {seleccionada.evidencias.map((evidencia, indice) => (
                      <span key={`${seleccionada.id}-ev-${indice}`}>
                        📎 {nombreEvidencia(evidencia)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="inc-admin-form">
                <div className="inc-form-head">
                  <strong>Resolución administrativa</strong>
                  <span className={`inc-badge ${claseEstado(seleccionada.estado)}`}>
                    <span className="inc-badge-dot" />
                    {seleccionada.estado || 'Pendiente'}
                  </span>
                </div>

                <p className="inc-form-hint">
                  El estado y el dictamen que guardes se mostrarán de inmediato en el panel del
                  estudiante y en su historial de incidencias.
                </p>

                <div className="inc-status-options">
                  {ESTADOS.map((estado) => (
                    <button
                      key={estado}
                      type="button"
                      className={`inc-status-option ${claseEstado(estado)} ${
                        estadoForm === estado ? 'selected' : ''
                      }`}
                      onClick={() => setEstadoForm(estado)}
                    >
                      {estado}
                    </button>
                  ))}
                </div>

                <label className="inc-form-label" htmlFor="inc-respuesta">
                  Mensaje para el estudiante
                </label>
                <textarea
                  id="inc-respuesta"
                  className="inc-textarea"
                  rows={4}
                  value={respuestaForm}
                  onChange={(event) => setRespuestaForm(event.target.value)}
                  placeholder="Describe la atención realizada o el siguiente paso del reporte..."
                />

                {errorModal && <div className="inc-form-error">{errorModal}</div>}

                {seleccionada.fechaActualizacion && (
                  <span className="inc-form-meta">
                    Última actualización: {seleccionada.fechaActualizacion}
                    {seleccionada.atendidoPor ? ` · ${seleccionada.atendidoPor}` : ''}
                  </span>
                )}
              </div>
            </div>

            <footer className="inc-modal-footer">
              <button type="button" className="inc-btn-ghost" onClick={cerrarDetalle} disabled={guardando}>
                Cancelar
              </button>
              <button type="button" className="inc-btn-primary" onClick={guardar} disabled={guardando}>
                {guardando ? 'Guardando...' : 'Guardar y notificar al estudiante'}
              </button>
            </footer>
          </div>
        </div>
      )}
    </>
  );
}
