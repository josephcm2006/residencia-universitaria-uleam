import React, { useMemo, useState } from 'react';
import {
  evaluarElegibilidad,
  resumenPadron,
  type Convocatoria,
  type Genero,
  type PadronEstudiante
} from '@lib/shared/elegibilidad';
import type { AdminPostulacion, AdminUsuario } from './ExpedienteModal';

interface Props {
  padron: PadronEstudiante[];
  usuarios: AdminUsuario[];
  postulaciones: AdminPostulacion[];
  convocatoria: Convocatoria | null;
  adminEmail: string;
  onPadronChange: (padron: PadronEstudiante[]) => void;
}

type FiltroPadron = 'todos' | 'elegibles' | 'no-elegibles' | 'inactivos';

interface FilaPadron extends PadronEstudiante {
  elegibilidad: {
    elegible: boolean;
    codigo: string;
    mensaje: string;
  };
}

const CAMPOS_CSV = [
  'cedula',
  'nombreCompleto',
  'email',
  'carrera',
  'facultad',
  'periodo',
  'genero',
  'matriculaVigente',
  'estadoAcademico',
  'requiereAccesibilidad',
  'discapacidad'
].join(',');

function parseCsv(texto: string): Record<string, string>[] {
  const lineas = texto
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lineas.length < 2) return [];

  const comas = (lineas[0].match(/,/g) || []).length;
  const puntosYComa = (lineas[0].match(/;/g) || []).length;
  const separador = puntosYComa > comas ? ';' : ',';

  const cabeceras = lineas[0].split(separador).map((h) => h.trim().replace(/^"|"$/g, ''));
  return lineas.slice(1).map((linea) => {
    const valores = linea.split(separador).map((v) => v.trim().replace(/^"|"$/g, ''));
    const fila: Record<string, string> = {};
    cabeceras.forEach((cabecera, indice) => {
      fila[cabecera] = valores[indice] ?? '';
    });
    return fila;
  });
}

