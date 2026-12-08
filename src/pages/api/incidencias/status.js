/**
 * ============================================================================
 * ENDPOINT API: ACTUALIZACIÓN DEL ESTADO DE UNA INCIDENCIA
 * ============================================================================
 * UBICACIÓN: src/pages/api/incidencias/status.js
 * MÉTODO HTTP: POST
 * FORMATO ENTRADA / SALIDA: JSON
 *
 * PROPÓSITO:
 * Permite al administrador mover un ticket de mantenimiento entre los estados
 * 'Pendiente', 'En Proceso' y 'Resuelta', dejando un dictamen visible para el
 * estudiante en su panel y en el historial de incidencias.
 * ============================================================================
 */

import { getAdminSession } from '@lib/server/adminAuth';
import { readJsonDb, writeJsonDb } from '@lib/server/jsonDb';
import incidenciasIniciales from '@data/incidencias.json';

export const prerender = false;

const ESTADOS_VALIDOS = ['Pendiente', 'En Proceso', 'Resuelta'];

const json = (payload, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });

function fechaTexto(fecha) {
  const dia = fecha.toLocaleDateString('es-EC', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
  const hora = fecha.toLocaleTimeString('es-EC', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  return `${dia} · ${hora}`;
}

function dictamenPorDefecto(estado) {
  if (estado === 'En Proceso') {
    return 'Tu reporte fue recibido y un técnico de mantenimiento está atendiendo la incidencia.';
  }
  if (estado === 'Resuelta') {
    return 'La incidencia fue atendida y resuelta por el equipo de mantenimiento de la Residencia Universitaria.';
  }
  return 'Reporte registrado. En cola de asignación de técnico por Bienestar Estudiantil.';
}

export async function POST({ request, cookies }) {
  try {
    if (!getAdminSession(cookies)) {
      return json({ success: false, message: 'Se requiere sesión de administrador.' }, 401);
    }

    const body = await request.json();
    const incidenciaId = String(body?.id || '').trim();
    const estado = String(body?.estado || '').trim();
    const respuestaAdmin = String(body?.respuestaAdmin || '').trim();

    if (!incidenciaId) {
      return json({ success: false, message: 'El identificador de la incidencia es requerido.' }, 400);
    }
    if (!ESTADOS_VALIDOS.includes(estado)) {
      return json({ success: false, message: 'El estado indicado no es válido.' }, 400);
    }

    const lista = await readJsonDb('incidencias.json', incidenciasIniciales);
    const indice = lista.findIndex((incidencia) => incidencia.id === incidenciaId);

    if (indice === -1) {
      return json({ success: false, message: 'La incidencia no existe.' }, 404);
    }

    const ahora = new Date();
    const incidencia = lista[indice];

    incidencia.estado = estado;
    incidencia.respuestaAdmin = respuestaAdmin || dictamenPorDefecto(estado);
    incidencia.fechaActualizacion = fechaTexto(ahora);
    incidencia.atendidoPor = 'Bienestar Estudiantil';

    if (estado === 'Resuelta') {
      incidencia.fechaResolucion = incidencia.fechaActualizacion;
    } else {
      delete incidencia.fechaResolucion;
    }

    lista[indice] = incidencia;
    await writeJsonDb('incidencias.json', lista);

    const mensaje =
      estado === 'Resuelta'
        ? `Incidencia ${incidenciaId} marcada como resuelta. El estudiante verá el dictamen en su panel.`
        : estado === 'En Proceso'
          ? `Incidencia ${incidenciaId} marcada en proceso. El estudiante verá la actualización en su panel.`
          : `Incidencia ${incidenciaId} devuelta a la cola de pendientes.`;

    return json({
      success: true,
      message: mensaje,
      incidencia,
      incidencias: lista
    });
  } catch (error) {
    console.error('Error en POST /api/incidencias/status:', error);
    return json(
      { success: false, message: 'No fue posible actualizar la incidencia.' },
      500
    );
  }
}
