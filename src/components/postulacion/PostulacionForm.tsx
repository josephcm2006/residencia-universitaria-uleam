import React, { useEffect, useMemo, useRef, useState } from 'react';
import '@styles/components/convivencia.css';
import { validarPostulacionCompleta } from '@lib/validators/postulacion/administradorErrores.js';
import { validarArchivoIndividual } from '@lib/validators/postulacion/validadorArchivos.js';
import ConvivenciaModal, { type CondicionesConvivencia } from './ConvivenciaModal';
import PostulationErrorModal from './PostulationErrorModal.jsx';
import AnimacionPostulacion from './AnimacionPostulacion.jsx';

export interface EstudianteProp {
  nombre: string;
  nombreCorto: string;
  rol: string;
  correo: string;
  cedula: string;
  carrera: string;
  iniciales: string;
}

export interface PostulacionExistenteResumen {
  cedula?: string;
  correo?: string;
  id?: string;
  estado?: string;
}

interface ArchivoMeta {
  tipo: string;
  nombreArchivo: string;
  tamano: string;
  tipoMime: string;
  fechaCarga: string;
}

type ArchivoKey =
  | 'file_cedula'
  | 'file_matricula'
  | 'file_hogar'
  | 'file_ingresos'
  | 'file_egresos'
  | 'file_accesibilidad';

interface Props {
  estudiante: EstudianteProp;
  postulacionesExistentes: PostulacionExistenteResumen[];
}

const DRAFT_STORAGE_KEY = 'postulacion_borrador_uleam';

function FileUploadRow({
  inputId,
  name,
  docType,
  title,
  defaultDesc,
  archivo,
  onSelect,
}: {
  inputId: string;
  name: ArchivoKey;
  docType: string;
  title: string;
  defaultDesc: string;
  archivo?: ArchivoMeta;
  onSelect: (key: ArchivoKey, docType: string, file: File | null) => void;
}) {
  return (
    <div className="file-row">
      <div className="file-info">
        <div className="icon-doc">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M14 2H6v20h12V8z" />
            <polyline points="14 2 14 8 20 8" />
          </svg>
        </div>
        <div>
          <strong>{title}</strong>
          <span
            className="file-desc"
            style={archivo ? { color: '#1F7A4C', fontWeight: 600 } : undefined}
          >
            {archivo ? `📄 ${archivo.nombreArchivo} (${archivo.tamano}) — Listo` : defaultDesc}
          </span>
        </div>
      </div>
      <div className="file-actions">
        <span className={`file-status ${archivo ? 'uploaded' : ''}`}>
          {archivo ? '✓ Archivo cargado' : 'Sin archivo'}
        </span>
        <label htmlFor={inputId} className="file-upload-btn">
          📁 Seleccionar archivo
        </label>
        <input
          type="file"
          id={inputId}
          name={name}
          accept=".pdf,.jpg,.jpeg,.png"
          className="file-hidden-input"
          onChange={(e) => onSelect(name, docType, e.target.files?.[0] ?? null)}
        />
      </div>
    </div>
  );
}

function getConvivenciaChips(data: CondicionesConvivencia | null) {
  if (!data?.configurado) return [];
  const chips: Array<{ label: string; tone?: 'alert' | 'health' }> = [];

  if (data.mascotas === 'sin_mascotas') chips.push({ label: 'Habitación libre de mascotas', tone: 'alert' });
  else if (data.mascotas === 'posee_asistencia') chips.push({ label: 'Usuario con animal de asistencia', tone: 'health' });
  else if (data.mascotas === 'tolera_asistencia') chips.push({ label: 'Tolerante con animales de asistencia' });

  if (data.climatizacion === 'frio') chips.push({ label: 'A/C Frío continuo (18°C-20°C)' });
  else if (data.climatizacion === 'ventilador') chips.push({ label: 'Solo ventilador / Sensible' });
  else chips.push({ label: 'A/C Templado (22°C-24°C)' });

  if (data.audio === 'audifonos') chips.push({ label: 'Audífonos obligatorios' });
  else chips.push({ label: 'Volumen moderado flexible' });

  if (data.humo === 'no_tolera') chips.push({ label: '100% Libre de humo y vapor' });
  else if (data.humo === 'vapeador') chips.push({ label: 'Vapeador ocasional' });
  else chips.push({ label: 'Tolerante en exteriores' });

  if (data.salud?.refrigeracionMedica) chips.push({ label: 'Refrigeración médica', tone: 'health' });
  if (data.salud?.alergiaAlimentos) chips.push({ label: 'Alergia alimentaria severa', tone: 'alert' });
  if (data.salud?.sensibilidadOlores) chips.push({ label: 'Sensible a olores/químicos' });

  return chips;
}

