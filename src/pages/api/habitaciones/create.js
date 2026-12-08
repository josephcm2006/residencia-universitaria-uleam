/**
 * ============================================================================
 * API: CREAR UNA HABITACIÓN CON CÓDIGO AUTOMÁTICO
 * ============================================================================
 * UBICACIÓN: src/pages/api/habitaciones/create.js
 * MÉTODO HTTP: POST
 * CUERPO:
 * {
 *   edificioId: string,
 *   piso: number,
 *   tipo: 'Individual' | 'Dual',
 *   genero: 'Masculino' | 'Femenino' | 'Mixto',
 *   accesibilidad: boolean,
 *   descripcion?: string,
 *   amenidades?: string[]
 * }
 *
 * La capacidad se deriva del tipo (Individual = 1 cama, Dual = 2 camas) y el
 * número de habitación NO se recibe desde el cliente: se calcula en el
 * servidor para garantizar la secuencia 101, 102... / 201, 202... / 301...
 */

import { getAdminSession } from '@lib/server/adminAuth';
import { leerEdificios } from '@lib/server/edificiosRepository';
import { readJsonDb, writeJsonDb } from '@lib/server/jsonDb';
import habitacionesIniciales from '@data/habitaciones.json';
import {
  GENEROS_HABITACION,
  TIPOS_HABITACION,
  calcularSiguienteNumero,
  normalizarNumeroPiso
} from '@lib/shared/edificios';

export const prerender = false;

const json = (payload, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });

function prefijoEdificio(nombre) {
  return (
    String(nombre || 'Edificio')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
      .map((parte) => parte[0])
      .join('')
      .toUpperCase()
      .slice(0, 3) || 'ED'
  );
}

function normalizarAmenidades(valor) {
  const lista = Array.isArray(valor)
    ? valor
    : String(valor || '')
        .split(',')
        .map((item) => item.trim());

  const limpias = lista
    .map((item) => String(item || '').trim().slice(0, 40))
    .filter(Boolean);

  return Array.from(new Set(limpias)).slice(0, 12);
}

export async function POST({ request, cookies }) {
  try {
    if (!getAdminSession(cookies)) {
      return json({ success: false, message: 'Se requiere sesión de administrador.' }, 401);
    }

    const body = await request.json();
    const edificioId = String(body?.edificioId || '').trim();
    const piso = normalizarNumeroPiso(body?.piso);

    if (!edificioId || piso === null) {
      return json({ success: false, message: 'El edificio y el piso son requeridos.' }, 400);
    }

    const edificios = await leerEdificios();
    const edificio = edificios.find((item) => item.id === edificioId);
    if (!edificio) {
      return json({ success: false, message: 'El edificio no existe.' }, 404);
    }

    if (!edificio.pisos.includes(piso)) {
      return json(
        { success: false, message: `El piso ${piso} no está habilitado en ${edificio.nombre}. Añádelo primero.` },
        409
      );
    }

    const tipoSolicitado = String(body?.tipo || '').trim();
    const opcionTipo =
      TIPOS_HABITACION.find((opcion) => opcion.tipo === tipoSolicitado) || TIPOS_HABITACION[0];
    const tipo = opcionTipo.tipo;
    const capacidad = opcionTipo.capacidad;

    const genero = GENEROS_HABITACION.includes(body?.genero) ? body.genero : 'Mixto';
    const accesibilidad = body?.accesibilidad === true || body?.accesibilidad === 'true';

    const amenidades = normalizarAmenidades(body?.amenidades);
    const descripcion =
      String(body?.descripcion || '').trim().slice(0, 300) ||
      `Habitación ${tipo.toLowerCase()} en ${edificio.nombre}, piso ${piso}.`;

    const habitaciones = await readJsonDb('habitaciones.json', habitacionesIniciales);

    const habitacionesDelEdificio = habitaciones.filter(
      (habitacion) => String(habitacion.edificio || '').trim() === edificio.nombre.trim()
    );
    const numero = calcularSiguienteNumero(
      habitacionesDelEdificio.map((habitacion) => habitacion.numero),
      piso
    );

    const prefijo = prefijoEdificio(edificio.nombre);
    let id = `HAB-${prefijo}-${numero}`;
    let sufijo = 2;
    while (habitaciones.some((habitacion) => habitacion.id === id)) {
      id = `HAB-${prefijo}-${numero}-${sufijo}`;
      sufijo += 1;
    }

    const nuevaHabitacion = {
      id,
      numero,
      edificio: edificio.nombre,
      piso: `Piso ${piso}`,
      pisoNumero: piso,
      tipo,
      capacidad,
      ocupantesActuales: 0,
      ocupantes: [],
      estado: 'Disponible',
      genero,
      accesibilidad,
      descripcion,
      amenidades: amenidades.length > 0 ? amenidades : ['Wi-Fi Eduroam', 'Escritorio'],
      imagen: '/assets/images/apartamento-imagen.jpg'
    };

    habitaciones.push(nuevaHabitacion);
    await writeJsonDb('habitaciones.json', habitaciones);

    return json(
      {
        success: true,
        message: `Habitación ${numero} creada en ${edificio.nombre}, piso ${piso}.`,
        habitacion: nuevaHabitacion,
        habitaciones
      },
      201
    );
  } catch (error) {
    console.error('Error en POST /api/habitaciones/create:', error);
    return json({ success: false, message: 'No fue posible crear la habitación.' }, 500);
  }
}
