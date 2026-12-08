import React, { useEffect, useMemo, useState } from 'react';
import '@styles/components/building-panel.css';
import type { AdminHabitacion } from './ExpedienteModal';
import {
  GENEROS_HABITACION,
  PISO_MAXIMO,
  TIPOS_HABITACION,
  amenidadesSugeridas,
  calcularSiguienteNumero,
  numeroPisoDesdeHabitacion,
  type Edificio
} from '@lib/shared/edificios';

interface Props {
  edificioInicial: Edificio;
  habitaciones: AdminHabitacion[];
  onEdificioChange: (edificio: Edificio) => void;
  onHabitacionesChange: (habitaciones: AdminHabitacion[]) => void;
  onManageRoom: (habitacionId: string) => void;
}

interface FormHabitacion {
  tipo: string;
  capacidad: number;
  genero: string;
  accesibilidad: boolean;
  descripcion: string;
  amenidades: string;
}

interface Mensaje {
  tipo: 'ok' | 'error';
  texto: string;
}

const TIPO_INICIAL = TIPOS_HABITACION[0].tipo;

function crearFormulario(tipo: string = TIPO_INICIAL): FormHabitacion {
  const opcion = TIPOS_HABITACION.find((item) => item.tipo === tipo);
  return {
    tipo,
    capacidad: opcion?.capacidad ?? 1,
    genero: 'Mixto',
    accesibilidad: false,
    descripcion: '',
    amenidades: amenidadesSugeridas(tipo).join(', ')
  };
}

