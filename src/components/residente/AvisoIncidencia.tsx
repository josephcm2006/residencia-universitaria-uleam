import { useEffect, useState } from 'react';

export interface IncidenciaAviso {
  id: string;
  asunto?: string;
  categoria?: string;
  estado?: string;
  respuestaAdmin?: string;
  fechaReporte?: string;
  fechaActualizacion?: string;
  fechaResolucion?: string;
}

interface Props {
  incidencias?: IncidenciaAviso[];
}

const STORAGE_KEY = 'uleam_incidencias_vistas';

function leerVistas(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function guardarVistas(lista: string[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lista.slice(-60)));
  } catch {
    // Si el navegador bloquea el almacenamiento, el aviso simplemente reaparece.
  }
}

function claveAviso(incidencia: IncidenciaAviso): string {
  return [incidencia.id, incidencia.estado, incidencia.fechaActualizacion || incidencia.fechaResolucion || ''].join('|');
}

export default function AvisoIncidencia({ incidencias = [] }: Props) {
  const [lista, setLista] = useState<IncidenciaAviso[]>(incidencias);
  const [vistas, setVistas] = useState<string[]>([]);
  const [montado, setMontado] = useState(false);

  useEffect(() => {
    setVistas(leerVistas());
    setMontado(true);

    let activo = true;

    const cargar = async () => {
      try {
        const respuesta = await fetch('/api/incidencias/mine', { headers: { Accept: 'application/json' } });
        if (!respuesta.ok) return;
        const data = await respuesta.json();
        if (activo && data.success && Array.isArray(data.incidencias)) {
          setLista(data.incidencias);
        }
      } catch {
        // Sin conexión se conserva la última lista conocida.
      }
    };

    cargar();
    const intervalo = window.setInterval(cargar, 20000);

    return () => {
      activo = false;
      window.clearInterval(intervalo);
    };
  }, []);

  const aviso = lista.find((incidencia) => {
    if (incidencia.estado !== 'En Proceso' && incidencia.estado !== 'Resuelta') return false;
    return !vistas.includes(claveAviso(incidencia));
  });

  if (!montado || !aviso) return null;

  const resuelta = aviso.estado === 'Resuelta';
  const color = resuelta ? '#15803D' : '#0369A1';
  const fondo = resuelta ? '#F0FDF4' : '#F0F9FF';
  const borde = resuelta ? '#86EFAC' : '#BAE6FD';

  const descartar = () => {
    const actualizadas = [...vistas, claveAviso(aviso)];
    setVistas(actualizadas);
    guardarVistas(actualizadas);
  };

  return (
    <aside
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        right: '20px',
        bottom: '20px',
        zIndex: 999998,
        width: 'min(380px, calc(100vw - 32px))',
        background: '#FFFFFF',
        border: `1px solid ${borde}`,
        borderLeft: `4px solid ${color}`,
        boxShadow: '0 18px 40px rgba(15, 23, 42, 0.18)',
        padding: '16px 18px'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
        <span
          aria-hidden="true"
          style={{
            flexShrink: 0,
            width: '26px',
            height: '26px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '14px',
            fontWeight: 800,
            color: '#FFFFFF',
            background: color
          }}
        >
          {resuelta ? '✓' : '!'}
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <span
            style={{
              display: 'block',
              fontSize: '10px',
              fontWeight: 800,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color
            }}
          >
            {resuelta ? 'Incidencia resuelta' : 'Incidencia en proceso'}
          </span>
          <strong
            style={{
              display: 'block',
              fontSize: '13.5px',
              fontWeight: 800,
              color: '#0F172A',
              margin: '3px 0 4px',
              lineHeight: 1.3
            }}
          >
            {aviso.asunto || aviso.categoria || 'Tu reporte de mantenimiento'}
          </strong>
          <p style={{ margin: 0, fontSize: '12px', lineHeight: 1.5, color: '#334155' }}>
            {aviso.respuestaAdmin ||
              (resuelta
                ? 'Tu reporte fue atendido y resuelto por el equipo de mantenimiento.'
                : 'Un técnico está atendiendo tu reporte. Te avisaremos cuando esté resuelto.')}
          </p>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              marginTop: '10px',
              flexWrap: 'wrap'
            }}
          >
            <a
              href="/mis-solicitudes"
              style={{
                fontSize: '11px',
                fontWeight: 800,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                color: '#0F172A',
                textDecoration: 'none',
                borderBottom: '1px solid #0F172A'
              }}
            >
              Ver historial
            </a>
            <button
              type="button"
              onClick={descartar}
              style={{
                background: fondo,
                border: `1px solid ${borde}`,
                color,
                fontSize: '11px',
                fontWeight: 800,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                padding: '5px 12px',
                cursor: 'pointer'
              }}
            >
              Entendido
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={descartar}
          aria-label="Cerrar aviso"
          style={{
            flexShrink: 0,
            background: 'transparent',
            border: 'none',
            color: '#94A3B8',
            fontSize: '14px',
            lineHeight: 1,
            padding: '2px',
            cursor: 'pointer'
          }}
        >
          ✕
        </button>
      </div>
    </aside>
  );
}
