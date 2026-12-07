/**
 * ============================================================================
 * API: ALTA / EDICIÓN MANUAL DE UN ESTUDIANTE EN EL PADRÓN
 * ============================================================================
 * UBICACIÓN: src/pages/api/padron/save.js
 * MÉTODO: POST
 * CUERPO: { estudiante: { cedula, email, nombreCompleto, carrera, ... } }
 */

import { getAdminSession } from '@lib/server/adminAuth';
import { normalizarEstudiantePadron } from '@lib/server/padronValidacion';
import { guardarEnPadron } from '@lib/server/padronRepository';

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
    const entrada = body?.estudiante || body;

    if (!entrada || typeof entrada !== 'object') {
      return json({ success: false, message: 'No se recibieron datos del estudiante.' }, 400);
    }

    const { registro, errores } = normalizarEstudiantePadron(
      entrada,
      String(session.email || 'admin.residencia@uleam.edu.ec')
    );

    if (!registro || errores.length > 0) {
      return json({ success: false, message: 'Revisa los datos ingresados.', errores }, 400);
    }

    const resultado = await guardarEnPadron([registro]);

    return json({
      success: true,
      message:
        resultado.creados > 0
          ? `Estudiante registrado en el padrón. Se habilitó su cuenta institucional demo (${registro.email} / contraUSER123).`
          : `Datos de ${registro.nombreCompleto} actualizados correctamente.`,
      padron: resultado.padron,
      creados: resultado.creados,
      actualizados: resultado.actualizados
    });
  } catch (error) {
    console.error('Error en POST /api/padron/save:', error);
    return json({ success: false, message: 'No fue posible guardar el registro del padrón.' }, 500);
  }
}
