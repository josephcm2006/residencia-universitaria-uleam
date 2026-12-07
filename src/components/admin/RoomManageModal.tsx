import React, { useEffect, useState } from 'react';
import {
  resolverOcupantes,
  type AdminHabitacion,
  type AdminPostulacion,
  type AdminUsuario
} from './ExpedienteModal';
import type { PadronEstudiante } from '@lib/shared/elegibilidad';
import { evaluarCompatibilidad, resolverGenero } from '@lib/shared/compatibilidad';
import { evaluarMerito } from '@lib/shared/merito';

interface Props {
  habitacion: AdminHabitacion | null;
  postulantesDisponibles: AdminUsuario[];
  padron?: PadronEstudiante[];
  postulaciones?: AdminPostulacion[];
  onClose: () => void;
  onAssignOrRelease: (habitacionId: string, cedula: string, accion: 'asignar' | 'liberar') => Promise<void>;
}

export default function RoomManageModal({
  habitacion,
  postulantesDisponibles,
  padron = [],
  postulaciones = [],
  onClose,
  onAssignOrRelease,
}: Props) {
  const [selectedCedula, setSelectedCedula] = useState('');
  const [busy, setBusy] = useState(false);

  // Requisito de negocio: solo se puede adjudicar una habitación a estudiantes
  // con una postulación real registrada. Se descarta cualquier usuario del
  // padrón que aún no haya postulado o cuya solicitud esté rechazada.
  const candidatos = habitacion
    ? postulantesDisponibles
        .flatMap((usuario) => {
          const postulacion = postulaciones.find(
            (p) =>
              String(p.estudiante?.cedula) === String(usuario.cedula) &&
              p.estado !== 'Rechazada'
          );
          if (!postulacion) return [];
          const genero = resolverGenero(postulacion, padron);
          const registro = padron.find((p) => String(p.cedula) === String(usuario.cedula)) || null;
          const compatibilidad = evaluarCompatibilidad(postulacion, habitacion, {
            generoEstudiante: genero,
            ocupantes: resolverOcupantes(habitacion, padron, postulaciones)
          });
          const merito = evaluarMerito(postulacion, registro);
          return [{ usuario, genero, compatibilidad, merito }];
        })
        .sort(
          (a, b) =>
            (b.compatibilidad?.score ?? 0) - (a.compatibilidad?.score ?? 0) ||
            b.merito.puntaje - a.merito.puntaje
        )
    : [];

  useEffect(() => {
    if (habitacion) {
      setSelectedCedula(candidatos[0]?.usuario.cedula || '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [habitacion, postulantesDisponibles]);

  if (!habitacion) return null;

  const capacidad = habitacion.capacidad || 2;
  const ocupantes = habitacion.ocupantesActuales || 0;
  const vacantes = capacidad - ocupantes;
  const seleccionado = candidatos.find((c) => c.usuario.cedula === selectedCedula) || null;
  const compat = seleccionado?.compatibilidad ?? null;

  const compatVista = compat
    ? {
        COMPATIBLE: { color: '#059669', etiqueta: `COMPATIBLE (${compat.score}%)`, nota: 'Apto para ingreso' },
        MODERADA: { color: '#D97706', etiqueta: `MODERADA (${compat.score}%)`, nota: 'Requiere mediación' },
        BAJA: { color: '#B45309', etiqueta: `BAJA (${compat.score}%)`, nota: 'Revisar manualmente' },
        INCOMPATIBLE: { color: '#DC2626', etiqueta: `INCOMPATIBLE (${compat.score}%)`, nota: 'Conflicto normativo' }
      }[compat.nivel]
    : null;

  const handleRelease = async (cedula: string) => {
    if (!window.confirm('¿Deseas liberar el cupo de este estudiante y regresar su estado a pendiente?')) {
      return;
    }
    setBusy(true);
    try {
      await onAssignOrRelease(habitacion.id, cedula, 'liberar');
    } finally {
      setBusy(false);
    }
  };

  const handleAssign = async () => {
    if (!selectedCedula) {
      window.alert('Selecciona un postulante disponible.');
      return;
    }
    setBusy(true);
    try {
      await onAssignOrRelease(habitacion.id, selectedCedula, 'asignar');
    } finally {
      setBusy(false);
    }
  };

  return (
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
        padding: '16px',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          background: '#FFFFFF',
          width: '100%',
          maxWidth: '640px',
          boxShadow: '0 20px 40px rgba(0,0,0,0.4)',
          border: '1px solid #111827',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '90vh',
        }}
      >
        <div
          style={{
            backgroundColor: '#0F172A',
            color: '#FFFFFF',
            padding: '18px 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid #1E293B',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                background: '#1F2937',
                color: '#F3F4F6',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
            </div>
            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#FFFFFF', margin: 0 }}>
                Habitación {habitacion.numero}
              </h3>
              <p style={{ fontSize: '12.5px', color: '#94A3B8', margin: '2px 0 0 0' }}>
                {habitacion.edificio} · {habitacion.piso} · Modalidad: {habitacion.tipo}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: '#94A3B8', fontSize: '18px', cursor: 'pointer', padding: '6px' }}
          >
            ✕
          </button>
        </div>

        <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '18px', backgroundColor: '#F8FAFC' }}>
          <div style={{ background: '#FFFFFF', border: '1px solid #E5E7EB', padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ background: '#F3F4F6', border: '1px solid #D1D5DB', color: '#111827', padding: '4px 10px', fontSize: '11.5px', fontWeight: 600 }}>
                Género: <strong>{habitacion.genero || 'Mixto'}</strong>
              </span>
              <span style={{ background: '#F3F4F6', border: '1px solid #D1D5DB', color: '#111827', padding: '4px 10px', fontSize: '11.5px', fontWeight: 600 }}>
                Capacidad: <strong>{ocupantes}/{capacidad}</strong>
              </span>
              <span style={{ background: '#F3F4F6', border: '1px solid #D1D5DB', color: '#111827', padding: '4px 10px', fontSize: '11.5px', fontWeight: 600 }}>
                Accesibilidad: <strong>{habitacion.accesibilidad ? 'Sí (Adaptada)' : 'Estándar'}</strong>
              </span>
            </div>
            <span style={{ padding: '4px 12px', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', background: '#F3F4F6', color: '#111827', border: '1px solid #D1D5DB' }}>
              {vacantes <= 0 ? 'Ocupada al 100%' : `${vacantes} vacante(s) libre(s)`}
            </span>
          </div>

          <div style={{ background: '#FFFFFF', border: '1px solid #E5E7EB', padding: '16px' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block', marginBottom: '10px' }}>
              Ocupantes Actuales Asignados
            </span>
            {habitacion.residentes && habitacion.residentes.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {habitacion.residentes.map((res) => (
                  <div
                    key={res.cedula}
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F9FAFB', border: '1px solid #E5E7EB', padding: '10px 14px' }}
                  >
                    <div>
                      <strong style={{ fontSize: '13px', color: '#111827', display: 'block' }}>
                        {res.nombreCompleto || res.nombre}
                      </strong>
                      <span style={{ fontSize: '11.5px', color: '#4B5563', fontFamily: "'JetBrains Mono', ui-monospace, monospace" }}>
                        C.I: {res.cedula} · {res.carrera || 'Estudiante ULEAM'}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRelease(res.cedula)}
                      style={{ background: '#FFFFFF', border: '1px solid #D1D5DB', color: '#DC2626', padding: '5px 10px', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', cursor: 'pointer' }}
                    >
                      Liberar Cupo
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ padding: '16px', textAlign: 'center', color: '#64748B', fontSize: '12.5px', background: '#F9FAFB', border: '1px dashed #D1D5DB' }}>
                Esta habitación no tiene ocupantes asignados actualmente (Vacante 100% libre).
              </div>
            )}
          </div>

          <div style={{ background: '#F9FAFB', border: '1px solid #E5E7EB', padding: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <h4 style={{ fontSize: '13.5px', fontWeight: 700, color: '#111827', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="11" cy="7" r="4" />
                  <line x1="19" y1="8" x2="19" y2="14" />
                  <line x1="22" y1="11" x2="16" y2="11" />
                </svg>
                <span>Asignar Postulante a esta Habitación</span>
              </h4>
              <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#111827', background: '#FFFFFF', border: '1px solid #D1D5DB', padding: '3px 8px' }}>
                Asistente Activo
              </span>
            </div>
            <p style={{ fontSize: '12px', color: '#4B5563', margin: '0 0 12px 0' }}>
              Selecciona un postulante disponible para evaluar la compatibilidad de convivencia en tiempo real:
            </p>

            {vacantes <= 0 ? (
              <div style={{ padding: '12px 14px', background: '#F3F4F6', border: '1px solid #D1D5DB', color: '#111827', fontSize: '12px', fontWeight: 600 }}>
                Capacidad máxima alcanzada. Para ingresar a otro estudiante, primero debes liberar un cupo de los ocupantes actuales.
              </div>
            ) : (
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '6px' }}>
                  Postulante con solicitud registrada:
                </label>
                <select
                  value={selectedCedula}
                  onChange={(e) => setSelectedCedula(e.target.value)}
                  style={{ width: '100%', padding: '10px', fontSize: '12.5px', fontWeight: 600, border: '1px solid #D1D5DB', backgroundColor: '#FFFFFF', color: '#111827', outline: 'none', marginBottom: '12px', cursor: 'pointer' }}
                >
                  {candidatos.length === 0 ? (
                    <option value="">No hay postulantes con solicitud registrada</option>
                  ) : (
                    candidatos.map(({ usuario: p, compatibilidad, merito }) => (
                      <option key={p.cedula} value={p.cedula}>
                        {compatibilidad?.score ?? 0}% · {merito.puntaje} pts mérito · {p.nombreCompleto || p.nombre} ({p.carrera || 'Carrera'}) — C.I: {p.cedula}
                      </option>
                    ))
                  )}
                </select>

                <div style={{ padding: '12px 14px', fontSize: '12px', lineHeight: 1.45, border: '1px solid #E5E7EB', backgroundColor: '#FFFFFF', marginBottom: '12px' }}>
                  {!seleccionado || !compat ? (
                    <span style={{ color: '#64748B' }}>No hay postulantes pendientes en cola de admisión.</span>
                  ) : (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                        <span
                          style={{
                            background: '#F3F4F6',
                            border: `1px solid ${compatVista?.color || '#D1D5DB'}`,
                            color: compatVista?.color || '#6B7280',
                            fontWeight: 700,
                            padding: '3px 8px',
                            fontSize: '11px',
                            textTransform: 'uppercase'
                          }}
                        >
                          {compatVista?.etiqueta}
                        </span>
                        <span style={{ fontSize: '11px', color: compatVista?.color, fontWeight: 600, textTransform: 'uppercase' }}>
                          {compatVista?.nota}
                        </span>
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#334155', marginBottom: '4px' }}>
                        Puntaje social: <strong>{seleccionado.merito.puntaje}/100</strong> · {seleccionado.merito.nivel}
                      </div>
                      {compat.alertas.map((alerta) => (
                        <div key={alerta} style={{ color: '#991B1B', fontSize: '11.5px', marginBottom: '3px' }}>
                          {alerta}
                        </div>
                      ))}
                      {compat.coincidencias.map((coincidencia) => (
                        <div key={coincidencia} style={{ color: '#166534', fontSize: '11.5px' }}>
                          {coincidencia}
                        </div>
                      ))}
                    </>
                  )}
                </div>

                <button
                  type="button"
                  disabled={busy || !selectedCedula}
                  onClick={handleAssign}
                  style={{ width: '100%', backgroundColor: '#111827', color: '#FFFFFF', border: '1px solid #111827', padding: '10px 16px', fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer' }}
                >
                  {busy ? 'Asignando a la habitación...' : 'Confirmar y Asignar a la Habitación'}
                </button>
              </div>
            )}
          </div>
        </div>

        <div style={{ padding: '12px 24px', backgroundColor: '#FFFFFF', borderTop: '1px solid #E2E8F0', textAlign: 'right' }}>
          <button
            type="button"
            onClick={onClose}
            style={{ background: '#FFFFFF', border: '1px solid #D1D5DB', color: '#374151', padding: '8px 18px', fontSize: '12px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', cursor: 'pointer' }}
          >
            Cerrar Ventana
          </button>
        </div>
      </div>
    </div>
  );
}
