/**
 * ============================================================================
 * REPOSITORIO DEL PADRÓN INSTITUCIONAL
 * ============================================================================
 * UBICACIÓN: src/lib/server/padronRepository.ts
 *
 * Encapsula la lectura/escritura de `src/data/padron.json` y la provisión de
 * cuentas en `usuarios.json`. En producción este paso lo haría el SSO; en la
 * demo mantiene el flujo completo: el admin registra a la persona y esa
 * persona ya puede autenticarse con su correo institucional.
 */

import { readJsonDb, writeJsonDb } from './jsonDb';
import padronInicial from '@data/padron.json';
import usuariosIniciales from '@data/usuarios.json';
import type { PadronEstudiante } from '@lib/shared/elegibilidad';

const PASSWORD_DEMO = 'contraUSER123';

export async function leerPadron(): Promise<PadronEstudiante[]> {
  return readJsonDb<PadronEstudiante[]>('padron.json', padronInicial as PadronEstudiante[]);
}

interface UsuarioInstitucional {
  id?: string;
  email: string;
  password: string;
  rol: string;
  cedula: string;
  nombre: string;
  nombreCompleto: string;
  carrera?: string;
  facultad?: string;
  genero?: string;
  estado: string;
  periodo: string;
  aceptado: number;
  habitacionId: string | null;
  habitacionNumero: string | null;
  edificio: string | null;
  piso: string | null;
  pagosAlDia: boolean;
  montoPendiente: number;
  becaPorcentaje: number;
  origen?: string;
  [key: string]: unknown;
}

async function sincronizarUsuarios(registros: PadronEstudiante[]): Promise<number> {
  const usuarios = await readJsonDb<UsuarioInstitucional[]>(
    'usuarios.json',
    usuariosIniciales as UsuarioInstitucional[]
  );
  let creados = 0;

  for (const registro of registros) {
    const indice = usuarios.findIndex((u) => String(u.cedula) === String(registro.cedula));

    if (indice === -1) {
      usuarios.push({
        id: `est-${registro.cedula}`,
        email: registro.email,
        password: PASSWORD_DEMO,
        rol: 'Estudiante',
        cedula: registro.cedula,
        nombre: registro.nombreCompleto.split(' ')[0] || registro.nombreCompleto,
        nombreCompleto: registro.nombreCompleto,
        carrera: registro.carrera,
        facultad: registro.facultad,
        genero: registro.genero,
        estado: 'Activo',
        periodo: registro.periodo,
        aceptado: 0,
        habitacionId: null,
        habitacionNumero: null,
        edificio: null,
        piso: null,
        pagosAlDia: true,
        montoPendiente: 0,
        becaPorcentaje: 100,
        origen: 'padron',
        documentosRenovacion: {
          requiereRenovacion: false,
          estado: 'Pendiente de postulación',
          mensaje: 'Aún no cuentas con una plaza habitacional adjudicada.',
          proximaFecha: 'N/A'
        }
      });
      creados += 1;
      continue;
    }

    const usuario = usuarios[indice];
    usuario.email = registro.email;
    usuario.nombreCompleto = registro.nombreCompleto;
    usuario.nombre = registro.nombreCompleto.split(' ')[0] || usuario.nombre;
    usuario.carrera = registro.carrera;
    usuario.facultad = registro.facultad;
    usuario.genero = registro.genero;
    usuario.periodo = registro.periodo;
  }

  await writeJsonDb('usuarios.json', usuarios);
  return creados;
}

export interface ResultadoGuardadoPadron {
  padron: PadronEstudiante[];
  creados: number;
  actualizados: number;
  cuentasCreadas: number;
}

/**
 * Inserta o actualiza registros por cédula y provisiona sus cuentas.
 */
export async function guardarEnPadron(
  registros: PadronEstudiante[]
): Promise<ResultadoGuardadoPadron> {
  const padron = await leerPadron();
  let creados = 0;
  let actualizados = 0;

  for (const registro of registros) {
    const indice = padron.findIndex((p) => String(p.cedula) === String(registro.cedula));
    if (indice === -1) {
      padron.push(registro);
      creados += 1;
    } else {
      padron[indice] = { ...padron[indice], ...registro };
      actualizados += 1;
    }
  }

  await writeJsonDb('padron.json', padron);
  const cuentasCreadas = await sincronizarUsuarios(registros);

  return { padron, creados, actualizados, cuentasCreadas };
}
