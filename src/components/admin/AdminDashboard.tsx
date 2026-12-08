import React, { useEffect, useMemo, useState } from 'react';
import HelpModal from '@components/shared/HelpModal.jsx';
import ExitConfirmModal from '@components/shared/ExitConfirmModal.jsx';
import ExpedienteModal, {
  type AdminHabitacion,
  type AdminPostulacion,
  type AdminUsuario,
} from './ExpedienteModal';
import RoomManageModal from './RoomManageModal';
import MeritoPanel from './MeritoPanel';
import BuildingPanel from './BuildingPanel';
import IncidenciasPanel, { type AdminIncidencia, type EstadoIncidencia } from './IncidenciasPanel';
import ImportarPadronModal from './ImportarPadronModal';
import type { Convocatoria, PadronEstudiante } from '@lib/shared/elegibilidad';
import type { Edificio } from '@lib/shared/edificios';
import { EDIFICIO_HOTEL_ID } from '@lib/shared/edificios';
import { construirOrdenMerito, resumenMerito } from '@lib/shared/merito';

type AdminTab = 'postulaciones' | 'habitaciones' | 'edificio' | 'residentes' | 'merito' | 'incidencias' | 'reportes';
type PostulacionFilter = 'todos' | 'Pendiente' | 'Aprobada' | 'Rechazada';

interface ActiveAdmin {
  nombreCompleto: string;
  cargo?: string;
  rol?: string;
  iniciales: string;
  email?: string;
}

interface Props {
  activeAdmin: ActiveAdmin;
  initialPostulaciones: AdminPostulacion[];
  initialHabitaciones: AdminHabitacion[];
  initialUsuarios: AdminUsuario[];
  initialPadron: PadronEstudiante[];
  initialEdificios: Edificio[];
  initialIncidencias?: AdminIncidencia[];
  convocatoria: Convocatoria | null;
}

const TAB_TITLES: Record<AdminTab, string> = {
  postulaciones: 'Gestión de Postulaciones 2026-2',
  habitaciones: 'Inventario de Habitaciones y Cupos',
  edificio: 'Edificio Hotel ULEAM · Pisos y Habitaciones',
  residentes: 'Residentes Asignados',
  merito: 'Orden de Mérito y Puntaje Social',
  incidencias: 'Reportes e Incidencias de Mantenimiento',
  reportes: 'Reportes de Ocupación',
};

