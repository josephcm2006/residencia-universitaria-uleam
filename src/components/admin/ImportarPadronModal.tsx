import React, { useEffect, useRef, useState } from 'react';
import { parseCsv } from '@lib/shared/csv';
import type { PadronEstudiante } from '@lib/shared/elegibilidad';

interface Props {
  onImported: (padron: PadronEstudiante[]) => void;
}

const COLUMNAS =
  'cedula,nombreCompleto,email,carrera,facultad,periodo,genero,matriculaVigente,estadoAcademico,requiereAccesibilidad,discapacidad';

/**
 * Importación del padrón por CSV sin mostrar el listado completo.
 *
 * La consola del administrador solo muestra postulaciones; este modal conserva
 * la carga masiva de estudiantes verificados por Secretaría y habilita sus
 * cuentas institucionales sin exponer miles de registros en pantalla.
 */
export default function ImportarPadronModal({ onImported }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [csv, setCsv] = useState('');
  const [busy, setBusy] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const [errores, setErrores] = useState<Array<{ fila: number; mensaje: string }>>([]);
  const archivoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) setAbierto(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [abierto, busy]);

  const abrir = () => {
    setAbierto(true);
    setMensaje(null);
    setErrores([]);
  };

  const leerArchivo = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = event.target.files?.[0];
    if (!archivo) return;
    try {
      setCsv(await archivo.text());
      setMensaje(null);
      setErrores([]);
    } catch {
      setMensaje({ tipo: 'error', texto: 'No se pudo leer el archivo CSV.' });
    }
  };

  const importar = async () => {
    const filas = parseCsv(csv);
    if (filas.length === 0) {
      setMensaje({
        tipo: 'error',
        texto: 'El CSV no contiene filas de datos (debe incluir una fila de cabeceras).'
      });
      return;
    }

    setBusy(true);
    setMensaje(null);
    setErrores([]);

    try {
      const respuesta = await fetch('/api/padron/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estudiantes: filas })
      });
      const data = await respuesta.json();

      if (Array.isArray(data.padron)) onImported(data.padron);
      setErrores(Array.isArray(data.errores) ? data.errores : []);

      if (!respuesta.ok || !data.success) {
        throw new Error(data.message || 'La importación falló.');
      }

      setMensaje({ tipo: 'ok', texto: data.message });
      setCsv('');
      if (archivoRef.current) archivoRef.current.value = '';
    } catch (error) {
      setMensaje({
        tipo: 'error',
        texto: error instanceof Error ? error.message : 'La importación falló.'
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className="btn-inspect"
        onClick={abrir}
        style={{
          backgroundColor: '#FFFFFF',
          border: '1px solid #D1D5DB',
          color: '#111827',
          padding: '9px 16px'
        }}
      >
        Importar padrón CSV
      </button>

      {abierto && (
        <div
          className="admin-modal-overlay active"
          role="dialog"
          aria-modal="true"
          aria-labelledby="importar-padron-title"
          style={{ zIndex: 999999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}
          onClick={(event) => {
            if (event.target === event.currentTarget && !busy) setAbierto(false);
          }}
        >
          <div
            style={{
              background: '#FFFFFF',
              width: '100%',
              maxWidth: '680px',
              maxHeight: '90vh',
              overflowY: 'auto',
              border: '1px solid #111827',
              boxShadow: '0 20px 40px rgba(0,0,0,0.35)'
            }}
          >
            <div
              style={{
                background: '#0F172A',
                color: '#FFFFFF',
                padding: '18px 22px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: '16px'
              }}
            >
              <div>
                <strong id="importar-padron-title" style={{ fontSize: '15px' }}>
                  Importar padrón de estudiantes
                </strong>
                <p style={{ margin: '4px 0 0', fontSize: '11.5px', color: '#94A3B8', lineHeight: 1.5 }}>
                  Carga el CSV verificado por Secretaría. Las cuentas se habilitan automáticamente,
                  pero el listado completo no se muestra en la consola: aquí solo ves postulaciones.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAbierto(false)}
                disabled={busy}
                aria-label="Cerrar"
                style={{ background: 'transparent', border: 'none', color: '#94A3B8', fontSize: '18px', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <div style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <p style={{ fontSize: '12px', color: '#475569', lineHeight: 1.5 }}>
                Columnas esperadas: <code style={{ fontSize: '11px' }}>{COLUMNAS}</code>
              </p>

              <input
                ref={archivoRef}
                type="file"
                accept=".csv,text/csv"
                onChange={leerArchivo}
                style={{ fontSize: '12.5px' }}
              />

              <textarea
                rows={9}
                value={csv}
                onChange={(event) => setCsv(event.target.value)}
                placeholder={`${COLUMNAS}\n1311111111,Andrea Vera Loor,andrea.vera@live.uleam.edu.ec,Trabajo Social,Facultad de Ciencias Sociales,2026-2,Femenino,true,Regular,false,false`}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  border: '1px solid #D1D5DB',
                  fontSize: '12px',
                  fontFamily: "'JetBrains Mono', ui-monospace, monospace",
                  lineHeight: 1.5,
                  resize: 'vertical',
                  outline: 'none'
                }}
              />

              {mensaje && (
                <div
                  style={{
                    padding: '10px 14px',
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

              {errores.length > 0 && (
                <div
                  style={{
                    padding: '12px 14px',
                    background: '#FFFBEB',
                    border: '1px solid #FDE68A',
                    color: '#92400E',
                    fontSize: '12px',
                    maxHeight: '140px',
                    overflowY: 'auto'
                  }}
                >
                  <strong style={{ display: 'block', marginBottom: '6px' }}>
                    Filas con errores (no se guardaron):
                  </strong>
                  {errores.map((error) => (
                    <div key={`${error.fila}-${error.mensaje}`}>
                      Fila {error.fila}: {error.mensaje}
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '4px' }}>
                <button
                  type="button"
                  className="btn-inspect"
                  onClick={() => setAbierto(false)}
                  disabled={busy}
                  style={{ backgroundColor: '#FFFFFF', border: '1px solid #D1D5DB', color: '#374151' }}
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  className="btn-inspect"
                  onClick={importar}
                  disabled={busy || !csv.trim()}
                  style={{ backgroundColor: '#111827', border: '1px solid #111827', color: '#FFFFFF' }}
                >
                  {busy ? 'Importando…' : 'Importar CSV'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
