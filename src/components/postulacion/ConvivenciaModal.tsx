import React, { useEffect, useState } from 'react';

export interface CondicionesConvivencia {
  configurado: boolean;
  mascotas: string;
  climatizacion: string;
  audio: string;
  humo: string;
  salud: {
    refrigeracionMedica: boolean;
    alergiaAlimentos: boolean;
    sensibilidadOlores: boolean;
  };
  fecha: string;
}

interface PillOption {
  value: string;
  title: string;
  desc: string;
  bgUrl: string;
}

interface RadioGroupConfig {
  num: number;
  key: 'mascotas' | 'climatizacion' | 'audio' | 'humo';
  title: string;
  subtitle: string;
  gridClass?: string;
  options: PillOption[];
}

const RADIO_GROUPS: RadioGroupConfig[] = [
  {
    num: 1,
    key: 'mascotas',
    title: 'Mascotas y Animales en la Residencia',
    subtitle: 'Indica tu situación respecto a la presencia o tenencia de animales en dormitorios.',
    options: [
      {
        value: 'sin_mascotas',
        title: 'Habitación libre de mascotas',
        desc: 'No tolero convivir con animales en el dormitorio (alergias a pelaje, asma o preferencia estricta).',
        bgUrl: '/assets/images/convivencia/sin_mascotas.jpg',
      },
      {
        value: 'tolera_asistencia',
        title: 'Tolerante con animales de asistencia',
        desc: 'Acepto compartir habitación con un compañero que requiera perro guía o animal de apoyo certificado.',
        bgUrl: '/assets/images/convivencia/mascotas.jpg',
      },
      {
        value: 'posee_asistencia',
        title: 'Soy usuario con animal de asistencia',
        desc: 'Cuento con perro guía o animal certificado con carné oficial (CONADIS / MSP / Certificado médico).',
        bgUrl: '/assets/images/convivencia/mascotas.jpg',
      },
    ],
  },
  {
    num: 2,
    key: 'climatizacion',
    title: 'Climatización y Temperatura (Clima Manta)',
    subtitle: 'En la Costa el uso del A/C es crucial para evitar discusiones de temperatura.',
    options: [
      {
        value: 'frio',
        title: 'Frío constante (18°C a 20°C)',
        desc: 'Uso del aire acondicionado toda la noche a baja temperatura.',
        bgUrl: '/assets/images/convivencia/aire_acondicionado.jpg',
      },
      {
        value: 'templado',
        title: 'Clima templado (22°C a 24°C)',
        desc: 'Temperatura fresca y equilibrada sin frío excesivo.',
        bgUrl: '/assets/images/convivencia/aire_acondicionado.jpg',
      },
      {
        value: 'ventilador',
        title: 'Solo ventilador / Sensible',
        desc: 'El aire acondicionado continuo me causa resfrío, congestión o dolor de garganta.',
        bgUrl: '/assets/images/convivencia/aire_acondicionado.jpg',
      },
    ],
  },
  {
    num: 3,
    key: 'audio',
    title: 'Estudio y Uso de Audio en el Dormitorio',
    subtitle: 'Criterio para respetar la concentración y el descanso mutuo.',
    gridClass: 'two-cols',
    options: [
      {
        value: 'audifonos',
        title: 'Audífonos obligatorios',
        desc: 'Siempre uso audífonos para escuchar música, videos, clases y llamadas en la habitación.',
        bgUrl: '/assets/images/convivencia/audifonos.jpg',
      },
      {
        value: 'moderado',
        title: 'Volumen moderado flexible',
        desc: 'Tolerancia al uso de altavoces a volumen bajo durante el día si no interrumpe.',
        bgUrl: '/assets/images/convivencia/audifonos.jpg',
      },
    ],
  },
  {
    num: 4,
    key: 'humo',
    title: 'Postura frente al Tabaco y Cigarrillo Electrónico',
    subtitle: 'Normativa institucional de campus libre de humo.',
    gridClass: 'three-cols',
    options: [
      {
        value: 'no_tolera',
        title: '100% Libre de humo',
        desc: 'No fumo ni vapeo y no tolero el olor a humo o vapor.',
        bgUrl: '/assets/images/convivencia/libre_humo.jpg',
      },
      {
        value: 'tolera_fuera',
        title: 'Tolerante en exteriores',
        desc: 'No fumo, pero tolero si el compañero lo hace en exteriores.',
        bgUrl: '/assets/images/convivencia/libre_humo.jpg',
      },
      {
        value: 'vapeador',
        title: 'Vapeador ocasional',
        desc: 'Vapeo únicamente en zonas abiertas designadas del campus.',
        bgUrl: '/assets/images/convivencia/libre_humo.jpg',
      },
    ],
  },
];

const SALUD_CHECKS: Array<{
  key: keyof CondicionesConvivencia['salud'];
  title: string;
  desc: string;
}> = [
  {
    key: 'refrigeracionMedica',
    title: 'Requiero refrigerador para medicamentos vitales',
    desc: 'Tratamiento con insulina u otros medicamentos que requieren cadena de frío.',
  },
  {
    key: 'alergiaAlimentos',
    title: 'Alergias alimentarias severas por contacto',
    desc: 'Celiaquía o alergia severa a frutos secos / mariscos por contaminación cruzada.',
  },
  {
    key: 'sensibilidadOlores',
    title: 'Sensibilidad respiratoria a olores penetrantes',
    desc: 'Intolerancia a inciensos, sahumerios o aromatizantes químicos concentrados.',
  },
];