export default function AdminDashboard({
  activeAdmin,
  initialPostulaciones,
  initialHabitaciones,
  initialUsuarios,
  initialPadron,
  initialEdificios = [],
  initialIncidencias = [],
  convocatoria,
}: Props) {
  const [activeTab, setActiveTab] = useState<AdminTab>('postulaciones');
  const [tabRestaurado, setTabRestaurado] = useState(false);
  const [postulaciones, setPostulaciones] = useState<AdminPostulacion[]>(initialPostulaciones);
  const [habitaciones, setHabitaciones] = useState<AdminHabitacion[]>(initialHabitaciones);
  const [usuarios, setUsuarios] = useState<AdminUsuario[]>(initialUsuarios);
  const [padron, setPadron] = useState<PadronEstudiante[]>(initialPadron);
  const [edificios, setEdificios] = useState<Edificio[]>(initialEdificios);
  const [incidencias, setIncidencias] = useState<AdminIncidencia[]>(initialIncidencias);

  // En desarrollo, escribir en src/data/*.json provoca un recargado de Vite.
  // Guardamos la pestaña activa para que el administrador no pierda el contexto.
  useEffect(() => {
    const guardada = window.sessionStorage.getItem('uleam-admin-tab');
    if (guardada && guardada in TAB_TITLES) {
      setActiveTab(guardada as AdminTab);
    }
    setTabRestaurado(true);
  }, []);

  useEffect(() => {
    if (!tabRestaurado) return;
    window.sessionStorage.setItem('uleam-admin-tab', activeTab);
  }, [activeTab, tabRestaurado]);

  const [statusFilter, setStatusFilter] = useState<PostulacionFilter>('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  // Las notificaciones desaparecen solas para no saturar la consola.
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const filasMerito = useMemo(
    () => construirOrdenMerito({ postulaciones, padron, usuarios }),
    [postulaciones, padron, usuarios]
  );
  const resumenMeritoActual = useMemo(() => resumenMerito(filasMerito), [filasMerito]);

  const residentesAceptados = useMemo(
    () => usuarios.filter((u) => u.aceptado === 1 && u.habitacionId),
    [usuarios]
  );

  // Solo pueden recibir habitación los estudiantes que YA registraron una
  // postulación vigente. Los usuarios del padrón que nunca postularon (o cuya
  // solicitud fue rechazada) no se muestran en la cola de asignación.
  const postulantesDisponibles = useMemo(() => {
    const cedulasPostuladas = new Set(
      postulaciones
        .filter((p) => p.estado !== 'Rechazada')
        .map((p) => String(p.estudiante?.cedula || '').trim())
        .filter(Boolean)
    );
    return usuarios.filter(
      (u) => u.aceptado === 0 && cedulasPostuladas.has(String(u.cedula || '').trim())
    );
  }, [usuarios, postulaciones]);

  const habitacionesSincronizadas = useMemo(
    () =>
      habitaciones.map((hab) => {
        const ocupantes = residentesAceptados.filter((u) => u.habitacionId === hab.id);
        const total = ocupantes.length;
        return {
          ...hab,
          ocupantesActuales: total,
          estado: total >= hab.capacidad ? 'Ocupada' : 'Disponible',
          residentes: ocupantes,
        };
      }),
    [habitaciones, residentesAceptados]
  );

  const pendientes = useMemo(
    () => postulaciones.filter((p) => p.estado === 'Pendiente').length,
    [postulaciones]
  );
  const aprobadas = useMemo(
    () => postulaciones.filter((p) => p.estado === 'Aprobada').length,
    [postulaciones]
  );
  const rechazadas = useMemo(
    () => postulaciones.filter((p) => p.estado === 'Rechazada').length,
    [postulaciones]
  );
  const habDisponibles = useMemo(
    () => habitacionesSincronizadas.filter((h) => h.estado === 'Disponible').length,
    [habitacionesSincronizadas]
  );

  const totalCamas = useMemo(
    () => habitacionesSincronizadas.reduce((sum, h) => sum + h.capacidad, 0),
    [habitacionesSincronizadas]
  );
  const camasOcupadas = useMemo(
    () => habitacionesSincronizadas.reduce((sum, h) => sum + h.ocupantesActuales, 0),
    [habitacionesSincronizadas]
  );
  const camasLibres = Math.max(0, totalCamas - camasOcupadas);
  const porcentajeOcupacion = totalCamas > 0 ? Math.round((camasOcupadas / totalCamas) * 100) : 0;

  const incidenciasPendientes = useMemo(
    () => incidencias.filter((incidencia) => !incidencia.estado || incidencia.estado === 'Pendiente').length,
    [incidencias]
  );

  const filteredPostulaciones = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return postulaciones.filter((post) => {
      if (statusFilter !== 'todos' && post.estado !== statusFilter) return false;
      if (!q) return true;
      const hay = `${post.estudiante.nombre} ${post.estudiante.correo} ${post.estudiante.cedula} ${post.estudiante.carrera}`.toLowerCase();
      return hay.includes(q);
    });
  }, [postulaciones, statusFilter, searchQuery]);

  const selectedPostulacion = useMemo(
    () => postulaciones.find((p) => p.id === selectedPostId) || null,
    [postulaciones, selectedPostId]
  );

  const selectedRoom = useMemo(
    () => habitacionesSincronizadas.find((h) => h.id === selectedRoomId) || null,
    [habitacionesSincronizadas, selectedRoomId]
  );

  const handleUpdatePostulacionStatus = async (
    postId: string,
    estado: 'Aprobada' | 'Rechazada',
    observaciones: string,
    habitacionId: string | null = null
  ) => {
    try {
      const response = await fetch('/api/postulaciones/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: postId, estado, observaciones, habitacionId }),
      });
      const data = await response.json();
      if (!data.success) {
        setToast({
          tone: 'error',
          text: data.message || 'No fue posible actualizar la postulación.',
        });
        return;
      }

      if (data.postulacion) {
        setPostulaciones((prev) => prev.map((p) => (p.id === postId ? data.postulacion : p)));
      }
      if (data.usuario) {
        setUsuarios((prev) =>
          prev.map((u) => (u.cedula === data.usuario.cedula ? data.usuario : u))
        );
      }
      if (Array.isArray(data.habitaciones)) {
        setHabitaciones(data.habitaciones);
      }
      setToast({
        tone: 'success',
        text:
          estado === 'Aprobada'
            ? 'Postulación aprobada y habitación sincronizada en tiempo real.'
            : 'Postulación rechazada y cupos liberados en tiempo real.',
      });
    } catch (err) {
      console.error('Error al actualizar estado:', err);
      setToast({ tone: 'error', text: 'No fue posible conectar con el servidor.' });
    }
  };

  const handleAssignOrRelease = async (
    habitacionId: string,
    estudianteCedula: string,
    accion: 'asignar' | 'liberar'
  ) => {
    try {
      const resp = await fetch('/api/habitaciones/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ habitacionId, estudianteCedula, accion }),
      });
      const res = await resp.json();

      if (!res.success) {
        setToast({ tone: 'error', text: res.message || 'No fue posible procesar la operación.' });
        return;
      }

      // Actualización reactiva: el servidor devuelve las colecciones completas,
      // así la tabla, los KPIs, el edificio y el modal se refrescan al instante
      // sin recargar la página.
      if (Array.isArray(res.usuarios)) setUsuarios(res.usuarios);
      if (Array.isArray(res.habitaciones)) setHabitaciones(res.habitaciones);
      if (Array.isArray(res.postulaciones)) setPostulaciones(res.postulaciones);

      setToast({
        tone: 'success',
        text:
          res.message ||
          (accion === 'asignar'
            ? 'Estudiante asignado a la habitación.'
            : 'Cupo liberado correctamente.'),
      });
    } catch (err) {
      console.error('Error al asignar o liberar habitación:', err);
      setToast({ tone: 'error', text: 'No fue posible conectar con el servidor.' });
    }
  };

  const handleUpdateIncidenciaStatus = async (
    id: string,
    estado: EstadoIncidencia,
    respuestaAdmin: string
  ): Promise<boolean> => {
    try {
      const response = await fetch('/api/incidencias/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, estado, respuestaAdmin })
      });
      const data = await response.json();

      if (!data.success) {
        setToast({
          tone: 'error',
          text: data.message || 'No fue posible actualizar la incidencia.'
        });
        return false;
      }

      if (Array.isArray(data.incidencias)) {
        setIncidencias(data.incidencias);
      } else if (data.incidencia) {
        setIncidencias((prev) =>
          prev.map((incidencia) => (incidencia.id === id ? data.incidencia : incidencia))
        );
      }

      setToast({
        tone: 'success',
        text:
          data.message ||
          (estado === 'Resuelta'
            ? 'Incidencia resuelta. El estudiante ya puede ver el dictamen.'
            : 'Incidencia actualizada. El estudiante ya puede ver el nuevo estado.')
      });
      return true;
    } catch (err) {
      console.error('Error al actualizar incidencia:', err);
      setToast({ tone: 'error', text: 'No fue posible conectar con el servidor.' });
      return false;
    }
  };

  // El edificio administrable (Hotel ULEAM) se obtiene del catálogo de pisos.
  const edificioHotel = useMemo(
    () => edificios.find((edificio) => edificio.id === EDIFICIO_HOTEL_ID) || edificios[0] || null,
    [edificios]
  );

  const resumenHotel = useMemo(() => {
    const nombre = edificioHotel?.nombre?.trim();
    const habitacionesHotel = nombre
      ? habitacionesSincronizadas.filter(
          (habitacion) => String(habitacion.edificio || '').trim() === nombre
        )
      : [];

    return {
      habitaciones: habitacionesHotel.length,
      camas: habitacionesHotel.reduce((sum, habitacion) => sum + habitacion.capacidad, 0),
      ocupadas: habitacionesHotel.reduce(
        (sum, habitacion) => sum + habitacion.ocupantesActuales,
        0
      )
    };
  }, [edificioHotel, habitacionesSincronizadas]);

  return (
    <>
      <div className="admin-layout">
        {/* Sidebar */}
        <aside className="admin-sidebar">
          <div>
            <div className="sidebar-header">
              <img src="/assets/icons/logo-uleeam-4x4-removebg-preview.svg" alt="ULEAM Logo" />
              <div className="sidebar-brand-text">
                <h3>Residencia ULEAM</h3>
                <p>Panel de Administración</p>
              </div>
            </div>

            <nav className="sidebar-nav">
              <span className="sidebar-nav-title">Gestión Principal</span>

              <button
                type="button"
                className={`nav-item-btn ${activeTab === 'postulaciones' ? 'active' : ''}`}
                onClick={() => setActiveTab('postulaciones')}
              >
                <span className="nav-label">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="16" y1="13" x2="8" y2="13" />
                    <line x1="16" y1="17" x2="8" y2="17" />
                  </svg>
                  Postulaciones
                </span>
                <span className="nav-badge">{pendientes}</span>
              </button>

              <button
                type="button"
                className={`nav-item-btn ${activeTab === 'habitaciones' ? 'active' : ''}`}
                onClick={() => setActiveTab('habitaciones')}
              >
                <span className="nav-label">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="4" y="2" width="16" height="20" rx="2" ry="2" />
                    <line x1="9" y1="6" x2="9.01" y2="6" />
                    <line x1="15" y1="6" x2="15.01" y2="6" />
                    <line x1="9" y1="10" x2="9.01" y2="10" />
                    <line x1="15" y1="10" x2="15.01" y2="10" />
                    <line x1="9" y1="14" x2="9.01" y2="14" />
                    <line x1="15" y1="14" x2="15.01" y2="14" />
                    <line x1="9" y1="18" x2="15" y2="18" />
                  </svg>
                  Habitaciones
                </span>
                <span className="nav-badge">{habitacionesSincronizadas.length}</span>
              </button>

              <button
                type="button"
                className={`nav-item-btn ${activeTab === 'edificio' ? 'active' : ''}`}
                onClick={() => setActiveTab('edificio')}
              >
                <span className="nav-label">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 21h18" />
                    <path d="M5 21V7l7-4 7 4v14" />
                    <path d="M9 21v-4h6v4" />
                    <path d="M9 9h.01" />
                    <path d="M15 9h.01" />
                    <path d="M9 13h.01" />
                    <path d="M15 13h.01" />
                  </svg>
                  Edificio Hotel
                </span>
                <span className="nav-badge">{edificioHotel?.pisos.length ?? 0} pisos</span>
              </button>

              <span className="sidebar-nav-title" style={{ marginTop: '14px' }}>
                Administración
              </span>

              <button
                type="button"
                className={`nav-item-btn ${activeTab === 'merito' ? 'active' : ''}`}
                onClick={() => setActiveTab('merito')}
              >
                <span className="nav-label">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M8 21h8" />
                    <path d="M12 17v4" />
                    <path d="M7 4h10v3a5 5 0 0 1-10 0z" />
                    <path d="M17 5h2a2 2 0 0 1 0 4h-1" />
                    <path d="M7 5H5a2 2 0 0 0 0 4h1" />
                  </svg>
                  Orden de Mérito
                </span>
                <span className="nav-badge">{resumenMeritoActual.enConcurso}</span>
              </button>

              <button
                type="button"
                className={`nav-item-btn ${activeTab === 'residentes' ? 'active' : ''}`}
                onClick={() => setActiveTab('residentes')}
              >
                <span className="nav-label">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                  Residentes
                </span>
                <span className="nav-badge">{residentesAceptados.length}</span>
              </button>

              <button
                type="button"
                className={`nav-item-btn ${activeTab === 'incidencias' ? 'active' : ''}`}
                onClick={() => setActiveTab('incidencias')}
              >
                <span className="nav-label">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                    <line x1="12" y1="9" x2="12" y2="13" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                  Incidencias
                </span>
                <span className="nav-badge">{incidenciasPendientes}</span>
              </button>

              <button
                type="button"
                className={`nav-item-btn ${activeTab === 'reportes' ? 'active' : ''}`}
                onClick={() => setActiveTab('reportes')}
              >
                <span className="nav-label">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="20" x2="18" y2="10" />
                    <line x1="12" y1="20" x2="12" y2="4" />
                    <line x1="6" y1="20" x2="6" y2="14" />
                  </svg>
                  Reportes &amp; Cupos
                </span>
                <span className="nav-badge">{porcentajeOcupacion}%</span>
              </button>
            </nav>
          </div>

          <div className="sidebar-footer">
            <div className="admin-card">
              <div className="admin-avatar">{activeAdmin.iniciales}</div>
              <div className="admin-info">
                <strong>{activeAdmin.nombreCompleto}</strong>
                <span>{activeAdmin.cargo || activeAdmin.rol}</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Área Principal */}
        <div className="admin-main">
          <header className="admin-topbar">
            <div className="breadcrumb-nav">
              <span>Consola ULEAM</span>
              <span>&gt;</span>
              <strong>{TAB_TITLES[activeTab]}</strong>
            </div>

            <div className="topbar-actions">
              <HelpModal buttonText="Soporte" className="help-link" />
              <div style={{ width: '1px', height: '22px', backgroundColor: '#E2E8F0' }} />
              <ExitConfirmModal
                buttonText="Salir"
                title="¿Cerrar sesión de administrador?"
                message="Se cerrará tu sesión de gestión. Deberás ingresar nuevamente con tus credenciales institucionales."
                confirmText="Sí, salir"
                redirectUrl="/api/auth/logout"
              />
            </div>
          </header>

          {/* Vista 1: Postulaciones */}
          {activeTab === 'postulaciones' && (
            <main className="admin-content-view">
              <div className="view-header">
                <div>
                  <h1>Revisión de Postulaciones</h1>
                  <p>Evalúa las solicitudes de alojamiento universitario, revisa los soportes y dictamina la asignación.</p>
                </div>
                <ImportarPadronModal onImported={setPadron} />
              </div>

              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-info">
                    <span>Por revisar</span>
                    <h2>{pendientes}</h2>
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
                    <span>Aprobadas</span>
                    <h2>{aprobadas}</h2>
                  </div>
                  <div className="kpi-icon green">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                      <polyline points="22 4 12 14.01 9 11.01" />
                    </svg>
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-info">
                    <span>Rechazadas</span>
                    <h2>{rechazadas}</h2>
                  </div>
                  <div className="kpi-icon red">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="15" y1="9" x2="9" y2="15" />
                      <line x1="9" y1="9" x2="15" y2="15" />
                    </svg>
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-info">
                    <span>Habitaciones Libres</span>
                    <h2>{habDisponibles}</h2>
                  </div>
                  <div className="kpi-icon blue">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M2 4v16" />
                      <path d="M2 8h18a2 2 0 0 1 2 2v10" />
                      <path d="M2 17h20" />
                      <path d="M6 8v9" />
                    </svg>
                  </div>
                </div>
              </div>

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
                    placeholder="Buscar por estudiante, cédula o carrera..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                <div className="filter-tags">
                  {(
                    [
                      ['todos', `Todas (${postulaciones.length})`],
                      ['Pendiente', `Pendientes (${pendientes})`],
                      ['Aprobada', `Aprobadas (${aprobadas})`],
                      ['Rechazada', `Rechazadas (${rechazadas})`],
                    ] as Array<[PostulacionFilter, string]>
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={`filter-btn ${statusFilter === key ? 'active' : ''}`}
                      onClick={() => setStatusFilter(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="table-card">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Estudiante</th>
                      <th>Cédula</th>
                      <th>Carrera</th>
                      <th>Fecha</th>
                      <th>Prioridad</th>
                      <th>Estado</th>
                      <th style={{ textAlign: 'right' }}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPostulaciones.length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ textAlign: 'center', padding: '54px 20px', color: '#64748B' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                            <strong style={{ fontSize: '15px', color: '#1E293B' }}>
                              No hay postulaciones para mostrar
                            </strong>
                            <p style={{ fontSize: '13px', margin: 0, maxWidth: '440px', color: '#64748B' }}>
                              Las solicitudes que coincidan con tu búsqueda o filtro aparecerán aquí.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredPostulaciones.map((post) => (
                        <tr key={post.id}>
                          <td>
                            <div className="student-meta">
                              <strong>{post.estudiante.nombre}</strong>
                              <span>{post.estudiante.correo}</span>
                            </div>
                          </td>
                          <td>
                            <span style={{ fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontWeight: 600, color: '#111827' }}>
                              {post.estudiante.cedula}
                            </span>
                          </td>
                          <td>
                            <span style={{ fontSize: '12.5px' }}>{post.estudiante.carrera}</span>
                          </td>
                          <td>
                            <span style={{ color: '#64748B', fontSize: '12px' }}>{post.fechaPostulacion}</span>
                          </td>
                          <td>
                            <span className={`priority-tag ${(post.prioridad || 'Media').toLowerCase()}`}>
                              {post.prioridad || 'Media'}
                            </span>
                          </td>
                          <td>
                            <span className={`status-badge ${(post.estado || 'Pendiente').toLowerCase()}`}>
                              <span className="status-dot" />
                              {post.estado}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div className="action-buttons" style={{ justifyContent: 'flex-end' }}>
                              <button
                                type="button"
                                className="btn-inspect"
                                onClick={() => setSelectedPostId(post.id)}
                              >
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                  <circle cx="12" cy="12" r="3" />
                                </svg>
                                <span>Revisar expediente</span>
                              </button>
                              {post.estado === 'Pendiente' && (
                                <>
                                  <button
                                    type="button"
                                    className="btn-quick-approve"
                                    title="Aprobar de inmediato"
                                    aria-label="Aprobar"
                                    onClick={() =>
                                      handleUpdatePostulacionStatus(
                                        post.id,
                                        'Aprobada',
                                        'Aprobado de forma directa por el coordinador.'
                                      )
                                    }
                                  >
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                      <polyline points="20 6 9 17 4 12" />
                                    </svg>
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-quick-reject"
                                    title="Rechazar"
                                    aria-label="Rechazar"
                                    onClick={() =>
                                      handleUpdatePostulacionStatus(
                                        post.id,
                                        'Rechazada',
                                        'No cumple con los soportes requeridos.'
                                      )
                                    }
                                  >
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                      <line x1="18" y1="6" x2="6" y2="18" />
                                      <line x1="6" y1="6" x2="18" y2="18" />
                                    </svg>
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </main>
          )}

          {/* Vista 2: Habitaciones */}
          {activeTab === 'habitaciones' && (
            <main className="admin-content-view">
              <div className="view-header">
                <div>
                  <h1>Catálogo de Habitaciones y Ocupación</h1>
                  <p>Consulta la ocupación y disponibilidad en tiempo real sincronizada con las admisiones aprobadas.</p>
                </div>
                <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#111827', background: '#F3F4F6', border: '1px solid #D1D5DB', padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '6px', height: '6px', backgroundColor: '#059669', display: 'inline-block' }} />{' '}
                  {habDisponibles} Habitaciones Disponibles
                </span>
              </div>

              <div className="rooms-grid">
                {habitacionesSincronizadas.map((hab) => (
                  <div key={hab.id} className="room-card-admin">
                    <div className="room-thumb-wrapper">
                      <img src={hab.imagen} alt={`Habitación ${hab.numero}`} />
                      <span className={`room-status-pill ${hab.estado.toLowerCase()}`}>{hab.estado}</span>
                    </div>
                    <div className="room-card-content">
                      <div>
                        <h3>
                          <span>Habitación {hab.numero}</span>
                          <span style={{ fontSize: '13px', color: '#64748B' }}>{hab.tipo}</span>
                        </h3>
                        <p className="room-building">
                          {hab.edificio} · {hab.piso}
                        </p>
                        <div className="room-amenities">
                          {(hab.amenidades || []).slice(0, 3).map((am) => (
                            <span key={am} className="amenity-chip">
                              {am}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="room-capacity-track">
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                          <span>
                            Ocupación: {hab.ocupantesActuales}/{hab.capacidad} camas
                          </span>
                          <span>{Math.round((hab.ocupantesActuales / hab.capacidad) * 100)}%</span>
                        </div>
                        <div className="cap-bar">
                          <div className="cap-fill" style={{ width: `${(hab.ocupantesActuales / hab.capacidad) * 100}%` }} />
                        </div>
                      </div>

                      <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid #E2E8F0', fontSize: '12px' }}>
                        <span style={{ fontWeight: 700, color: '#475569', display: 'block', marginBottom: '4px', fontSize: '11px', textTransform: 'uppercase' }}>
                          Ocupantes Asignados:
                        </span>
                        {hab.residentes && hab.residentes.length > 0 ? (
                          <ul style={{ margin: 0, paddingLeft: '16px', color: '#0F172A', fontWeight: 600 }}>
                            {hab.residentes.map((res) => (
                              <li key={res.cedula}>
                                {res.nombreCompleto || res.nombre} ({res.cedula})
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <span style={{ color: '#94A3B8', fontStyle: 'italic' }}>
                            Sin ocupantes asignados (Vacante disponible)
                          </span>
                        )}
                      </div>

                      <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid #E5E7EB' }}>
                        <button
                          type="button"
                          onClick={() => setSelectedRoomId(hab.id)}
                          style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', backgroundColor: '#111827', color: '#FFFFFF', border: '1px solid #111827', padding: '10px 14px', fontSize: '11.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer' }}
                        >
                          <span>Gestionar y Asignar Postulante</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </main>
          )}

          {/* Vista 3: Residentes */}
          {activeTab === 'residentes' && (
            <main className="admin-content-view">
              <div className="view-header">
                <div>
                  <h1>Estudiantes Residentes Asignados</h1>
                  <p>Padrón oficial de estudiantes con admisión aprobada y habitación adjudicada en el periodo 2026-2.</p>
                </div>
                <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#111827', background: '#F3F4F6', border: '1px solid #D1D5DB', padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '6px', height: '6px', backgroundColor: '#059669', display: 'inline-block' }} />{' '}
                  {residentesAceptados.length} Residentes con Plaza Activa
                </span>
              </div>

              <div className="table-card">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Estudiante</th>
                      <th>Cédula</th>
                      <th>Carrera</th>
                      <th>Habitación Asignada</th>
                      <th>Beneficio Beca</th>
                      <th>Estado Pagos</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {residentesAceptados.length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ textAlign: 'center', padding: '50px 20px', color: '#64748B' }}>
                          <strong style={{ fontSize: '15px', color: '#1E293B' }}>No hay residentes asignados actualmente</strong>
                        </td>
                      </tr>
                    ) : (
                      residentesAceptados.map((res) => (
                        <tr key={res.cedula}>
                          <td>
                            <div className="student-meta">
                              <strong>{res.nombreCompleto || res.nombre}</strong>
                              <span>{res.email}</span>
                            </div>
                          </td>
                          <td>
                            <span style={{ fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontWeight: 600, color: '#111827' }}>
                              {res.cedula}
                            </span>
                          </td>
                          <td>
                            <span style={{ fontSize: '12.5px' }}>{res.carrera}</span>
                          </td>
                          <td>
                            <div
                              style={{
                                display: 'inline-flex',
                                flexDirection: 'column',
                                gap: '2px',
                                background: '#F3F4F6',
                                border: '1px solid #D1D5DB',
                                padding: '5px 9px',
                                maxWidth: '100%'
                              }}
                            >
                              <strong
                                style={{
                                  fontFamily: "'JetBrains Mono', ui-monospace, monospace",
                                  fontWeight: 700,
                                  fontSize: '12px',
                                  color: '#111827',
                                  lineHeight: 1.3,
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                Habitación {res.habitacionNumero || 'Sin asignar'}
                              </strong>
                              <span
                                style={{
                                  fontSize: '10.5px',
                                  color: '#475569',
                                  lineHeight: 1.3,
                                  letterSpacing: '0.02em'
                                }}
                              >
                                {res.edificio || 'Hotel ULEAM'}
                                {res.piso ? ` · ${res.piso}` : ''}
                              </span>
                            </div>
                          </td>
                          <td>
                            <span style={{ color: '#111827', fontWeight: 600, fontSize: '12px' }}>
                              {res.becaPorcentaje || 100}% Beca Completa
                            </span>
                          </td>
                          <td>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#111827', background: '#F3F4F6', border: '1px solid #D1D5DB', padding: '3px 8px' }}>
                              <span style={{ width: '5px', height: '5px', backgroundColor: '#059669', display: 'inline-block' }} /> Al día
                            </span>
                          </td>
                          <td>
                            <span className="status-badge aprobada">
                              <span className="status-dot" />
                              Adjudicado
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </main>
          )}

          {/* Vista 4: Edificio Hotel ULEAM (pisos y habitaciones) */}
          {activeTab === 'edificio' && edificioHotel && (
            <BuildingPanel
              edificioInicial={edificioHotel}
              habitaciones={habitacionesSincronizadas}
              onEdificioChange={(edificio) =>
                setEdificios((prev) =>
                  prev.map((item) => (item.id === edificio.id ? edificio : item))
                )
              }
              onHabitacionesChange={setHabitaciones}
              onManageRoom={(habitacionId) => setSelectedRoomId(habitacionId)}
            />
          )}

          {/* Vista 5: Orden de Mérito */}
          {activeTab === 'merito' && (
            <MeritoPanel
              filas={filasMerito}
              habitaciones={habitacionesSincronizadas}
              onOpenExpediente={(postulacionId) => setSelectedPostId(postulacionId)}
            />
          )}

          {/* Vista 6: Incidencias y reportes de mantenimiento */}
          {activeTab === 'incidencias' && (
            <main className="admin-content-view">
              <div className="view-header">
                <div>
                  <h1>Reportes e Incidencias de Mantenimiento</h1>
                  <p>
                    Atiende los tickets enviados por los estudiantes, deja el dictamen técnico y
                    notifica al residente cuando el reporte esté en proceso o resuelto.
                  </p>
                </div>
                <span className="bldg-header-badge">
                  {incidenciasPendientes} pendiente(s) de atención
                </span>
              </div>

              <IncidenciasPanel
                incidencias={incidencias}
                onUpdateStatus={handleUpdateIncidenciaStatus}
                onIncidenciasChange={setIncidencias}
              />
            </main>
          )}

          {/* Vista 7: Reportes */}
          {activeTab === 'reportes' && (
            <main className="admin-content-view">
              <div className="view-header">
                <div>
                  <h1>Auditoría y Estadísticas de Ocupación</h1>
                  <p>Métricas consolidadas sobre camas, disponibilidad y balance de admisiones del periodo 2026-2.</p>
                </div>
                <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#111827', background: '#F3F4F6', border: '1px solid #D1D5DB', padding: '6px 12px' }}>
                  Periodo Académico 2026-2
                </span>
              </div>

              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-info">
                    <span>Capacidad Total</span>
                    <h2>{totalCamas} Personas</h2>
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-info">
                    <span>Camas Ocupadas</span>
                    <h2>{camasOcupadas}</h2>
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-info">
                    <span>Camas Libres</span>
                    <h2>{camasLibres}</h2>
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-info">
                    <span>Tasa de Ocupación</span>
                    <h2>{porcentajeOcupacion}%</h2>
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px', marginTop: '20px' }}>
                {edificioHotel && (
                  <div style={{ background: '#FFFFFF', border: '1px solid #E5E7EB', padding: '20px' }}>
                    <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', marginBottom: '12px' }}>
                      {edificioHotel.nombre}
                    </h3>
                    <p style={{ fontSize: '13px', color: '#64748B', marginBottom: '12px' }}>
                      Edificio administrable con pisos y códigos automáticos.
                    </p>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', padding: '8px 0', borderBottom: '1px solid #F1F5F9' }}>
                      <span>Habitaciones en el edificio:</span>
                      <strong>{resumenHotel.habitaciones} habitaciones</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', padding: '8px 0', borderBottom: '1px solid #F1F5F9' }}>
                      <span>Capacidad total:</span>
                      <strong>{resumenHotel.camas} camas</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', padding: '8px 0' }}>
                      <span>Camas habitadas:</span>
                      <strong style={{ color: '#111827', fontFamily: "'JetBrains Mono', ui-monospace, monospace" }}>
                        {resumenHotel.ocupadas} camas
                      </strong>
                    </div>
                  </div>
                )}
              </div>
            </main>
          )}
        </div>
      </div>

      <ExpedienteModal
        postulacion={selectedPostulacion}
        habitaciones={habitacionesSincronizadas}
        padron={padron}
        todasPostulaciones={postulaciones}
        usuarios={usuarios}
        onClose={() => setSelectedPostId(null)}
        onUpdateStatus={handleUpdatePostulacionStatus}
      />

      <RoomManageModal
        habitacion={selectedRoom}
        postulantesDisponibles={postulantesDisponibles}
        padron={padron}
        postulaciones={postulaciones}
        onClose={() => setSelectedRoomId(null)}
        onAssignOrRelease={handleAssignOrRelease}
      />

      {toast && (
        <div className={`admin-toast ${toast.tone}`} role="status" aria-live="polite">
          <span className="admin-toast-icon" aria-hidden="true">
            {toast.tone === 'success' ? '✓' : '!'}
          </span>
          <p>{toast.text}</p>
          <button
            type="button"
            className="admin-toast-close"
            onClick={() => setToast(null)}
            aria-label="Cerrar notificación"
          >
            ✕
          </button>
        </div>
      )}
    </>
  );
}
