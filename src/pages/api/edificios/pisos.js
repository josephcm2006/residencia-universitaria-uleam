/**
 * ============================================================================
 * API: AÑADIR UN PISO A UN EDIFICIO
 * ============================================================================
 * UBICACIÓN: src/pages/api/edificios/pisos.js
 * MÉTODO HTTP: POST
 * CUERPO: { edificioId: string, piso: number }
 */

import { getAdminSession } from '@lib/server/adminAuth';
import { guardarEdificios, leerEdificios } from '@lib/server/edificiosRepository';
import { normalizarNumeroPiso } from '@lib/shared/edificios';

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

    if (!edificioId) {
      return json({ success: false, message: 'El identificador del edificio es requerido.' }, 400);
    }
    if (piso === null) {
      return json({ success: false, message: 'El piso debe ser un número entero entre 1 y 60.' }, 400);
    }

    const edificios = await leerEdificios();
    const edificio = edificios.find((item) => item.id === edificioId);
    if (!edificio) {
      return json({ success: false, message: 'El edificio no existe.' }, 404);
    }

    if (edificio.pisos.includes(piso)) {
      return json({ success: false, message: `El piso ${piso} ya existe en ${edificio.nombre}.` }, 409);
    }

    edificio.pisos = [...edificio.pisos, piso].sort((a, b) => a - b);
    await guardarEdificios(edificios);

    return json({
      success: true,
      message: `Piso ${piso} añadido a ${edificio.nombre}. Ya puedes crear sus habitaciones.`,
      edificio
    });
  } catch (error) {
    console.error('Error en POST /api/edificios/pisos:', error);
    return json({ success: false, message: 'No fue posible añadir el piso.' }, 500);
  }
}