interface Props {
  isOpen: boolean;
  initialValue: CondicionesConvivencia | null;
  onClose: () => void;
  onSave: (value: CondicionesConvivencia) => void;
}

export default function ConvivenciaModal({ isOpen, initialValue, onClose, onSave }: Props) {
  const [selections, setSelections] = useState({
    mascotas: initialValue?.mascotas || '',
    climatizacion: initialValue?.climatizacion || '',
    audio: initialValue?.audio || '',
    humo: initialValue?.humo || '',
  });
  const [salud, setSalud] = useState({
    refrigeracionMedica: Boolean(initialValue?.salud?.refrigeracionMedica),
    alergiaAlimentos: Boolean(initialValue?.salud?.alergiaAlimentos),
    sensibilidadOlores: Boolean(initialValue?.salud?.sensibilidadOlores),
  });
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSelections({
      mascotas: initialValue?.mascotas || '',
      climatizacion: initialValue?.climatizacion || '',
      audio: initialValue?.audio || '',
      humo: initialValue?.humo || '',
    });
    setSalud({
      refrigeracionMedica: Boolean(initialValue?.salud?.refrigeracionMedica),
      alergiaAlimentos: Boolean(initialValue?.salud?.alergiaAlimentos),
      sensibilidadOlores: Boolean(initialValue?.salud?.sensibilidadOlores),
    });
    setError(false);
  }, [isOpen, initialValue]);

  if (!isOpen) return null;

  const handleSave = () => {
    if (!selections.mascotas || !selections.climatizacion || !selections.audio || !selections.humo) {
      setError(true);
      return;
    }
    onSave({
      configurado: true,
      ...selections,
      salud,
      fecha: new Date().toISOString(),
    });
  };

  return (
    <div
      className="convivencia-modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="convivencia-modal-card">
        <div className="convivencia-modal-header">
          <div className="convivencia-header-title">
            <div className="icon-convivencia">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </div>
            <div>
              <h3>Condiciones y Preferencias de Convivencia</h3>
              <p>Configura tus normas de cohabitación y compatibilidad de habitación (Obligatorio).</p>
            </div>
          </div>
          <button type="button" className="btn-close-modal" onClick={onClose} aria-label="Cerrar modal">
            ✕
          </button>
        </div>

        <div className="convivencia-modal-body">
          <div className="convivencia-privacy-notice">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span>
              <strong>Protección de Datos y Convivencia Universitaria:</strong> Esta información es confidencial bajo la LOPDP y es gestionada exclusivamente por Bienestar Estudiantil para asignación armónica de dormitorios.
            </span>
          </div>

          {RADIO_GROUPS.map((group) => (
            <div key={group.key} className="convivencia-group">
              <div className="group-title">
                <span className="group-num">{group.num}</span>
                <div>
                  <h4>
                    {group.title} <span className="required-badge">* Requerido</span>
                  </h4>
                  <small>{group.subtitle}</small>
                </div>
              </div>
              <div className={`pills-grid ${group.gridClass ?? ''}`}>
                {group.options.map((opt) => (
                  <label
                    key={opt.value}
                    className="pill-card has-bg"
                    style={{ '--bg-url': `url('${opt.bgUrl}')` } as React.CSSProperties}
                  >
                    <input
                      type="radio"
                      name={`conv_${group.key}`}
                      value={opt.value}
                      checked={selections[group.key] === opt.value}
                      onChange={() => {
                        setSelections((prev) => ({ ...prev, [group.key]: opt.value }));
                        setError(false);
                      }}
                    />
                    <div className="pill-content">
                      <div className="pill-text-wrap">
                        <strong>{opt.title}</strong>
                        <span>{opt.desc}</span>
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          ))}

          <div className="convivencia-group">
            <div className="group-title">
              <span className="group-num">5</span>
              <div>
                <h4>Requerimientos Médicos y de Salud</h4>
                <small>Marca únicamente si requieres alguna adaptación clínica específica.</small>
              </div>
            </div>
            <div className="checkboxes-grid">
              {SALUD_CHECKS.map((item) => (
                <label key={item.key} className="check-card">
                  <input
                    type="checkbox"
                    checked={salud[item.key]}
                    onChange={(e) => setSalud((prev) => ({ ...prev, [item.key]: e.target.checked }))}
                  />
                  <div className="check-content">
                    <span className="check-title">{item.title}</span>
                    <span className="check-desc">{item.desc}</span>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {error && (
            <div
              style={{
                background: '#FEF2F2',
                color: '#991B1B',
                border: '1px solid #FECACA',
                padding: '12px 16px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 600,
              }}
            >
              Por favor completa todas las categorías requeridas marcadas con (*) antes de guardar.
            </div>
          )}
        </div>

        <div className="convivencia-modal-footer">
          <div className="footer-summary">Completa los 4 criterios obligatorios (*)</div>
          <div className="footer-buttons">
            <button type="button" className="btn-secondary-flat" onClick={onClose}>
              Cancelar
            </button>
            <button type="button" className="btn-primary-uleam" onClick={handleSave}>
              Guardar y Confirmar Preferencias
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
