const { limpiarTexto, validarObligatorio, leerListaDeIds } = require('./comunes.validator');

// Validaciones de los datos que manda el front para roles y permisos.

// Largo máximo de los campos de texto (igual que en la base):
const LARGO_NOMBRE = 100;
const LARGO_DESCRIPCION = 300;

// Cuerpo esperado al crear o editar un rol:
// {
//   nombre: 'Cajero',
//   descripcion: 'Cobra los pases en caja'   ← opcional (vacía = sin descripción)
// }
function validarRol(cuerpo) {
    const errores = [];

    const datos = {
        nombre: limpiarTexto(cuerpo.nombre),
        descripcion: leerDescripcion(errores, cuerpo.descripcion)
    };

    validarObligatorio(errores, datos.nombre, 'nombre', LARGO_NOMBRE);

    return { errores: errores, datos: datos };
}

// Cuerpo esperado al cambiar los permisos de un rol: { permisos: [1, 2, 3] }
// Una lista vacía deja al rol sin permisos.
function validarPermisosDeRol(cuerpo) {
    const errores = [];

    if (!Array.isArray(cuerpo.permisos)) {
        errores.push('Debe mandar la lista de permisos (vacía para dejar el rol sin permisos)');
        return { errores: errores, datos: { permisos: [] } };
    }

    const datos = { permisos: leerListaDeIds(errores, cuerpo.permisos, 'permisos') };

    return { errores: errores, datos: datos };
}

// Cuerpo esperado al cambiar la descripción de un permiso: { descripcion: 'Crear pases de salida' }
function validarDescripcionPermiso(cuerpo) {
    const errores = [];

    const datos = { descripcion: leerDescripcion(errores, cuerpo.descripcion) };

    return { errores: errores, datos: datos };
}

// La descripción es opcional: si viene vacía se guarda como null (sin descripción)
function leerDescripcion(errores, valor) {
    if (valor !== undefined && valor !== null && typeof valor !== 'string') {
        errores.push('El campo «descripcion» debe ser texto');
        return null;
    }

    const descripcion = limpiarTexto(valor);

    if (descripcion === '') {
        return null;
    }
    if (descripcion.length > LARGO_DESCRIPCION) {
        errores.push('El campo «descripcion» admite máximo ' + LARGO_DESCRIPCION + ' caracteres');
    }
    return descripcion;
}

module.exports = { validarRol, validarPermisosDeRol, validarDescripcionPermiso };
