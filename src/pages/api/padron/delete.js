/**
 * ============================================================================
 * API: BAJA / REACTIVACIÓN LÓGICA DE UN REGISTRO DEL PADRÓN
 * ============================================================================
 * UBICACIÓN: src/pages/api/padron/delete.js
 * MÉTODO: POST
 * CUERPO: { cedula, accion?: 'baja' | 'alta' }
 *
 * No se borra la fila: se marca `activo: false` para conservar trazabilidad.
 * Un registro inactivo deja de ser elegible de inmediato.
 */

import { readJsonDb, writeJsonDb } from '@lib/server/jsonDb';
import padronInicial from '@data/padron.json';
import { getAdminSession } from '@lib/server/adminAuth';

export const prerender = false;

const json = (payload, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });

export async function POST({ request, cookies }) {
  try {
    const session = getAdminSession(cookies);
    if (!session) {
      return json({ success: false, message: 'Se requiere sesión de administrador.' }, 401);
    }

    const body = await request.json();
    const cedula = String(body?.cedula || '').replace(/\D/g, '').trim();
    const accion = body?.accion === 'alta' ? 'alta' : 'baja';

    if (!cedula) {
      return json({ success: false, message: 'La cédula es obligatoria.' }, 400);
    }

    const padron = await readJsonDb('padron.json', padronInicial);
    const indice = padron.findIndex((p) => String(p.cedula) === cedula);

    if (indice === -1) {
      return json({ success: false, message: 'El registro no existe en el padrón.' }, 404);
    }

    padron[indice].activo = accion === 'alta';
    await writeJsonDb('padron.json', padron);

    return json({
      success: true,
      message:
        accion === 'alta'
          ? 'Registro reactivado. El estudiante vuelve a ser elegible.'
          : 'Registro dado de baja. El estudiante ya no podrá postular.',
      padron
    });
  } catch (error) {
    console.error('Error en POST /api/padron/delete:', error);
    return json({ success: false, message: 'No fue posible actualizar el registro.' }, 500);
  }
}