const chipBase: React.CSSProperties = {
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

function ChipElegibilidad({ fila }: { fila: FilaPadron }) {
  if (fila.activo === false) {
    return (
      <span title={fila.elegibilidad.mensaje} style={{ ...chipBase, background: '#F3F4F6', borderColor: '#D1D5DB', color: '#6B7280' }}>
        <span style={{ width: '5px', height: '5px', background: '#9CA3AF', display: 'inline-block' }} />
        Inactivo
      </span>
    );
  }

  if (fila.elegibilidad.elegible) {
    return (
      <span title={fila.elegibilidad.mensaje} style={{ ...chipBase, background: '#F0FDF4', borderColor: '#86EFAC', color: '#166534' }}>
        <span style={{ width: '5px', height: '5px', background: '#059669', display: 'inline-block' }} />
        Elegible
      </span>
    );
  }

  const esResidente = fila.elegibilidad.codigo === 'YA_RESIDENTE';
  const esPostulado = fila.elegibilidad.codigo === 'YA_POSTULADO';

  return (
    <span
      title={fila.elegibilidad.mensaje}
      style={{
        ...chipBase,
        background: esResidente || esPostulado ? '#EFF6FF' : '#FEF2F2',
        borderColor: esResidente || esPostulado ? '#BFDBFE' : '#FECACA',
        color: esResidente || esPostulado ? '#1D4ED8' : '#B91C1C'
      }}
    >
      <span
        style={{
          width: '5px',
          height: '5px',
          background: esResidente ? '#2563EB' : esPostulado ? '#2563EB' : '#DC2626',
          display: 'inline-block'
        }}
      />
      {esResidente ? 'Residente' : esPostulado ? 'Ya postuló' : 'No elegible'}
    </span>
  );
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '9px 11px',
  fontSize: '12.5px',
  border: '1px solid #D1D5DB',
  outline: 'none',
  background: '#FFFFFF',
  color: '#111827',
  fontFamily: 'inherit'
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '11px',
  fontWeight: 700,
  color: '#475569',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  marginBottom: '5px'
};

interface FormularioState {
  cedula: string;
  nombreCompleto: string;
  email: string;
  carrera: string;
  facultad: string;
  periodo: string;
  genero: Genero;
  matriculaVigente: boolean;
  estadoAcademico: string;
  requiereAccesibilidad: boolean;
  discapacidad: boolean;
  grupoVulnerable: string;
  observaciones: string;
}

const FORMULARIO_VACIO: FormularioState = {
  cedula: '',
  nombreCompleto: '',
  email: '',
  carrera: '',
  facultad: '',
  periodo: '2026-2',
  genero: 'Femenino',
  matriculaVigente: true,
  estadoAcademico: 'Regular',
  requiereAccesibilidad: false,
  discapacidad: false,
  grupoVulnerable: '',
  observaciones: ''
};

export default function PadronPanel({
  padron,
  usuarios,
  postulaciones,
  convocatoria,
  adminEmail,
  onPadronChange
}: Props) {
  const [filtro, setFiltro] = useState<FiltroPadron>('todos');
  const [busqueda, setBusqueda] = useState('');
  const [formulario, setFormulario] = useState<FormularioState | null>(null);
  const [editando, setEditando] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [csv, setCsv] = useState('');
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const [erroresImport, setErroresImport] = useState<Array<{ fila: number; mensaje: string }>>([]);
  const [busy, setBusy] = useState(false);

  const filas = useMemo<FilaPadron[]>(
    () =>
      padron.map((registro) => {
        const usuario = usuarios.find((u) => String(u.cedula) === String(registro.cedula)) || null;
        const resultado = evaluarElegibilidad({
          cedula: registro.cedula,
          email: registro.email,
          padron,
          postulaciones: postulaciones as unknown as Array<{
            id?: string;
            estado?: string;
            estudiante?: { cedula?: string; correo?: string };
          }>,
          usuario,
          convocatoria
        });
        return {
          ...registro,
          elegibilidad: {
            elegible: resultado.elegible,
            codigo: resultado.codigo,
            mensaje: resultado.mensaje
          }
        };
      }),
    [padron, usuarios, postulaciones, convocatoria]
  );

  const resumen = useMemo(
    () =>
      resumenPadron(
        padron,
        usuarios,
        postulaciones as unknown as Array<{
          id?: string;
          estado?: string;
          estudiante?: { cedula?: string; correo?: string };
        }>,
        convocatoria
      ),
    [padron, usuarios, postulaciones, convocatoria]
  );

  const visibles = useMemo(() => {
    const q = busqueda.toLowerCase().trim();
    return filas.filter((fila) => {
      if (filtro === 'elegibles' && !fila.elegibilidad.elegible) return false;
      if (filtro === 'no-elegibles' && (fila.elegibilidad.elegible || fila.activo === false)) return false;
      if (filtro === 'inactivos' && fila.activo !== false) return false;
      if (!q) return true;
      return `${fila.nombreCompleto} ${fila.cedula} ${fila.email} ${fila.carrera}`.toLowerCase().includes(q);
    });
  }, [filas, filtro, busqueda]);

  const abrirNuevo = () => {
    setFormulario({ ...FORMULARIO_VACIO });
    setEditando(false);
    setMensaje(null);
  };

  const abrirEdicion = (fila: FilaPadron) => {
    setFormulario({
      cedula: fila.cedula,
      nombreCompleto: fila.nombreCompleto,
      email: fila.email,
      carrera: fila.carrera,
      facultad: fila.facultad,
      periodo: fila.periodo,
      genero: fila.genero,
      matriculaVigente: fila.matriculaVigente,
      estadoAcademico: fila.estadoAcademico,
      requiereAccesibilidad: fila.requiereAccesibilidad,
      discapacidad: fila.discapacidad,
      grupoVulnerable: fila.grupoVulnerable || '',
      observaciones: fila.observaciones || ''
    });
    setEditando(true);
    setMensaje(null);
  };

  const actualizarCampo = <K extends keyof FormularioState>(campo: K, valor: FormularioState[K]) => {
    setFormulario((prev) => (prev ? { ...prev, [campo]: valor } : prev));
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formulario) return;
    setBusy(true);
    setMensaje(null);

    try {
      const response = await fetch('/api/padron/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estudiante: formulario })
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        setMensaje({
          tipo: 'error',
          texto: (data.errores && data.errores.length > 0 ? data.errores.join(' ') : data.message) || 'No fue posible guardar.'
        });
        return;
      }

      onPadronChange(data.padron as PadronEstudiante[]);
      setMensaje({ tipo: 'ok', texto: data.message });
      setFormulario(null);
    } catch {
      setMensaje({ tipo: 'error', texto: 'Error de red al guardar el registro.' });
    } finally {
      setBusy(false);
    }
  };

  const cambiarEstado = async (fila: FilaPadron, accion: 'baja' | 'alta') => {
    const confirmar =
      accion === 'baja'
        ? `¿Dar de baja a ${fila.nombreCompleto}? Dejará de ser elegible para postular.`
        : `¿Reactivar a ${fila.nombreCompleto} en el padrón?`;
    if (!window.confirm(confirmar)) return;

    setBusy(true);
    try {
      const response = await fetch('/api/padron/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cedula: fila.cedula, accion })
      });
      const data = await response.json();
      if (data.success) {
        onPadronChange(data.padron as PadronEstudiante[]);
        setMensaje({ tipo: 'ok', texto: data.message });
      } else {
        setMensaje({ tipo: 'error', texto: data.message || 'No fue posible actualizar.' });
      }
    } catch {
      setMensaje({ tipo: 'error', texto: 'Error de red al actualizar el registro.' });
    } finally {
      setBusy(false);
    }
  };

  const importar = async () => {
    const filasCsv = parseCsv(csv);
    if (filasCsv.length === 0) {
      setMensaje({ tipo: 'error', texto: 'El CSV no contiene filas de datos (debe incluir una fila de cabeceras).' });
      return;
    }

    setBusy(true);
    setErroresImport([]);
    try {
      const response = await fetch('/api/padron/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estudiantes: filasCsv })
      });
      const data = await response.json();

      if (data.padron) onPadronChange(data.padron as PadronEstudiante[]);

      if (data.success) {
        setMensaje({ tipo: 'ok', texto: data.message });
        setErroresImport(data.errores || []);
        setCsv('');
        setImportOpen(false);
      } else {
        setMensaje({ tipo: 'error', texto: data.message || 'La importación falló.' });
        setErroresImport(data.errores || []);
      }
    } catch {
      setMensaje({ tipo: 'error', texto: 'Error de red durante la importación.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="admin-content-view">
      <div className="view-header">
        <div>
          <h1>Padrón de Estudiantes Matriculados</h1>
          <p>
            Registra manualmente a los estudiantes verificados por Secretaría. El padrón define quién puede postular y
            aporta el género y la accesibilidad que usa el motor de compatibilidad.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            type="button"
            className="btn-inspect"
            onClick={() => {
              setImportOpen(true);
              setMensaje(null);
              setErroresImport([]);
            }}
            style={{ backgroundColor: '#FFFFFF', border: '1px solid #D1D5DB', color: '#111827', padding: '9px 16px' }}
          >
            Importar CSV
          </button>
          <button
            type="button"
            className="btn-inspect"
            onClick={abrirNuevo}
            style={{ backgroundColor: '#0F172A', border: '1px solid #0F172A', color: '#FFFFFF', padding: '9px 16px' }}
          >
            + Registrar estudiante
          </button>
        </div>
      </div>

      {mensaje && (
        <div
          style={{
            marginBottom: '16px',
            padding: '11px 14px',
            fontSize: '12.5px',
            fontWeight: 600,
            border: '1px solid',
            background: mensaje.tipo === 'ok' ? '#F0FDF4' : '#FEF2F2',
            borderColor: mensaje.tipo === 'ok' ? '#86EFAC' : '#FECACA',
            color: mensaje.tipo === 'ok' ? '#166534' : '#B91C1C'
          }}
        >
          {mensaje.texto}
        </div>
      )}

      {erroresImport.length > 0 && (
        <div style={{ marginBottom: '16px', padding: '12px 14px', background: '#FFFBEB', border: '1px solid #FDE68A', color: '#92400E', fontSize: '12px' }}>
          <strong style={{ display: 'block', marginBottom: '6px' }}>Filas con errores (no se guardaron):</strong>
          {erroresImport.map((error) => (
            <div key={`${error.fila}-${error.mensaje}`}>
              Fila {error.fila}: {error.mensaje}
            </div>
          ))}
        </div>
      )}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-info">
            <span>Registrados</span>
            <h2>{resumen.total}</h2>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-info">
            <span>Elegibles ahora</span>
            <h2>{resumen.elegibles}</h2>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-info">
            <span>Ya residentes</span>
            <h2>{resumen.residentes}</h2>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-info">
            <span>Matrícula vigente</span>
            <h2>{resumen.conMatricula}</h2>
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
            placeholder="Buscar por nombre, cédula, correo o carrera..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>

        <div className="filter-tags">
          {(
            [
              ['todos', `Todos (${filas.length})`],
              ['elegibles', `Elegibles (${resumen.elegibles})`],
              ['no-elegibles', `Con restricción (${Math.max(0, resumen.activos - resumen.elegibles)})`],
              ['inactivos', `Inactivos (${filas.length - resumen.activos})`]
            ] as Array<[FiltroPadron, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`filter-btn ${filtro === key ? 'active' : ''}`}
              onClick={() => setFiltro(key)}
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
              <th>Periodo</th>
              <th>Matrícula</th>
              <th>Género</th>
              <th>Elegibilidad</th>
              <th style={{ textAlign: 'right' }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {visibles.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '50px 20px', color: '#64748B' }}>
                  <strong style={{ fontSize: '15px', color: '#1E293B', display: 'block', marginBottom: '6px' }}>
                    No hay registros que coincidan
                  </strong>
                  <span style={{ fontSize: '12.5px' }}>
                    Ajusta la búsqueda o registra un nuevo estudiante en el padrón.
                  </span>
                </td>
              </tr>
            ) : (
              visibles.map((fila) => (
                <tr key={fila.cedula} style={fila.activo === false ? { opacity: 0.65 } : undefined}>
                  <td>
                    <div className="student-meta">
                      <strong>{fila.nombreCompleto}</strong>
                      <span>{fila.email}</span>
                    </div>
                  </td>
                  <td>
                    <span style={{ fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontWeight: 600, color: '#111827' }}>
                      {fila.cedula}
                    </span>
                  </td>
                  <td>
                    <span style={{ fontSize: '12.5px' }}>{fila.carrera}</span>
                    <span style={{ display: 'block', fontSize: '11px', color: '#94A3B8' }}>{fila.facultad}</span>
                  </td>
                  <td>
                    <span style={{ fontSize: '12px', color: '#64748B' }}>{fila.periodo}</span>
                  </td>
                  <td>
                    {fila.matriculaVigente ? (
                      <span style={{ ...chipBase, background: '#F0FDF4', borderColor: '#86EFAC', color: '#166534' }}>Vigente</span>
                    ) : (
                      <span style={{ ...chipBase, background: '#FEF2F2', borderColor: '#FECACA', color: '#B91C1C' }}>No vigente</span>
                    )}
                  </td>
                  <td>
                    <span style={{ fontSize: '12px', color: '#334155', fontWeight: 600 }}>{fila.genero}</span>
                    {fila.requiereAccesibilidad && (
                      <span style={{ display: 'block', fontSize: '10.5px', color: '#B45309', fontWeight: 700 }}>
                        ♿ Accesibilidad
                      </span>
                    )}
                  </td>
                  <td>
                    <ChipElegibilidad fila={fila} />
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div className="action-buttons" style={{ justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn-inspect"
                        disabled={busy}
                        onClick={() => abrirEdicion(fila)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="btn-inspect"
                        disabled={busy}
                        onClick={() => cambiarEstado(fila, fila.activo === false ? 'alta' : 'baja')}
                        style={{ color: fila.activo === false ? '#166534' : '#B91C1C' }}
                      >
                        {fila.activo === false ? 'Reactivar' : 'Dar de baja'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <p style={{ marginTop: '12px', fontSize: '11.5px', color: '#64748B' }}>
        Las cuentas nuevas se habilitan automáticamente en modo demo con la contraseña <strong>contraUSER123</strong>.
        Verificador actual: <strong>{adminEmail}</strong>.
      </p>

      {/* Modal de alta / edición */}
      {formulario && (
        <div
          className="admin-modal-overlay active"
          style={{ zIndex: 999999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setFormulario(null);
          }}
        >
          <form
            onSubmit={guardar}
            style={{ background: '#FFFFFF', width: '100%', maxWidth: '720px', maxHeight: '90vh', overflowY: 'auto', border: '1px solid #111827', boxShadow: '0 20px 40px rgba(0,0,0,0.35)' }}
          >
            <div style={{ background: '#0F172A', color: '#FFFFFF', padding: '16px 22px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong style={{ fontSize: '15px' }}>{editando ? 'Editar registro del padrón' : 'Registrar estudiante en el padrón'}</strong>
                <p style={{ margin: '3px 0 0', fontSize: '11.5px', color: '#94A3B8' }}>
                  Datos verificados contra Secretaría / Bienestar Estudiantil
                </p>
              </div>
              <button type="button" onClick={() => setFormulario(null)} style={{ background: 'transparent', border: 'none', color: '#94A3B8', fontSize: '18px', cursor: 'pointer' }}>
                ✕
              </button>
            </div>

            <div style={{ padding: '18px 22px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <div>
                <label style={labelStyle}>Cédula *</label>
                <input
                  style={{ ...inputStyle, background: editando ? '#F1F5F9' : '#FFFFFF' }}
                  value={formulario.cedula}
                  maxLength={10}
                  disabled={editando}
                  onChange={(e) => actualizarCampo('cedula', e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="1311111111"
                />
              </div>
              <div>
                <label style={labelStyle}>Género *</label>
                <select style={inputStyle} value={formulario.genero} onChange={(e) => actualizarCampo('genero', e.target.value as Genero)}>
                  <option value="Femenino">Femenino</option>
                  <option value="Masculino">Masculino</option>
                </select>
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <label style={labelStyle}>Nombre completo *</label>
                <input style={inputStyle} value={formulario.nombreCompleto} onChange={(e) => actualizarCampo('nombreCompleto', e.target.value)} placeholder="Andrea Belén Vera Loor" />
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <label style={labelStyle}>Correo institucional *</label>
                <input style={inputStyle} type="email" value={formulario.email} onChange={(e) => actualizarCampo('email', e.target.value)} placeholder="nombre.apellido@live.uleam.edu.ec" />
              </div>
              <div>
                <label style={labelStyle}>Carrera *</label>
                <input style={inputStyle} value={formulario.carrera} onChange={(e) => actualizarCampo('carrera', e.target.value)} placeholder="Trabajo Social" />
              </div>
              <div>
                <label style={labelStyle}>Periodo</label>
                <input style={inputStyle} value={formulario.periodo} onChange={(e) => actualizarCampo('periodo', e.target.value)} placeholder="2026-2" />
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <label style={labelStyle}>Facultad</label>
                <input style={inputStyle} value={formulario.facultad} onChange={(e) => actualizarCampo('facultad', e.target.value)} placeholder="Facultad de Ciencias Sociales, Derecho y Bienestar" />
              </div>
              <div>
                <label style={labelStyle}>Estado académico</label>
                <select style={inputStyle} value={formulario.estadoAcademico} onChange={(e) => actualizarCampo('estadoAcademico', e.target.value)}>
                  <option value="Regular">Regular</option>
                  <option value="Condicional">Condicional</option>
                  <option value="Sancionado">Sancionado</option>
                  <option value="Egresado">Egresado</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Grupo vulnerable (opcional)</label>
                <select style={inputStyle} value={formulario.grupoVulnerable} onChange={(e) => actualizarCampo('grupoVulnerable', e.target.value)}>
                  <option value="">Sin registrar</option>
                  <option value="movilidad">Movilidad humana</option>
                  <option value="pueblos">Pueblos y nacionalidades</option>
                  <option value="discapacidad">Discapacidad</option>
                </select>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', fontWeight: 600, color: '#334155' }}>
                <input type="checkbox" checked={formulario.matriculaVigente} onChange={(e) => actualizarCampo('matriculaVigente', e.target.checked)} />
                Matrícula vigente
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', fontWeight: 600, color: '#334155' }}>
                <input type="checkbox" checked={formulario.requiereAccesibilidad} onChange={(e) => actualizarCampo('requiereAccesibilidad', e.target.checked)} />
                Requiere accesibilidad
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', fontWeight: 600, color: '#334155' }}>
                <input type="checkbox" checked={formulario.discapacidad} onChange={(e) => actualizarCampo('discapacidad', e.target.checked)} />
                Acredita discapacidad
              </label>
              <div style={{ gridColumn: 'span 2' }}>
                <label style={labelStyle}>Observaciones internas</label>
                <textarea rows={2} style={inputStyle} value={formulario.observaciones} onChange={(e) => actualizarCampo('observaciones', e.target.value)} placeholder="Notas del verificador (no visibles para el postulante)" />
              </div>
            </div>

            <div style={{ padding: '12px 22px', borderTop: '1px solid #E2E8F0', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button type="button" className="btn-inspect" onClick={() => setFormulario(null)} style={{ padding: '9px 18px' }}>
                Cancelar
              </button>
              <button type="submit" disabled={busy} className="btn-admin-approve" style={{ padding: '9px 20px' }}>
                {busy ? 'Guardando...' : editando ? 'Guardar cambios' : 'Registrar en padrón'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal de importación CSV */}
      {importOpen && (
        <div
          className="admin-modal-overlay active"
          style={{ zIndex: 999999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setImportOpen(false);
          }}
        >
          <div style={{ background: '#FFFFFF', width: '100%', maxWidth: '760px', maxHeight: '90vh', overflowY: 'auto', border: '1px solid #111827', boxShadow: '0 20px 40px rgba(0,0,0,0.35)' }}>
            <div style={{ background: '#0F172A', color: '#FFFFFF', padding: '16px 22px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong style={{ fontSize: '15px' }}>Importar padrón desde CSV</strong>
                <p style={{ margin: '3px 0 0', fontSize: '11.5px', color: '#94A3B8' }}>
                  Pega el listado de Secretaría. La primera línea debe contener las cabeceras.
                </p>
              </div>
              <button type="button" onClick={() => setImportOpen(false)} style={{ background: 'transparent', border: 'none', color: '#94A3B8', fontSize: '18px', cursor: 'pointer' }}>
                ✕
              </button>
            </div>

            <div style={{ padding: '18px 22px' }}>
              <p style={{ fontSize: '12px', color: '#475569', marginTop: 0 }}>
                Cabeceras aceptadas (separador coma o punto y coma):
              </p>
              <pre style={{ background: '#F1F5F9', border: '1px solid #E2E8F0', padding: '10px 12px', fontSize: '11px', overflowX: 'auto', margin: '0 0 14px' }}>
                {CAMPOS_CSV}
              </pre>
              <textarea
                rows={10}
                value={csv}
                onChange={(e) => setCsv(e.target.value)}
                placeholder={`${CAMPOS_CSV}\n1312345678,Ana Lucía Reyes Ponce,e1312345678@live.uleam.edu.ec,Medicina,Facultad de Ciencias de la Salud,2026-2,Femenino,true,Regular,false,false`}
                style={{ width: '100%', padding: '12px', fontSize: '12px', fontFamily: "'JetBrains Mono', ui-monospace, monospace", border: '1px solid #D1D5DB', outline: 'none', resize: 'vertical' }}
              />
              <p style={{ fontSize: '11.5px', color: '#64748B', marginBottom: 0 }}>
                Los estudiantes nuevos quedan habilitados para iniciar sesión en modo demo. Las filas inválidas se
                reportan y no se guardan.
              </p>
            </div>

            <div style={{ padding: '12px 22px', borderTop: '1px solid #E2E8F0', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button type="button" className="btn-inspect" onClick={() => setImportOpen(false)} style={{ padding: '9px 18px' }}>
                Cancelar
              </button>
              <button type="button" disabled={busy} className="btn-admin-approve" onClick={importar} style={{ padding: '9px 20px' }}>
                {busy ? 'Importando...' : 'Importar registros'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
