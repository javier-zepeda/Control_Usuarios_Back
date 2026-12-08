const { leerId } = require('./comunes.validator');

// Validación de los filtros de la bitácora.

const ACCIONES = [
    'USUARIO_CREAR', 'USUARIO_EDITAR', 'USUARIO_ACTIVAR', 'USUARIO_DESACTIVAR', 'ROLES_USUARIO_CAMBIAR',
    'ROL_CREAR', 'ROL_EDITAR', 'ROL_ACTIVAR', 'ROL_DESACTIVAR', 'PERMISOS_ROL_CAMBIAR',
    'PERMISO_DESCRIPCION'
];
const TIPOS = ['USUARIO', 'ROL', 'PERMISO'];

const TAMANO_PAGINA = 50;      // renglones por página si no se pide otro
const TAMANO_MAXIMO = 200;

// Filtros (todos opcionales):
//   ?desde=2026-11-01&hasta=2026-11-30   → fechas (hasta incluye todo ese día)
//   &aplicacion=5                         → cambios de esa aplicación
//   &accion=ROL_CREAR                     → solo esa acción
//   &tipo=USUARIO&objeto=89               → historial de un usuario, rol o permiso (objeto necesita tipo)
//   &usuario=6                            → cambios hechos por esa persona
//   &pagina=1&tamano=50
function validarFiltrosBitacora(consulta) {
    const errores = [];

    const datos = {
        desde: leerFecha(errores, consulta.desde, 'desde'),
        hasta: leerFecha(errores, consulta.hasta, 'hasta'),
        aplicacionId: leerIdOpcional(errores, consulta.aplicacion, 'aplicacion'),
        accion: null,
        tipo: null,
        objetoId: leerIdOpcional(errores, consulta.objeto, 'objeto'),
        usuarioId: leerIdOpcional(errores, consulta.usuario, 'usuario'),
        pagina: leerIdOpcional(errores, consulta.pagina, 'pagina') || 1,
        tamano: leerIdOpcional(errores, consulta.tamano, 'tamano') || TAMANO_PAGINA
    };

    if (tieneValor(consulta.accion)) {
        if (ACCIONES.includes(consulta.accion)) {
            datos.accion = consulta.accion;
        } else {
            errores.push('El filtro «accion» no es válido');
        }
    }

    if (tieneValor(consulta.tipo)) {
        if (TIPOS.includes(consulta.tipo)) {
            datos.tipo = consulta.tipo;
        } else {
            errores.push('El filtro «tipo» debe ser USUARIO, ROL o PERMISO');
        }
    }

    if (datos.objetoId !== null && datos.tipo === null) {
        errores.push('El filtro «objeto» necesita también el filtro «tipo»');
    }
    if (datos.desde !== null && datos.hasta !== null && datos.desde > datos.hasta) {
        errores.push('La fecha «desde» no puede ser después de «hasta»');
    }
    if (datos.tamano > TAMANO_MAXIMO) {
        errores.push('El filtro «tamano» admite máximo ' + TAMANO_MAXIMO);
    }

    return { errores: errores, datos: datos };
}

function tieneValor(valor) {
    return valor !== undefined && valor !== '';
}

// Un id que puede no venir (null), o error si viene mal
function leerIdOpcional(errores, valor, nombreCampo) {
    if (!tieneValor(valor)) {
        return null;
    }
    const id = leerId(valor);
    if (id === null) {
        errores.push('El filtro «' + nombreCampo + '» no es válido');
    }
    return id;
}

// Fecha con formato AAAA-MM-DD (se devuelve como texto), o null si no viene
function leerFecha(errores, valor, nombreCampo) {
    if (!tieneValor(valor)) {
        return null;
    }

    const esFormatoValido = typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor);

    // Revisa que la fecha exista (por ejemplo, que no sea 2026-02-30 ni 2026-13-01)
    let esFechaReal = false;
    if (esFormatoValido) {
        const fecha = new Date(valor + 'T00:00:00Z');
        esFechaReal = !isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
    }

    if (!esFechaReal) {
        errores.push('El filtro «' + nombreCampo + '» debe ser una fecha AAAA-MM-DD');
        return null;
    }
    return valor;
}

module.exports = { validarFiltrosBitacora };