export default function PostulacionForm({ estudiante, postulacionesExistentes }: Props) {
  const [nombre, setNombre] = useState(estudiante.nombre);
  const [carrera, setCarrera] = useState(estudiante.carrera);
  const [integrantes, setIntegrantes] = useState('');
  const [dependientes, setDependientes] = useState('');
  const [ref1Nombre, setRef1Nombre] = useState('');
  const [ref1Parentesco, setRef1Parentesco] = useState('');
  const [ref1Telefono, setRef1Telefono] = useState('');
  const [ref2Nombre, setRef2Nombre] = useState('');
  const [ref2Parentesco, setRef2Parentesco] = useState('');
  const [ref2Telefono, setRef2Telefono] = useState('');
  const [ingresoMensual, setIngresoMensual] = useState('');
  const [egresosMensuales, setEgresosMensuales] = useState('');
  const [accesibilidad, setAccesibilidad] = useState('');
  const [grupoVulnerable, setGrupoVulnerable] = useState('');
  const [consentimientos, setConsentimientos] = useState({
    autenticidad: false,
    tratamientoDatos: false,
    reglamento: false,
  });
  const [condicionesConvivencia, setCondicionesConvivencia] = useState<CondicionesConvivencia | null>(null);
  const [archivos, setArchivos] = useState<Partial<Record<ArchivoKey, ArchivoMeta>>>({});

  const [convModalOpen, setConvModalOpen] = useState(false);
  const [jsonModalOpen, setJsonModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 3500);
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (draft.hogar?.integrantes) setIntegrantes(draft.hogar.integrantes);
      if (draft.hogar?.dependientes) setDependientes(draft.hogar.dependientes);
      if (Array.isArray(draft.referencias)) {
        if (draft.referencias[0]) {
          setRef1Nombre(draft.referencias[0].nombre || '');
          setRef1Parentesco(draft.referencias[0].parentesco || '');
          setRef1Telefono(draft.referencias[0].telefono || '');
        }
        if (draft.referencias[1]) {
          setRef2Nombre(draft.referencias[1].nombre || '');
          setRef2Parentesco(draft.referencias[1].vinculo || '');
          setRef2Telefono(draft.referencias[1].telefono || '');
        }
      }
      if (draft.situacionEconomica?.ingresoMensualHogar) {
        setIngresoMensual(draft.situacionEconomica.ingresoMensualHogar);
      }
      if (draft.situacionEconomica?.egresosMensuales) {
        setEgresosMensuales(draft.situacionEconomica.egresosMensuales);
      }
      if (draft.accesibilidad?.necesidad) setAccesibilidad(draft.accesibilidad.necesidad);
      if (draft.accesibilidad?.grupoVulnerable) setGrupoVulnerable(draft.accesibilidad.grupoVulnerable);
      if (draft.condicionesConvivencia?.configurado) {
        setCondicionesConvivencia(draft.condicionesConvivencia);
      }
    } catch {
      // Ignorar borradores corruptos
    }
  }, []);

  const payload = useMemo(
    () => ({
      estudiante: {
        nombre: nombre.trim(),
        carrera: carrera.trim(),
        correo: estudiante.correo.trim(),
        cedula: estudiante.cedula.trim(),
      },
      hogar: { integrantes, dependientes },
      referencias: [
        { tipo: 'Emergencia / Familiar', nombre: ref1Nombre, parentesco: ref1Parentesco, telefono: ref1Telefono },
        { tipo: 'Personal / Académica', nombre: ref2Nombre, vinculo: ref2Parentesco, telefono: ref2Telefono },
      ],
      situacionEconomica: { ingresoMensualHogar: ingresoMensual, egresosMensuales },
      accesibilidad: { necesidad: accesibilidad, grupoVulnerable },
      habitacionPreferencia: {
        tipo: 'Habitación Estándar Compartida',
        ubicacion: 'Edificio A · Campus Matriz',
        periodo: '2026-2',
      },
      consentimientos,
      condicionesConvivencia,
      archivosAdjuntos: archivos,
      ultimaActualizacion: new Date().toLocaleString(),
    }),
    [
      nombre,
      carrera,
      estudiante.correo,
      estudiante.cedula,
      integrantes,
      dependientes,
      ref1Nombre,
      ref1Parentesco,
      ref1Telefono,
      ref2Nombre,
      ref2Parentesco,
      ref2Telefono,
      ingresoMensual,
      egresosMensuales,
      accesibilidad,
      grupoVulnerable,
      consentimientos,
      condicionesConvivencia,
      archivos,
    ]
  );

  // Cálculo reactivo de progreso y etapas
  const identidadOk = Boolean(archivos.file_cedula && archivos.file_matricula);
  const hogarOk = Boolean(integrantes.trim() && archivos.file_hogar);
  const socioOk = Boolean(ingresoMensual.trim() && archivos.file_ingresos);
  const consentimientoOk =
    consentimientos.autenticidad && consentimientos.tratamientoDatos && consentimientos.reglamento;

  const progressPercent = useMemo(() => {
    let puntos = 2;
    if (archivos.file_cedula) puntos += 1;
    if (archivos.file_matricula) puntos += 1;
    if (integrantes.trim()) puntos += 1;
    if (archivos.file_hogar) puntos += 1;
    if (ingresoMensual.trim()) puntos += 1;
    if (archivos.file_ingresos) puntos += 1;
    if (consentimientoOk) puntos += 2;
    else if (consentimientos.autenticidad || consentimientos.tratamientoDatos) puntos += 1;
    if (condicionesConvivencia?.configurado) puntos += 1;
    return Math.min(100, Math.round((puntos / 11) * 100));
  }, [archivos, integrantes, ingresoMensual, consentimientos, consentimientoOk, condicionesConvivencia]);

  const emitErrorModal = (detail: {
    titulo: string;
    mensaje: string;
    errores: string[];
    esDuplicado?: boolean;
  }) => {
    window.dispatchEvent(new CustomEvent('abrir-modal-error-postulacion', { detail }));
  };

  const handleFileSelect = (key: ArchivoKey, docType: string, file: File | null) => {
    if (!file) {
      setArchivos((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      return;
    }

    const errorArchivo = validarArchivoIndividual(file, docType);
    if (errorArchivo) {
      emitErrorModal({ titulo: 'Archivo No Válido', mensaje: errorArchivo, errores: [] });
      setArchivos((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      return;
    }

    const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
    setArchivos((prev) => ({
      ...prev,
      [key]: {
        tipo: docType,
        nombreArchivo: file.name,
        tamano: `${sizeMB} MB`,
        tipoMime: file.type || 'application/octet-stream',
        fechaCarga: new Date().toISOString(),
      },
    }));
    showToast(`Archivo cargado: ${file.name}`);
  };

  const handleSaveDraft = () => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
      showToast('Borrador guardado localmente con éxito.');
    } catch {
      showToast('Datos listos en memoria.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const validacion = validarPostulacionCompleta(payload, archivos, postulacionesExistentes);
    if (!validacion.esValido) {
      emitErrorModal({
        titulo: validacion.esDuplicado ? 'Postulación Ya Registrada' : 'Requisitos Incompletos',
        mensaje: validacion.esDuplicado
          ? validacion.primerError || ''
          : 'Para procesar tu postulación a la residencia, por favor completa o corrige los siguientes puntos:',
        errores: validacion.esDuplicado ? [] : validacion.errores,
        esDuplicado: validacion.esDuplicado,
      });
      return;
    }

    window.dispatchEvent(new CustomEvent('iniciar-envio-postulacion'));
    setSubmitting(true);

    try {
      const response = await fetch('/api/postulaciones/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();

      if (!result.success && result.duplicado) {
        window.dispatchEvent(new CustomEvent('cerrar-modal-exito-postulacion'));
        emitErrorModal({
          titulo: 'Postulación Ya Registrada',
          mensaje: result.message,
          errores: [],
          esDuplicado: true,
        });
        return;
      }

      if (result.success) {
        window.dispatchEvent(
          new CustomEvent('postulacion-exitosa', { detail: { codigo: result.postulacion.id } })
        );
        try {
          localStorage.setItem('postulacion_final_uleam', JSON.stringify(result.postulacion));
        } catch {}
        window.setTimeout(() => {
          if (!window.location.pathname.includes('/postulado')) {
            window.location.href = `/postulado?id=${encodeURIComponent(result.postulacion.id)}`;
          }
        }, 1800);
        return;
      }

      window.dispatchEvent(new CustomEvent('cerrar-modal-exito-postulacion'));
      emitErrorModal({
        titulo: 'Error en la Postulación',
        mensaje: result.message || 'Ocurrió un problema registrando tu postulación.',
        errores: [],
      });
    } catch {
      window.dispatchEvent(new CustomEvent('cerrar-modal-exito-postulacion'));
      emitErrorModal({
        titulo: 'Error de Red',
        mensaje: 'No fue posible conectar con el servidor institucional. Por favor intenta nuevamente.',
        errores: [],
      });
    } finally {
      setSubmitting(false);
    }
  };

  const convivenciaChips = getConvivenciaChips(condicionesConvivencia);

  return (
    <>
      <PostulationErrorModal />
      <AnimacionPostulacion />

      <section className="progress-strip">
        <div className="progress-container">
          <div className="progress-left">
            <strong>Progreso general</strong>
            <div className="progress-bar-track">
              <div className="progress-bar-fill" style={{ width: `${progressPercent}%` }} />
            </div>
            <span className="progress-percent">{progressPercent}%</span>
          </div>
          <div className="deadline-pill">
            <span>Fecha límite: 30 oct 2026 · 17:00</span>
          </div>
        </div>
      </section>

      {toastMsg && (
        <div
          id="save-toast"
          style={{
            display: 'flex',
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            background: '#18181B',
            color: '#ffffff',
            padding: '14px 20px',
            fontSize: '13px',
            fontWeight: 600,
            boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
            zIndex: 99999,
            borderLeft: '4px solid #1F7A4C',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <span>{toastMsg}</span>
        </div>
      )}

      <main className="form-wrapper">
        <div className="form-header-row">
          <div>
            <h2>Formulario de solicitud de residencia</h2>
            <p>
              Aceptamos archivos en PDF, JPG o PNG de hasta 10 MB. Completa los campos correspondientes a tu situación.
            </p>
          </div>
          <button type="button" className="btn-outline" onClick={handleSaveDraft}>
            Guardar borrador
          </button>
        </div>

        <form id="form-postulacion" onSubmit={handleSubmit} noValidate>
          {/* 1. Datos personales */}
          <section className="form-section">
            <div className="section-head">
              <div className="icon-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </div>
              <div>
                <h3>Datos personales y académicos</h3>
                <p>Información verificada automáticamente desde tu cuenta institucional ULEAM.</p>
              </div>
            </div>
            <div className="grid-3">
              <div className="field-group">
                <label>Nombre completo</label>
                <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} />
              </div>
              <div className="field-group">
                <label>Carrera y semestre</label>
                <input type="text" value={carrera} onChange={(e) => setCarrera(e.target.value)} />
              </div>
              <div className="field-group">
                <label>Correo institucional</label>
                <input
                  type="email"
                  value={estudiante.correo}
                  readOnly
                  style={{ backgroundColor: '#F1F1F4', cursor: 'not-allowed' }}
                />
              </div>
            </div>
          </section>

          {/* 2. Identidad y matrícula */}
          <section className="form-section">
            <div className="section-head">
              <div className="icon-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="16" rx="0" />
                  <line x1="7" y1="8" x2="17" y2="8" />
                  <line x1="7" y1="12" x2="17" y2="12" />
                  <line x1="7" y1="16" x2="12" y2="16" />
                </svg>
              </div>
              <div>
                <h3>Identidad y matrícula</h3>
                <p>Adjunta tus documentos en formato legible por ambas caras.</p>
              </div>
            </div>
            <div className="file-list">
              <FileUploadRow
                inputId="input-file-cedula"
                name="file_cedula"
                docType="Cédula de identidad"
                title="Cédula de identidad (ambas caras)"
                defaultDesc="Formatos permitidos: PDF, JPG, PNG (Máx 10 MB)"
                archivo={archivos.file_cedula}
                onSelect={handleFileSelect}
              />
              <FileUploadRow
                inputId="input-file-matricula"
                name="file_matricula"
                docType="Certificado de matrícula"
                title="Certificado de matrícula vigente (Periodo 2026-2)"
                defaultDesc="Certificado descargado del sistema académico ULEAM"
                archivo={archivos.file_matricula}
                onSelect={handleFileSelect}
              />
            </div>
          </section>

          {/* 3. Composición del hogar */}
          <section className="form-section">
            <div className="section-head">
              <div className="icon-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <div>
                <h3>Composición del hogar</h3>
                <p>Indica la cantidad de integrantes de tu grupo familiar y las personas dependientes.</p>
              </div>
            </div>
            <div className="grid-2">
              <div className="field-group">
                <label>Cantidad total de personas que habitan en tu hogar</label>
                <input
                  type="text"
                  placeholder="Ej. 4 personas"
                  value={integrantes}
                  onChange={(e) => setIntegrantes(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label>Personas dependientes en el hogar (menores o adultos mayores)</label>
                <input
                  type="text"
                  placeholder="Ej. 2 personas"
                  value={dependientes}
                  onChange={(e) => setDependientes(e.target.value)}
                />
              </div>
            </div>
            <div className="file-list">
              <FileUploadRow
                inputId="input-file-declaracion-hogar"
                name="file_hogar"
                docType="Declaración de núcleo familiar"
                title="Declaración jurada de núcleo familiar"
                defaultDesc="Firma del representante o jefe de hogar (PDF o imagen)"
                archivo={archivos.file_hogar}
                onSelect={handleFileSelect}
              />
            </div>
          </section>

          {/* 4. Referencias */}
          <section className="form-section">
            <div className="section-head">
              <div className="icon-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
              </div>
              <div>
                <h3>Referencias y contacto de emergencia</h3>
                <p>Ingresa dos referencias de contacto con información verificable.</p>
              </div>
            </div>
            <div style={{ marginBottom: '20px' }}>
              <strong style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--gris-oscuro)', marginBottom: '10px', textTransform: 'uppercase' }}>
                Referencia 1 (Familiar o Contacto de Emergencia)
              </strong>
              <div className="grid-3">
                <div className="field-group">
                  <label>Nombre y apellido</label>
                  <input type="text" placeholder="Ej. Rosa Mendoza" value={ref1Nombre} onChange={(e) => setRef1Nombre(e.target.value)} />
                </div>
                <div className="field-group">
                  <label>Parentesco / Relación</label>
                  <input type="text" placeholder="Ej. Madre / Padre" value={ref1Parentesco} onChange={(e) => setRef1Parentesco(e.target.value)} />
                </div>
                <div className="field-group">
                  <label>Teléfono de contacto</label>
                  <input type="tel" placeholder="Ej. 098 123 4567" value={ref1Telefono} onChange={(e) => setRef1Telefono(e.target.value)} />
                </div>
              </div>
            </div>
            <div style={{ marginBottom: '20px' }}>
              <strong style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--gris-oscuro)', marginBottom: '10px', textTransform: 'uppercase' }}>
                Referencia 2 (Personal o Académica)
              </strong>
              <div className="grid-3">
                <div className="field-group">
                  <label>Nombre y apellido</label>
                  <input type="text" placeholder="Ej. Ing. Carlos Zambrano" value={ref2Nombre} onChange={(e) => setRef2Nombre(e.target.value)} />
                </div>
                <div className="field-group">
                  <label>Vínculo o Institución</label>
                  <input type="text" placeholder="Ej. Tutor / Docente ULEAM" value={ref2Parentesco} onChange={(e) => setRef2Parentesco(e.target.value)} />
                </div>
                <div className="field-group">
                  <label>Teléfono de contacto</label>
                  <input type="tel" placeholder="Ej. 099 765 4321" value={ref2Telefono} onChange={(e) => setRef2Telefono(e.target.value)} />
                </div>
              </div>
            </div>
          </section>

          {/* 5. Situación económica */}
          <section className="form-section">
            <div className="section-head">
              <div className="icon-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="12" y1="1" x2="12" y2="23" />
                  <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
              </div>
              <div>
                <h3>Ingresos, egresos y situación socioeconómica</h3>
                <p>Indica los montos aproximados de sustento mensual de tu núcleo familiar.</p>
              </div>
            </div>
            <div className="grid-2">
              <div className="field-group">
                <label>Ingreso total mensual del hogar ($ USD)</label>
                <input type="text" placeholder="Ej. 450.00" value={ingresoMensual} onChange={(e) => setIngresoMensual(e.target.value)} />
              </div>
              <div className="field-group">
                <label>Egresos o gastos mensuales estimados ($ USD)</label>
                <input type="text" placeholder="Ej. 380.00" value={egresosMensuales} onChange={(e) => setEgresosMensuales(e.target.value)} />
              </div>
            </div>
            <div className="file-list">
              <FileUploadRow
                inputId="input-file-ingresos"
                name="file_ingresos"
                docType="Comprobante de ingresos"
                title="Comprobante de ingresos familiares"
                defaultDesc="Rol de pagos, declaración de impuestos o certificado de ingresos"
                archivo={archivos.file_ingresos}
                onSelect={handleFileSelect}
              />
              <FileUploadRow
                inputId="input-file-egresos"
                name="file_egresos"
                docType="Planilla de servicios"
                title="Planilla de servicios básicos o sustento de egresos"
                defaultDesc="Planilla de luz, agua o contrato de arrendamiento reciente"
                archivo={archivos.file_egresos}
                onSelect={handleFileSelect}
              />
            </div>
          </section>

          {/* 6 y 7. Accesibilidad y Grupos prioritarios */}
          <section className="form-section">
            <div className="section-head">
              <div className="icon-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              </div>
              <div>
                <div className="title-with-tags">
                  <h3>Discapacidad o requerimientos de accesibilidad</h3>
                  <span className="mono-tag">Opcional</span>
                  <span className="mono-tag">Confidencial</span>
                </div>
                <p>Indica si requieres alguna adaptación o ajuste para tu estancia en la residencia.</p>
              </div>
            </div>
            <div className="field-group">
              <label>Describe tu necesidad de accesibilidad o movilidad reducida</label>
              <textarea
                rows={3}
                placeholder="Ej. Habitación en planta baja o con acceso a rampa/ascensor (opcional)..."
                value={accesibilidad}
                onChange={(e) => setAccesibilidad(e.target.value)}
              />
            </div>
            <div className="file-list">
              <FileUploadRow
                inputId="input-file-accesibilidad"
                name="file_accesibilidad"
                docType="Certificado de accesibilidad"
                title="Certificado médico o carné de discapacidad (Opcional)"
                defaultDesc="Carné CONADIS/MSP o certificado médico oficial"
                archivo={archivos.file_accesibilidad}
                onSelect={handleFileSelect}
              />
            </div>
          </section>

          <section className="form-section">
            <div className="section-head">
              <div className="icon-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <div>
                <div className="title-with-tags">
                  <h3>Pertenencia a grupos prioritarios</h3>
                  <span className="mono-tag">Opcional</span>
                  <span className="mono-tag">Confidencial</span>
                </div>
                <p>Respuesta voluntaria para programas de equidad y bienestar estudiantil.</p>
              </div>
            </div>
            <div className="field-group">
              <select value={grupoVulnerable} onChange={(e) => setGrupoVulnerable(e.target.value)}>
                <option value="">Selecciona una opción (opcional)</option>
                <option value="ninguno">Ninguno</option>
                <option value="movilidad">Movilidad humana</option>
                <option value="pueblos">Pueblos y nacionalidades indígenas / afroecuatoriano</option>
                <option value="no-responder">Prefiero no responder</option>
              </select>
              <small className="field-note">Solo personal de Bienestar Estudiantil tiene acceso a esta información.</small>
            </div>
          </section>

          {/* 8. Habitación y Condiciones de Convivencia */}
          <section className="form-section">
            <div className="section-head">
              <div className="icon-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" />
                </svg>
              </div>
              <div>
                <h3>Preferencia de habitación y periodo académico</h3>
                <p>La selección expresa preferencia y estará sujeta a disponibilidad tras la evaluación.</p>
              </div>
            </div>

            <div className="room-preview">
              <img src="/assets/images/apartamento-imagen.jpg" alt="Habitación Estándar" />
              <div className="room-info">
                <h4>Habitación Estándar Compartida</h4>
                <p>Edificio A · Campus Matriz Manta</p>
                <p>Periodo: 05 oct 2026 — 28 feb 2027</p>
                <span className="mono-tag">Disponible para postulación</span>
              </div>
            </div>

            <div className="convivencia-card-box">
              <div className="convivencia-card-head">
                <div className="convivencia-card-title">
                  <div className="convivencia-badge-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                      <circle cx="11" cy="7" r="4" />
                      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                    </svg>
                  </div>
                  <div>
                    <h4>Condiciones de Convivencia y Compatibilidad de Compañero</h4>
                    <p>
                      Indica tus restricciones sanitarias (enfermedades/alergias/mascotas), horarios de sueño y preferencias de clima para asignarte un compañero afín.
                    </p>
                  </div>
                </div>
                <div className={condicionesConvivencia?.configurado ? 'status-pill-complete' : 'status-pill-incomplete'}>
                  <span className="dot" />
                  <span className="text">
                    {condicionesConvivencia?.configurado
                      ? 'Condiciones configuradas (Listo)'
                      : 'Pendiente de configurar *'}
                  </span>
                </div>
              </div>

              {convivenciaChips.length > 0 && (
                <div className="convivencia-chips-list">
                  {convivenciaChips.map((chip) => (
                    <span key={chip.label} className={`conv-chip ${chip.tone ? `chip-${chip.tone}` : ''}`}>
                      {chip.label}
                    </span>
                  ))}
                </div>
              )}

              <div className="convivencia-card-footer">
                <button
                  type="button"
                  className="btn-config-convivencia"
                  onClick={() => setConvModalOpen(true)}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                  </svg>
                  <span>
                    {condicionesConvivencia?.configurado
                      ? 'Modificar Condiciones de Convivencia'
                      : 'Configurar Condiciones de Convivencia'}
                  </span>
                </button>
                <span className="convivencia-hint">
                  Requisito obligatorio para completar tu expediente de residencia.
                </span>
              </div>
            </div>
          </section>

          {/* 9. Declaraciones y consentimiento */}
          <section className="form-section">
            <h3>Declaraciones y consentimiento</h3>
            <div className="checkbox-list">
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={consentimientos.autenticidad}
                  onChange={(e) => setConsentimientos((p) => ({ ...p, autenticidad: e.target.checked }))}
                />
                <span>Declaro bajo juramento que toda la información y documentos ingresados son verídicos.</span>
              </label>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={consentimientos.tratamientoDatos}
                  onChange={(e) => setConsentimientos((p) => ({ ...p, tratamientoDatos: e.target.checked }))}
                />
                <span>Autorizo el tratamiento de mis datos personales para la evaluación de residencia universitaria.</span>
              </label>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={consentimientos.reglamento}
                  onChange={(e) => setConsentimientos((p) => ({ ...p, reglamento: e.target.checked }))}
                />
                <span>He leído y acepto cumplir el reglamento interno de la residencia universitaria ULEAM.</span>
              </label>
            </div>
            <div className="consent-links">
              <a href="#reglamento">Ver reglamento institucional</a>
              <a href="#politica">Política de privacidad</a>
            </div>
          </section>

          <div className="submit-bar">
            <span className="secure-text">🔒 Tus datos se gestionan mediante conexión institucional cifrada.</span>
            <div className="submit-actions">
              <button type="button" className="btn-outline" onClick={() => setJsonModalOpen(true)}>
                Ver datos en JSON
              </button>
              <button type="submit" className="btn-primary" disabled={submitting}>
                {submitting ? 'Enviando postulación...' : 'Guardar y Enviar postulación'}
              </button>
            </div>
          </div>

          {/* 10. Etapas de postulación */}
          <section className="form-section stages-section">
            <span className="stages-heading">ESTADO DE ETAPAS DE POSTULACIÓN</span>
            <div className="stages-list">
              <div className="stage-item">
                <div className="icon-stage">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12" /></svg>
                </div>
                <div className="stage-text">
                  <strong className="text-verde">1. Datos personales y académicos</strong>
                  <span className="text-verde">Verificado desde cuenta institucional</span>
                </div>
              </div>
              <div className="stage-item">
                <div className="icon-stage">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /></svg>
                </div>
                <div className="stage-text">
                  <strong className={identidadOk ? 'text-verde' : 'text-rojo'}>2. Identidad y matrícula</strong>
                  <span className={identidadOk ? 'text-verde' : 'text-rojo'}>
                    {identidadOk
                      ? 'Cédula y matrícula seleccionadas'
                      : archivos.file_cedula || archivos.file_matricula
                        ? '1 documento cargado, falta 1'
                        : 'Pendiente de subir cédula y matrícula'}
                  </span>
                </div>
              </div>
              <div className="stage-item">
                <div className="icon-stage">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /></svg>
                </div>
                <div className="stage-text">
                  <strong className={hogarOk ? 'text-verde' : 'text-rojo'}>3. Hogar y referencias</strong>
                  <span className={hogarOk ? 'text-verde' : 'text-rojo'}>
                    {hogarOk ? 'Información y soporte de hogar completo' : 'Pendiente de completar'}
                  </span>
                </div>
              </div>
              <div className="stage-item">
                <div className="icon-stage">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /></svg>
                </div>
                <div className="stage-text">
                  <strong className={socioOk ? 'text-verde' : 'text-rojo'}>4. Situación económica</strong>
                  <span className={socioOk ? 'text-verde' : 'text-rojo'}>
                    {socioOk ? 'Datos económicos y comprobantes registrados' : 'Pendiente de comprobantes'}
                  </span>
                </div>
              </div>
              <div className="stage-item">
                <div className="icon-stage">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /></svg>
                </div>
                <div className="stage-text">
                  <strong className={consentimientoOk ? 'text-verde' : 'text-rojo'}>5. Consentimiento y reglamento</strong>
                  <span className={consentimientoOk ? 'text-verde' : 'text-rojo'}>
                    {consentimientoOk ? 'Términos y reglamento aceptados' : 'Pendiente de aceptar términos'}
                  </span>
                </div>
              </div>
            </div>
            <div className="help-footer-box">
              <strong>¿Necesitas soporte técnico con tu solicitud?</strong>
              <p>residencia@uleam.edu.ec · 05 262 0288 ext. 114 · Departamento de Bienestar Estudiantil</p>
            </div>
          </section>
        </form>
      </main>

      <ConvivenciaModal
        isOpen={convModalOpen}
        initialValue={condicionesConvivencia}
        onClose={() => setConvModalOpen(false)}
        onSave={(data) => {
          setCondicionesConvivencia(data);
          setConvModalOpen(false);
          showToast('Condiciones de convivencia configuradas.');
        }}
      />

      {jsonModalOpen && (
        <div
          style={{
            display: 'flex',
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.7)',
            zIndex: 99999,
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setJsonModalOpen(false);
          }}
        >
          <div
            style={{
              background: '#ffffff',
              maxWidth: '600px',
              width: '100%',
              maxHeight: '85vh',
              borderRadius: '4px',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
            }}
          >
            <div style={{ padding: '16px 20px', background: '#18181B', color: '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '14px' }}>Datos de la Postulación (Estructura JSON)</strong>
              <button
                type="button"
                onClick={() => setJsonModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: '#ffffff', fontSize: '18px', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>
            <div style={{ padding: '20px', overflowY: 'auto', flex: 1 }}>
              <p style={{ fontSize: '12px', color: '#666', marginBottom: '12px' }}>
                Esta es la información que se recolecta de tus campos escritos y archivos seleccionados para ser guardada:
              </p>
              <pre style={{ background: '#F4F4F5', padding: '14px', fontSize: '12px', fontFamily: 'monospace', whiteSpace: 'pre-wrap', wordBreak: 'break-all', border: '1px solid #E4E4E7' }}>
                {JSON.stringify(payload, null, 2)}
              </pre>
            </div>
            <div style={{ padding: '14px 20px', background: '#FBFBF9', borderTop: '1px solid #E4E4E7', textAlign: 'right' }}>
              <button type="button" className="btn-primary" style={{ padding: '8px 18px', fontSize: '12px' }} onClick={() => setJsonModalOpen(false)}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