export default function BuildingPanel({
  edificioInicial,
  habitaciones,
  onEdificioChange,
  onHabitacionesChange,
  onManageRoom
}: Props) {
  const [edificio, setEdificio] = useState<Edificio>(edificioInicial);
  const [pisoActivo, setPisoActivo] = useState<number>(edificioInicial.pisos[0] ?? 1);

  const [mostrarPisoForm, setMostrarPisoForm] = useState(false);
  const [nuevoPiso, setNuevoPiso] = useState('');

  const [mostrarHabitacionForm, setMostrarHabitacionForm] = useState(false);
  const [form, setForm] = useState<FormHabitacion>(crearFormulario());

  const [busy, setBusy] = useState(false);
  const [mensaje, setMensaje] = useState<Mensaje | null>(null);
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);

  useEffect(() => {
    setEdificio(edificioInicial);
  }, [edificioInicial]);

  useEffect(() => {
    const guardado = Number(window.sessionStorage.getItem('uleam-edificio-piso'));
    if (edificioInicial.pisos.includes(guardado)) {
      setPisoActivo(guardado);
    }
    // Solo al montar: recupera el último piso visitado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!edificio.pisos.includes(pisoActivo)) {
      setPisoActivo(edificio.pisos[0] ?? 1);
    }
  }, [edificio.pisos, pisoActivo]);

  useEffect(() => {
    window.sessionStorage.setItem('uleam-edificio-piso', String(pisoActivo));
  }, [pisoActivo]);

  useEffect(() => {
    if (!mostrarHabitacionForm) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMostrarHabitacionForm(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mostrarHabitacionForm]);

  const pisos = useMemo(
    () => [...edificio.pisos].sort((a, b) => a - b),
    [edificio.pisos]
  );

  const habitacionesEdificio = useMemo(
    () =>
      habitaciones.filter(
        (habitacion) => String(habitacion.edificio || '').trim() === edificio.nombre.trim()
      ),
    [habitaciones, edificio.nombre]
  );

  const habitacionesDelPiso = useMemo(
    () =>
      habitacionesEdificio.filter(
        (habitacion) => numeroPisoDesdeHabitacion(habitacion) === pisoActivo
      ),
    [habitacionesEdificio, pisoActivo]
  );

  const siguienteCodigo = useMemo(
    () =>
      calcularSiguienteNumero(
        habitacionesEdificio.map((habitacion) => habitacion.numero),
        pisoActivo
      ),
    [habitacionesEdificio, pisoActivo]
  );

  const habitacionesPorPiso = useMemo(() => {
    const conteo = new Map<number, number>();
    for (const piso of pisos) conteo.set(piso, 0);
    for (const habitacion of habitacionesEdificio) {
      const piso = numeroPisoDesdeHabitacion(habitacion);
      if (piso !== null && conteo.has(piso)) conteo.set(piso, (conteo.get(piso) || 0) + 1);
    }
    return conteo;
  }, [habitacionesEdificio, pisos]);

  const totalCamas = habitacionesEdificio.reduce(
    (total, habitacion) => total + Number(habitacion.capacidad || 0),
    0
  );
  const camasOcupadas = habitacionesEdificio.reduce(
    (total, habitacion) => total + Number(habitacion.ocupantesActuales || 0),
    0
  );
  const camasLibres = Math.max(0, totalCamas - camasOcupadas);
  const camasPiso = habitacionesDelPiso.reduce(
    (total, habitacion) => total + Number(habitacion.capacidad || 0),
    0
  );

  // Sugiere el primer piso libre para no obligar a recordar cuál falta.
  let pisoSugerido = 1;
  while (edificio.pisos.includes(pisoSugerido) && pisoSugerido < PISO_MAXIMO) {
    pisoSugerido += 1;
  }

  const cambiarPiso = (piso: number) => {
    setPisoActivo(piso);
    setMensaje(null);
    setMostrarPisoForm(false);
  };

  const abrirFormularioHabitacion = () => {
    setForm(crearFormulario());
    setErrorFormulario(null);
    setMostrarHabitacionForm(true);
  };

  const cambiarTipo = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const tipo = event.target.value;
    const opcion = TIPOS_HABITACION.find((item) => item.tipo === tipo);
    setForm((anterior) => ({
      ...anterior,
      tipo,
      capacidad: opcion?.capacidad ?? anterior.capacidad,
      amenidades: amenidadesSugeridas(tipo).join(', ')
    }));
  };

  const agregarPiso = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const piso = Number(nuevoPiso);

    if (!Number.isInteger(piso) || piso < 1 || piso > PISO_MAXIMO) {
      setMensaje({ tipo: 'error', texto: `Ingresa un número de piso entre 1 y ${PISO_MAXIMO}.` });
      return;
    }
    if (edificio.pisos.includes(piso)) {
      setMensaje({ tipo: 'error', texto: `El piso ${piso} ya existe en ${edificio.nombre}.` });
      return;
    }

    setBusy(true);
    setMensaje(null);
    try {
      const respuesta = await fetch('/api/edificios/pisos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ edificioId: edificio.id, piso })
      });
      const data = await respuesta.json();

      if (!respuesta.ok || !data.success) {
        throw new Error(data.message || 'No fue posible añadir el piso.');
      }

      setEdificio(data.edificio);
      onEdificioChange(data.edificio);
      setPisoActivo(piso);
      setNuevoPiso('');
      setMostrarPisoForm(false);
      setMensaje({ tipo: 'ok', texto: data.message });
    } catch (error) {
      setMensaje({
        tipo: 'error',
        texto: error instanceof Error ? error.message : 'No fue posible añadir el piso.'
      });
    } finally {
      setBusy(false);
    }
  };

  const eliminarPiso = async () => {
    if (habitacionesDelPiso.length > 0) {
      setMensaje({
        tipo: 'error',
        texto: 'No puedes eliminar un piso que todavía tiene habitaciones.'
      });
      return;
    }
    if (!window.confirm(`¿Eliminar el piso ${pisoActivo} de ${edificio.nombre}?`)) return;

    setBusy(true);
    setMensaje(null);
    try {
      const respuesta = await fetch('/api/edificios/pisos/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ edificioId: edificio.id, piso: pisoActivo })
      });
      const data = await respuesta.json();

      if (!respuesta.ok || !data.success) {
        throw new Error(data.message || 'No fue posible eliminar el piso.');
      }

      setEdificio(data.edificio);
      onEdificioChange(data.edificio);
      const siguiente = [...data.edificio.pisos].sort((a: number, b: number) => a - b)[0] ?? 1;
      setPisoActivo(siguiente);
      setMensaje({ tipo: 'ok', texto: data.message });
    } catch (error) {
      setMensaje({
        tipo: 'error',
        texto: error instanceof Error ? error.message : 'No fue posible eliminar el piso.'
      });
    } finally {
      setBusy(false);
    }
  };

  const crearHabitacion = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorFormulario(null);
    setBusy(true);

    try {
      const respuesta = await fetch('/api/habitaciones/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          edificioId: edificio.id,
          piso: pisoActivo,
          tipo: form.tipo,
          capacidad: Number(form.capacidad),
          genero: form.genero,
          accesibilidad: form.accesibilidad,
          descripcion: form.descripcion,
          amenidades: form.amenidades
        })
      });
      const data = await respuesta.json();

      if (!respuesta.ok || !data.success) {
        throw new Error(data.message || 'No fue posible crear la habitación.');
      }

      if (Array.isArray(data.habitaciones)) {
        onHabitacionesChange(data.habitaciones);
      }
      setMostrarHabitacionForm(false);
      setMensaje({ tipo: 'ok', texto: data.message });
    } catch (error) {
      setErrorFormulario(
        error instanceof Error ? error.message : 'No fue posible crear la habitación.'
      );
    } finally {
      setBusy(false);
    }
  };

  const eliminarHabitacion = async (habitacion: AdminHabitacion) => {
    if (!window.confirm(`¿Eliminar la habitación ${habitacion.numero}?`)) return;

    setBusy(true);
    setMensaje(null);
    try {
      const respuesta = await fetch('/api/habitaciones/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ habitacionId: habitacion.id })
      });
      const data = await respuesta.json();

      if (!respuesta.ok || !data.success) {
        throw new Error(data.message || 'No fue posible eliminar la habitación.');
      }

      if (Array.isArray(data.habitaciones)) {
        onHabitacionesChange(data.habitaciones);
      }
      setMensaje({ tipo: 'ok', texto: data.message });
    } catch (error) {
      setMensaje({
        tipo: 'error',
        texto: error instanceof Error ? error.message : 'No fue posible eliminar la habitación.'
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="admin-content-view">
      <div className="view-header">
        <div>
          <h1>Edificio {edificio.nombre}</h1>
          <p>
            Administra los pisos y habitaciones del edificio. Cada habitación recibe su código
            automático según el piso: 101, 102… / 201, 202… / 301, 302…
          </p>
        </div>
        <span className="bldg-header-badge">
          {pisos.length} pisos · {habitacionesEdificio.length} habitaciones
        </span>
      </div>

      {mensaje && (
        <div className={`bldg-alert ${mensaje.tipo}`} role="status">
          {mensaje.texto}
        </div>
      )}

      <section className="bldg-stats">
        <div className="bldg-stat">
          <span>Pisos</span>
          <strong>{pisos.length}</strong>
        </div>
        <div className="bldg-stat">
          <span>Habitaciones</span>
          <strong>{habitacionesEdificio.length}</strong>
        </div>
        <div className="bldg-stat">
          <span>Camas totales</span>
          <strong>{totalCamas}</strong>
        </div>
        <div className="bldg-stat">
          <span>Camas libres</span>
          <strong>{camasLibres}</strong>
        </div>
      </section>

      <div className="bldg-floorbar">
        <div className="bldg-floor-tabs" role="tablist" aria-label="Pisos del edificio">
          {pisos.map((piso) => (
            <button
              key={piso}
              type="button"
              role="tab"
              aria-selected={pisoActivo === piso}
              className={`bldg-floor-tab ${pisoActivo === piso ? 'active' : ''}`}
              onClick={() => cambiarPiso(piso)}
            >
              <span className="bldg-floor-num">Piso {piso}</span>
              <span className="bldg-floor-count">
                {habitacionesPorPiso.get(piso) || 0} habitación(es)
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          className="bldg-add-btn"
          onClick={() => {
            setMostrarPisoForm((visible) => !visible);
            setNuevoPiso(String(pisoSugerido));
            setMensaje(null);
          }}
        >
          + Añadir piso
        </button>
      </div>

      {mostrarPisoForm && (
        <form className="bldg-inline-form" onSubmit={agregarPiso}>
          <label htmlFor="bldg-nuevo-piso">Número del nuevo piso</label>
          <input
            id="bldg-nuevo-piso"
            type="number"
            min={1}
            max={PISO_MAXIMO}
            value={nuevoPiso}
            onChange={(event) => setNuevoPiso(event.target.value)}
            placeholder="Ej: 4"
            autoFocus
          />
          <button type="submit" className="bldg-primary-btn" disabled={busy}>
            {busy ? 'Creando…' : 'Crear piso'}
          </button>
          <button
            type="button"
            className="bldg-secondary-btn"
            onClick={() => setMostrarPisoForm(false)}
          >
            Cancelar
          </button>
          <span className="bldg-hint">
            Si añades el piso 4, sus habitaciones serán 401, 402, 403…
          </span>
        </form>
      )}

      <section className="bldg-floor-panel">
        <header className="bldg-panel-head">
          <div>
            <h3>Piso {pisoActivo}</h3>
            <p>
              {habitacionesDelPiso.length} habitación(es) · {camasPiso} camas · Código siguiente:{' '}
              <strong>{siguienteCodigo}</strong>
            </p>
          </div>

          <div className="bldg-panel-actions">
            <button
              type="button"
              className="bldg-primary-btn"
              onClick={abrirFormularioHabitacion}
            >
              + Añadir habitación {siguienteCodigo}
            </button>
            {pisos.length > 1 && (
              <button
                type="button"
                className="bldg-danger-btn"
                onClick={eliminarPiso}
                disabled={busy || habitacionesDelPiso.length > 0}
                title={
                  habitacionesDelPiso.length > 0
                    ? 'Elimina primero las habitaciones de este piso'
                    : 'Eliminar este piso'
                }
              >
                Eliminar piso
              </button>
            )}
          </div>
        </header>

        {habitacionesDelPiso.length === 0 ? (
          <div className="bldg-empty">
            <span className="bldg-empty-icon" aria-hidden="true">
              🏨
            </span>
            <h4>Este piso todavía no tiene habitaciones</h4>
            <p>
              Crea la primera habitación y el sistema le asignará automáticamente el código{' '}
              <strong>{siguienteCodigo}</strong>.
            </p>
            <button
              type="button"
              className="bldg-primary-btn"
              onClick={abrirFormularioHabitacion}
            >
              + Crear habitación {siguienteCodigo}
            </button>
          </div>
        ) : (
          <div className="bldg-room-grid">
            {habitacionesDelPiso.map((habitacion) => {
              const ocupantes = Number(habitacion.ocupantesActuales || 0);
              const capacidad = Number(habitacion.capacidad || 1);
              const porcentaje = capacidad > 0 ? Math.round((ocupantes / capacidad) * 100) : 0;
              const estadoClase = ocupantes >= capacidad ? 'ocupada' : 'disponible';

              return (
                <article className="bldg-room-card" key={habitacion.id}>
                  <div className="bldg-room-top">
                    <div>
                      <span className="bldg-room-code">{habitacion.numero}</span>
                      <span className="bldg-room-type">{habitacion.tipo}</span>
                    </div>
                    <span className={`bldg-room-status ${estadoClase}`}>
                      {habitacion.estado}
                    </span>
                  </div>

                  <div className="bldg-room-meta">
                    <span>
                      Género: <strong>{habitacion.genero || 'Mixto'}</strong>
                    </span>
                    <span>
                      Accesibilidad: <strong>{habitacion.accesibilidad ? 'Sí' : 'No'}</strong>
                    </span>
                  </div>

                  <div className="bldg-room-occupancy">
                    <div className="bldg-occ-label">
                      <span>Ocupación</span>
                      <strong>
                        {ocupantes}/{capacidad}
                      </strong>
                    </div>
                    <div className="bldg-occ-track">
                      <div className="bldg-occ-fill" style={{ width: `${porcentaje}%` }} />
                    </div>
                  </div>

                  {habitacion.residentes && habitacion.residentes.length > 0 ? (
                    <ul className="bldg-occupants">
                      {habitacion.residentes.map((residente) => (
                        <li key={residente.cedula}>
                          {residente.nombreCompleto || residente.nombre}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="bldg-room-free">Sin ocupantes · disponible</p>
                  )}

                  <div className="bldg-room-actions">
                    <button
                      type="button"
                      className="bldg-secondary-btn"
                      onClick={() => onManageRoom(habitacion.id)}
                    >
                      Asignar / gestionar
                    </button>
                    <button
                      type="button"
                      className="bldg-danger-btn"
                      onClick={() => eliminarHabitacion(habitacion)}
                      disabled={busy || ocupantes > 0}
                      title={
                        ocupantes > 0
                          ? 'Libera los ocupantes antes de eliminar la habitación'
                          : 'Eliminar habitación'
                      }
                    >
                      Eliminar
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {mostrarHabitacionForm && (
        <div
          className="bldg-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bldg-modal-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) setMostrarHabitacionForm(false);
          }}
        >
          <div className="bldg-modal">
            <header className="bldg-modal-head">
              <div>
                <span className="bldg-eyebrow">
                  Nueva habitación · {edificio.nombre} · Piso {pisoActivo}
                </span>
                <h3 id="bldg-modal-title">
                  Código automático: <strong>{siguienteCodigo}</strong>
                </h3>
              </div>
              <button
                type="button"
                className="bldg-modal-close"
                onClick={() => setMostrarHabitacionForm(false)}
                aria-label="Cerrar"
              >
                ✕
              </button>
            </header>

            <form className="bldg-form" onSubmit={crearHabitacion}>
              <div className="bldg-form-grid">
                <label>
                  <span>Tipo de habitación</span>
                  <select value={form.tipo} onChange={cambiarTipo}>
                    {TIPOS_HABITACION.map((opcion) => (
                      <option key={opcion.tipo} value={opcion.tipo}>
                        {opcion.tipo}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>Capacidad (camas)</span>
                  <input type="number" value={form.capacidad} readOnly aria-readonly="true" />
                </label>

                <label>
                  <span>Género</span>
                  <select
                    value={form.genero}
                    onChange={(event) =>
                      setForm((anterior) => ({ ...anterior, genero: event.target.value }))
                    }
                  >
                    {GENEROS_HABITACION.map((genero) => (
                      <option key={genero} value={genero}>
                        {genero}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="bldg-check">
                  <input
                    type="checkbox"
                    checked={form.accesibilidad}
                    onChange={(event) =>
                      setForm((anterior) => ({
                        ...anterior,
                        accesibilidad: event.target.checked
                      }))
                    }
                  />
                  <span>Habitación con accesibilidad adaptada</span>
                </label>
              </div>

              <label>
                <span>Descripción (opcional)</span>
                <textarea
                  rows={2}
                  value={form.descripcion}
                  onChange={(event) =>
                    setForm((anterior) => ({ ...anterior, descripcion: event.target.value }))
                  }
                  placeholder="Ej: Habitación con vista al área verde del campus."
                />
              </label>

              <label>
                <span>Amenidades (separadas por coma)</span>
                <input
                  type="text"
                  value={form.amenidades}
                  onChange={(event) =>
                    setForm((anterior) => ({ ...anterior, amenidades: event.target.value }))
                  }
                  placeholder="Baño privado, Escritorio, Wi-Fi Eduroam"
                />
              </label>

              <div className="bldg-code-preview">
                <span>Código automático</span>
                <strong>{siguienteCodigo}</strong>
                <p>
                  Las habitaciones del piso {pisoActivo} se numeran {pisoActivo}01, {pisoActivo}02,{' '}
                  {pisoActivo}03…
                </p>
              </div>

              {errorFormulario && <div className="bldg-alert error">{errorFormulario}</div>}

              <footer className="bldg-modal-actions">
                <button
                  type="button"
                  className="bldg-secondary-btn"
                  onClick={() => setMostrarHabitacionForm(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="bldg-primary-btn" disabled={busy}>
                  {busy ? 'Creando…' : `Crear habitación ${siguienteCodigo}`}
                </button>
              </footer>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
