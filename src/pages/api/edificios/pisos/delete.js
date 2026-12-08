/**
 * ============================================================================
 * API: ELIMINAR UN PISO DE UN EDIFICIO
 * ============================================================================
 * UBICACIÓN: src/pages/api/edificios/pisos/delete.js
 * MÉTODO HTTP: POST
 * CUERPO: { edificioId: string, piso: number }
 *
 * Reglas:
 * - No se puede eliminar el último piso del edificio.
 * - No se puede eliminar un piso que todavía tenga habitaciones.
 */

import { getAdminSession } from '@lib/server/adminAuth';
import { guardarEdificios, leerEdificios } from '@lib/server/edificiosRepository';
import { readJsonDb } from '@lib/server/jsonDb';
import habitacionesIniciales from '@data/habitaciones.json';
import { normalizarNumeroPiso, numeroPisoDesdeHabitacion } from '@lib/shared/edificios';

export const prerender = false;

const json = (payload, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });

export async function POST({ request, cookies }) {
  try {
    if (!getAdminSession(cookies)) {
      return json({ success: false, message: 'Se requiere sesión de administrador.' }, 401);
    }

    const body = await request.json();
    const edificioId = String(body?.edificioId || '').trim();
    const piso = normalizarNumeroPiso(body?.piso);

    if (!edificioId || piso === null) {
      return json({ success: false, message: 'Edificio y piso son requeridos.' }, 400);
    }

    const edificios = await leerEdificios();
    const edificio = edificios.find((item) => item.id === edificioId);
    if (!edificio) {
      return json({ success: false, message: 'El edificio no existe.' }, 404);
    }

    if (!edificio.pisos.includes(piso)) {
      return json({ success: false, message: `El piso ${piso} no existe en ${edificio.nombre}.` }, 404);
    }

    if (edificio.pisos.length <= 1) {
      return json({ success: false, message: 'El edificio debe conservar al menos un piso.' }, 409);
    }

    const habitaciones = await readJsonDb('habitaciones.json', habitacionesIniciales);
    const habitacionesDelPiso = habitaciones.filter(
      (habitacion) =>
        String(habitacion.edificio || '').trim() === edificio.nombre.trim() &&
        numeroPisoDesdeHabitacion(habitacion) === piso
    );

    if (habitacionesDelPiso.length > 0) {
      return json(
        {
          success: false,
          message: `No puedes eliminar el piso ${piso}: todavía tiene ${habitacionesDelPiso.length} habitación(es). Elimínalas primero.`
        },
        409
      );
    }

    edificio.pisos = edificio.pisos.filter((numero) => numero !== piso);
    await guardarEdificios(edificios);

    return json({
      success: true,
      message: `Piso ${piso} eliminado de ${edificio.nombre}.`,
      edificio
    });
  } catch (error) {
    console.error('Error en POST /api/edificios/pisos/delete:', error);
    return json({ success: false, message: 'No fue posible eliminar el piso.' }, 500);
  }
}
