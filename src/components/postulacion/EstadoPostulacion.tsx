import React from 'react';

/**
 * ============================================================================
 * COMPONENTE: Estado de postulación del estudiante
 * ============================================================================
 * UBICACIÓN: src/components/postulacion/EstadoPostulacion.tsx
 * USADO EN: src/pages/portal-init.astro (cuando el estudiante ya postuló y aún
 *           no tiene una plaza adjudicada).
 *
 * PROPÓSITO:
 * Sustituye a la antigua página de comprobante. Informa al estudiante que su
 * solicitud ya fue recibida, muestra su código de expediente y en qué etapa
 * del proceso se encuentra, sin ofrecer un segundo intento de postulación.
 */

export interface PostulacionEstado {
  id?: string;
  estado?: string;
  fechaPostulacion?: string;
  prioridad?: string;
  documentos?: Array<{ tipo?: string; archivo?: string }>;
}

interface Props {
  postulacion: PostulacionEstado;
  estudiante: {
    nombreCompleto?: string;
    nombre?: string;
    carrera?: string;
    cedula?: string;
    email?: string;
  };
}

const ETAPAS = [
  {
    titulo: 'Solicitud recibida',
    detalle: 'Tu expediente quedó registrado en el sistema de residencias.',
  },
  {
    titulo: 'Verificación en curso',
    detalle: 'Bienestar Estudiantil revisa tus documentos y datos socioeconómicos.',
  },
  {
    titulo: 'Dictamen y asignación',
    detalle: 'Recibirás la resolución con tu habitación en el correo institucional.',
  },
];

export default function EstadoPostulacion({ postulacion, estudiante }: Props) {
  const codigo = postulacion?.id || 'En proceso';
  const estado = postulacion?.estado || 'Pendiente';
  const fecha = postulacion?.fechaPostulacion || 'No registrada';
  const documentos = (postulacion?.documentos || []).length;

  return (
    <section
      style={{
        background: '#FFFFFF',
        border: '1px solid #E4E4E7',
        boxShadow: '0 8px 24px rgba(15, 23, 42, 0.06)',
        marginBottom: '24px',
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap' }}>
        {/* Panel izquierdo: mensaje principal */}
        <div
          style={{
            flex: '1 1 340px',
            padding: '34px 32px',
            background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)',
            color: '#FFFFFF',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '10.5px',
              fontWeight: 800,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: '#BBF7D0',
              marginBottom: '14px',
            }}
          >
            <span style={{ width: '7px', height: '7px', background: '#4ADE80', borderRadius: '50%' }} />
            Expediente registrado
          </span>

          <h2 style={{ fontSize: '30px', lineHeight: 1.15, fontWeight: 800, margin: '0 0 12px' }}>
            Ya has postulado
          </h2>

          <p style={{ fontSize: '13.5px', lineHeight: 1.6, color: '#CBD5E1', margin: '0 0 22px', maxWidth: '430px' }}>
            {estudiante?.nombreCompleto || estudiante?.nombre || 'Estudiante'}, tu solicitud de residencia
            estudiantil para el periodo <strong style={{ color: '#FFFFFF' }}>2026-2</strong> fue recibida
            correctamente. No necesitas volver a postular: el comité revisará tu expediente y te notificará
            a <strong style={{ color: '#FFFFFF' }}>{estudiante?.email || 'tu correo institucional'}</strong>.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '10px' }}>
            <div style={{ border: '1px solid rgba(148, 163, 184, 0.35)', padding: '10px 12px' }}>
              <span style={{ display: 'block', fontSize: '9.5px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#94A3B8' }}>
                Código
              </span>
              <strong style={{ display: 'block', fontSize: '13px', fontFamily: "'JetBrains Mono', ui-monospace, monospace", marginTop: '3px' }}>
                {codigo}
              </strong>
            </div>
            <div style={{ border: '1px solid rgba(148, 163, 184, 0.35)', padding: '10px 12px' }}>
              <span style={{ display: 'block', fontSize: '9.5px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#94A3B8' }}>
                Estado
              </span>
              <strong style={{ display: 'block', fontSize: '13px', marginTop: '3px', color: '#86EFAC' }}>
                ● {estado}
              </strong>
            </div>
            <div style={{ border: '1px solid rgba(148, 163, 184, 0.35)', padding: '10px 12px' }}>
              <span style={{ display: 'block', fontSize: '9.5px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#94A3B8' }}>
                Fecha
              </span>
              <strong style={{ display: 'block', fontSize: '13px', marginTop: '3px' }}>{fecha}</strong>
            </div>
          </div>
        </div>

        {/* Panel derecho: etapas */}
        <div style={{ flex: '1 1 320px', padding: '30px 32px', background: '#FFFFFF' }}>
          <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', margin: '0 0 4px' }}>
            ¿Qué sigue?
          </h3>
          <p style={{ fontSize: '12px', color: '#64748B', margin: '0 0 20px' }}>
            Tu solicitud avanza por estas tres etapas.
          </p>

          <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {ETAPAS.map((etapa, indice) => {
              const completada = indice === 0;
              const actual = indice === 1;
              return (
                <li key={etapa.titulo} style={{ display: 'flex', gap: '12px', paddingBottom: indice === ETAPAS.length - 1 ? 0 : '18px', position: 'relative' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <span
                      style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '11px',
                        fontWeight: 800,
                        flexShrink: 0,
                        background: completada ? '#DCFCE7' : actual ? '#DBEAFE' : '#F1F5F9',
                        color: completada ? '#15803D' : actual ? '#1D4ED8' : '#94A3B8',
                        border: `1px solid ${completada ? '#86EFAC' : actual ? '#BFDBFE' : '#E2E8F0'}`,
                      }}
                    >
                      {completada ? '✓' : indice + 1}
                    </span>
                    {indice < ETAPAS.length - 1 && (
                      <span style={{ flex: 1, width: '1px', background: '#E2E8F0', marginTop: '4px' }} />
                    )}
                  </div>
                  <div>
                    <strong style={{ display: 'block', fontSize: '12.5px', color: actual ? '#1D4ED8' : '#0F172A' }}>
                      {etapa.titulo}
                    </strong>
                    <span style={{ display: 'block', fontSize: '11.5px', color: '#64748B', lineHeight: 1.5, marginTop: '2px' }}>
                      {etapa.detalle}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>

          <div style={{ marginTop: '20px', padding: '11px 13px', background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
            <span style={{ display: 'block', fontSize: '10px', fontWeight: 800, letterSpacing: '0.05em', textTransform: 'uppercase', color: '#475569', marginBottom: '3px' }}>
              Documentos en custodia
            </span>
            <span style={{ fontSize: '12px', color: '#334155' }}>
              {documentos > 0 ? `${documentos} archivo(s) digital(es) recibidos.` : 'Sin archivos adjuntos registrados.'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
