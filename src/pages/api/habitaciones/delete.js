/**
 * ============================================================================
 * API: ELIMINAR UNA HABITACIÓN
 * ============================================================================
 * UBICACIÓN: src/pages/api/habitaciones/delete.js
 * MÉTODO HTTP: POST
 * CUERPO: { habitacionId: string }
 *
 * Reglas:
 * - Solo se eliminan habitaciones sin ocupantes asignados.
 * - Se limpian las referencias `habitacionSugerida` de postulaciones.
 */

import { getAdminSession } from '@lib/server/adminAuth';
import { readJsonDb, writeJsonDb } from '@lib/server/jsonDb';
import habitacionesIniciales from '@data/habitaciones.json';
import usuariosIniciales from '@data/usuarios.json';
import postulacionesIniciales from '@data/postulaciones.json';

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
    const habitacionId = String(body?.habitacionId || '').trim();
    if (!habitacionId) {
      return json({ success: false, message: 'El identificador de la habitación es requerido.' }, 400);
    }

    const [habitaciones, usuarios, postulaciones] = await Promise.all([
      readJsonDb('habitaciones.json', habitacionesIniciales),
      readJsonDb('usuarios.json', usuariosIniciales),
      readJsonDb('postulaciones.json', postulacionesIniciales)
    ]);

    const indice = habitaciones.findIndex((habitacion) => habitacion.id === habitacionId);
    if (indice === -1) {
      return json({ success: false, message: 'La habitación no existe.' }, 404);
    }

    const habitacion = habitaciones[indice];
    const tieneOcupantes =
      Number(habitacion.ocupantesActuales || 0) > 0 ||
      usuarios.some(
        (usuario) => usuario.aceptado === 1 && String(usuario.habitacionId) === habitacionId
      );

    if (tieneOcupantes) {
      return json(
        {
          success: false,
          message: `No puedes eliminar la habitación ${habitacion.numero}: tiene ocupantes asignados. Libéralos primero.`
        },
        409
      );
    }

    habitaciones.splice(indice, 1);

    let postulacionesModificadas = false;
    postulaciones.forEach((postulacion) => {
      if (String(postulacion.habitacionSugerida || '') === habitacionId) {
        delete postulacion.habitacionSugerida;
        postulacionesModificadas = true;
      }
    });

    await writeJsonDb('habitaciones.json', habitaciones);
    if (postulacionesModificadas) {
      await writeJsonDb('postulaciones.json', postulaciones);
    }

    return json({
      success: true,
      message: `Habitación ${habitacion.numero} eliminada correctamente.`,
      habitaciones
    });
  } catch (error) {
    console.error('Error en POST /api/habitaciones/delete:', error);
    return json({ success: false, message: 'No fue posible eliminar la habitación.' }, 500);
  }
}
