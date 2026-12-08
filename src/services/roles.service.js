const { QueryTypes } = require('sequelize');
const baseDatos = require('../config/baseDatos');
const { CODIGO_APLICACION } = require('../config/aplicacion');
const { ErrorDeRegla } = require('../helpers/errores.helper');
const { buscarAplicacion, buscarAplicacionParaCambiar } = require('./aplicaciones.service');
const { revisarQueQuedeAdministrador } = require('./protecciones.service');
const bitacora = require('./bitacora.service');

// Roles de cada aplicación y sus permisos.

// Reglas:
//   1. Los roles no se borran: se desactivan. Los usuarios lo conservan, pero sin sus permisos.
//   2. El nombre de un rol es único dentro de su aplicación (sin importar mayúsculas).
//   3. Los permisos no se crean ni se borran aquí (los crea por script cada aplicación):
//      solo se asignan a los roles y se les cambia la descripción.
//   4. es_defecto_app (rol automático) se muestra pero no se cambia.
//   5. Al cambiar permisos solo se borran los que se quitan y se insertan los nuevos.
//   6. En el Control de Usuarios siempre debe quedar al menos un administrador (protecciones.service.js).
//   7. Cada cambio deja su renglón en la bitácora, en la misma transacción.

// ---------------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------------

// La aplicación con sus roles. Cada rol trae los ids de sus permisos y cuántos usuarios activos lo tienen.
async function listarRolesDeAplicacion(idAplicacion) {
    const aplicacion = await buscarAplicacion(idAplicacion);

    if (aplicacion === null) {
        throw new ErrorDeRegla('La aplicación no existe', 404);
    }

    const roles = await baseDatos.query(
        `SELECT r.id, r.nombre, r.descripcion, r.activo, r.es_defecto_app,
                (SELECT COUNT(*)
                 FROM dbo.COTI_tbl_usuario_rol ur
                 JOIN dbo.COTI_tbl_usuarios u ON u.id = ur.usuario_id
                 WHERE ur.rol_id = r.id AND u.activo = 1) AS usuarios
         FROM dbo.COTI_tbl_roles r
         WHERE r.aplicacion_id = :aplicacion_id
         ORDER BY r.nombre`,
        { replacements: { aplicacion_id: idAplicacion }, type: QueryTypes.SELECT }
    );

    // Los permisos de todos los roles en una sola consulta
    const asignaciones = await baseDatos.query(
        `SELECT rp.rol_id, rp.permiso_id
         FROM dbo.COTI_tbl_rol_permiso rp
         JOIN dbo.COTI_tbl_roles r ON r.id = rp.rol_id
         WHERE r.aplicacion_id = :aplicacion_id`,
        { replacements: { aplicacion_id: idAplicacion }, type: QueryTypes.SELECT }
    );

    for (const rol of roles) {
        rol.permisos = asignaciones
            .filter((fila) => fila.rol_id === rol.id)
            .map((fila) => fila.permiso_id);
    }

    return { aplicacion: aplicacion, roles: roles };
}

// Permisos de una aplicación, con su grupo (la parte antes del punto: 'pases.crear' → 'pases')
async function listarPermisosDeAplicacion(idAplicacion) {
    const aplicacion = await buscarAplicacion(idAplicacion);

    if (aplicacion === null) {
        throw new ErrorDeRegla('La aplicación no existe', 404);
    }

    const permisos = await buscarPermisosDeAplicacion(idAplicacion);

    return permisos.map((permiso) => ({
        id: permiso.id,
        nombre: permiso.nombre,
        descripcion: permiso.descripcion,
        grupo: permiso.nombre.split('.')[0]
    }));
}

// ---------------------------------------------------------------------------
// Cambios de roles
// ---------------------------------------------------------------------------

// Crea un rol activo y sin permisos (los permisos se le dan después).
//   datos → { nombre, descripcion } ya validados
// Devuelve el id del rol nuevo.
async function crearRol(idAplicacion, datos, operador) {
    try {
        return await baseDatos.transaction(async (transaccion) => {
            const aplicacion = await buscarAplicacionParaCambiar(idAplicacion, transaccion);

            await revisarNombreLibre(aplicacion, datos.nombre, null, transaccion);

            const filas = await baseDatos.query(
                `INSERT INTO dbo.COTI_tbl_roles (nombre, descripcion, activo, aplicacion_id)
                 OUTPUT INSERTED.id
                 VALUES (:nombre, :descripcion, 1, :aplicacion_id)`,
                {
                    replacements: {
                        nombre: datos.nombre,
                        descripcion: datos.descripcion,
                        aplicacion_id: aplicacion.id
                    },
                    type: QueryTypes.SELECT,
                    transaction: transaccion
                }
            );
            const idRol = filas[0].id;

            await bitacora.registrar(transaccion, operador, {
                accion: 'ROL_CREAR',
                aplicacionId: aplicacion.id,
                tipoObjeto: 'ROL',
                objetoId: idRol,
                descripcion: 'Creó el rol "' + datos.nombre + '" en ' + aplicacion.nombre,
                antes: null,
                despues: { nombre: datos.nombre, descripcion: datos.descripcion }
            });

            return idRol;
        });
    } catch (error) {
        throw traducirNombreRepetido(error);
    }
}

// Cambia el nombre y la descripción. Devuelve false si ya eran esos (no hay nada que guardar).
async function editarRol(idRol, datos, operador) {
    try {
        return await baseDatos.transaction(async (transaccion) => {
            const rol = await buscarRolParaCambiar(idRol, transaccion);
            const aplicacion = await buscarAplicacionParaCambiar(rol.aplicacion_id, transaccion);

            if (rol.nombre === datos.nombre && rol.descripcion === datos.descripcion) {
                return false;
            }

            await revisarNombreLibre(aplicacion, datos.nombre, rol.id, transaccion);

            await baseDatos.query(
                `UPDATE dbo.COTI_tbl_roles
                 SET nombre = :nombre, descripcion = :descripcion
                 WHERE id = :id`,
                {
                    replacements: { nombre: datos.nombre, descripcion: datos.descripcion, id: rol.id },
                    transaction: transaccion
                }
            );

            let descripcion = 'Editó el rol "' + rol.nombre + '" de ' + aplicacion.nombre;
            if (rol.nombre !== datos.nombre) {
                descripcion = 'Cambió el nombre del rol "' + rol.nombre + '" de ' + aplicacion.nombre + ' a "' + datos.nombre + '"';
            }

            await bitacora.registrar(transaccion, operador, {
                accion: 'ROL_EDITAR',
                aplicacionId: aplicacion.id,
                tipoObjeto: 'ROL',
                objetoId: rol.id,
                descripcion: descripcion,
                antes: { nombre: rol.nombre, descripcion: rol.descripcion },
                despues: { nombre: datos.nombre, descripcion: datos.descripcion }
            });

            return true;
        });
    } catch (error) {
        throw traducirNombreRepetido(error);
    }
}

// Activa o desactiva un rol. Devuelve cuántos usuarios activos lo tienen (a cuántos afecta).
async function cambiarEstadoRol(idRol, activo, operador) {
    return baseDatos.transaction(async (transaccion) => {
        const rol = await buscarRolParaCambiar(idRol, transaccion);
        const aplicacion = await buscarAplicacionParaCambiar(rol.aplicacion_id, transaccion);

        if (rol.activo === activo) {
            throw new ErrorDeRegla(activo ? 'El rol ya está activo' : 'El rol ya está inactivo');
        }

        await baseDatos.query(
            `UPDATE dbo.COTI_tbl_roles SET activo = :activo WHERE id = :id`,
            { replacements: { activo: activo ? 1 : 0, id: rol.id }, transaction: transaccion }
        );

        if (!activo && aplicacion.codigo === CODIGO_APLICACION) {
            await revisarQueQuedeAdministrador(transaccion);
        }

        const usuarios = await contarUsuariosDelRol(rol.id, transaccion);

        let descripcion = 'Activó el rol "' + rol.nombre + '" de ' + aplicacion.nombre;
        if (!activo) {
            descripcion = 'Desactivó el rol "' + rol.nombre + '" de ' + aplicacion.nombre;
        }
        descripcion += ' (lo tienen ' + usuarios + ' usuarios activos)';

        await bitacora.registrar(transaccion, operador, {
            accion: activo ? 'ROL_ACTIVAR' : 'ROL_DESACTIVAR',
            aplicacionId: aplicacion.id,
            tipoObjeto: 'ROL',
            objetoId: rol.id,
            descripcion: descripcion,
            antes: { activo: rol.activo },
            despues: { activo: activo }
        });

        return usuarios;
    });
}

// Deja al rol con exactamente estos permisos. Una lista vacía lo deja sin permisos.
// Devuelve { huboCambio, usuarios } (usuarios = cuántos usuarios activos tienen el rol).
async function cambiarPermisosDeRol(idRol, idsPermisos, operador) {
    return baseDatos.transaction(async (transaccion) => {
        const rol = await buscarRolParaCambiar(idRol, transaccion);
        const aplicacion = await buscarAplicacionParaCambiar(rol.aplicacion_id, transaccion);

        // Todos los permisos pedidos deben ser de la aplicación del rol
        const permisosApp = await buscarPermisosDeAplicacion(aplicacion.id, transaccion);
        for (const idPermiso of idsPermisos) {
            if (!permisosApp.some((permiso) => permiso.id === idPermiso)) {
                throw new ErrorDeRegla('El permiso ' + idPermiso + ' no es de la aplicación ' + aplicacion.nombre);
            }
        }

        const actuales = await baseDatos.query(
            `SELECT permiso_id FROM dbo.COTI_tbl_rol_permiso WHERE rol_id = :rol_id`,
            { replacements: { rol_id: rol.id }, type: QueryTypes.SELECT, transaction: transaccion }
        );
        const idsActuales = actuales.map((fila) => fila.permiso_id);

        const idsQuitar = idsActuales.filter((id) => !idsPermisos.includes(id));
        const idsAgregar = idsPermisos.filter((id) => !idsActuales.includes(id));

        const usuarios = await contarUsuariosDelRol(rol.id, transaccion);

        if (idsQuitar.length === 0 && idsAgregar.length === 0) {
            return { huboCambio: false, usuarios: usuarios };
        }

        for (const idPermiso of idsQuitar) {
            await baseDatos.query(
                `DELETE FROM dbo.COTI_tbl_rol_permiso WHERE rol_id = :rol_id AND permiso_id = :permiso_id`,
                { replacements: { rol_id: rol.id, permiso_id: idPermiso }, transaction: transaccion }
            );
        }
        for (const idPermiso of idsAgregar) {
            await baseDatos.query(
                `INSERT INTO dbo.COTI_tbl_rol_permiso (rol_id, permiso_id) VALUES (:rol_id, :permiso_id)`,
                { replacements: { rol_id: rol.id, permiso_id: idPermiso }, transaction: transaccion }
            );
        }

        if (aplicacion.codigo === CODIGO_APLICACION) {
            await revisarQueQuedeAdministrador(transaccion);
        }

        // Nombres de los permisos, para que la bitácora se lea fácil
        const nombreDe = (id) => permisosApp.find((permiso) => permiso.id === id).nombre;

        let descripcion = 'Cambió los permisos del rol "' + rol.nombre + '" de ' + aplicacion.nombre + '.';
        if (idsAgregar.length > 0) {
            descripcion += ' Agregó: ' + idsAgregar.map(nombreDe).join(', ') + '.';
        }
        if (idsQuitar.length > 0) {
            descripcion += ' Quitó: ' + idsQuitar.map(nombreDe).join(', ') + '.';
        }

        await bitacora.registrar(transaccion, operador, {
            accion: 'PERMISOS_ROL_CAMBIAR',
            aplicacionId: aplicacion.id,
            tipoObjeto: 'ROL',
            objetoId: rol.id,
            descripcion: descripcion,
            antes: { permisos: idsActuales.map(nombreDe).sort() },
            despues: { permisos: idsPermisos.map(nombreDe).sort() }
        });

        return { huboCambio: true, usuarios: usuarios };
    });
}

// ---------------------------------------------------------------------------
// Cambios de permisos
// ---------------------------------------------------------------------------

// Cambia solo la descripción de un permiso. Devuelve false si ya era esa.
async function cambiarDescripcionPermiso(idPermiso, descripcion, operador) {
    return baseDatos.transaction(async (transaccion) => {
        const filas = await baseDatos.query(
            `SELECT p.id, p.nombre, p.descripcion, p.aplicacion_id, a.nombre AS aplicacion_nombre
             FROM dbo.COTI_tbl_permisos p
             JOIN dbo.tbl_aplicaciones a ON a.id = p.aplicacion_id
             WHERE p.id = :id`,
            { replacements: { id: idPermiso }, type: QueryTypes.SELECT, transaction: transaccion }
        );

        if (filas.length === 0) {
            throw new ErrorDeRegla('El permiso no existe', 404);
        }
        const permiso = filas[0];

        if (permiso.descripcion === descripcion) {
            return false;
        }

        await baseDatos.query(
            `UPDATE dbo.COTI_tbl_permisos SET descripcion = :descripcion WHERE id = :id`,
            { replacements: { descripcion: descripcion, id: permiso.id }, transaction: transaccion }
        );

        await bitacora.registrar(transaccion, operador, {
            accion: 'PERMISO_DESCRIPCION',
            aplicacionId: permiso.aplicacion_id,
            tipoObjeto: 'PERMISO',
            objetoId: permiso.id,
            descripcion: 'Cambió la descripción del permiso ' + permiso.nombre + ' de ' + permiso.aplicacion_nombre,
            antes: { descripcion: permiso.descripcion },
            despues: { descripcion: descripcion }
        });

        return true;
    });
}

// ---------------------------------------------------------------------------
// Ayudantes
// ---------------------------------------------------------------------------

// El rol, o error 404 si no existe
async function buscarRolParaCambiar(idRol, transaccion) {
    const filas = await baseDatos.query(
        `SELECT id, nombre, descripcion, activo, aplicacion_id
         FROM dbo.COTI_tbl_roles
         WHERE id = :id`,
        { replacements: { id: idRol }, type: QueryTypes.SELECT, transaction: transaccion }
    );

    if (filas.length === 0) {
        throw new ErrorDeRegla('El rol no existe', 404);
    }
    return filas[0];
}

// Error 409 si ya hay otro rol con ese nombre en la aplicación.
// idRolActual → el rol que se está editando (para no chocar consigo mismo), o null al crear.
async function revisarNombreLibre(aplicacion, nombre, idRolActual, transaccion) {
    const filas = await baseDatos.query(
        `SELECT id
         FROM dbo.COTI_tbl_roles
         WHERE aplicacion_id = :aplicacion_id
           AND LOWER(nombre) = LOWER(:nombre)
           AND (:id_actual IS NULL OR id <> :id_actual)`,
        {
            replacements: { aplicacion_id: aplicacion.id, nombre: nombre, id_actual: idRolActual },
            type: QueryTypes.SELECT,
            transaction: transaccion
        }
    );

    if (filas.length > 0) {
        throw new ErrorDeRegla('Ya existe un rol con ese nombre en ' + aplicacion.nombre, 409, { id: filas[0].id });
    }
}

// Por si dos personas guardan el mismo nombre al mismo tiempo (índice único de nombre por aplicación)
function traducirNombreRepetido(error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
        return new ErrorDeRegla('Ya existe un rol con ese nombre en la aplicación', 409);
    }
    return error;
}

async function buscarPermisosDeAplicacion(idAplicacion, transaccion = null) {
    return baseDatos.query(
        `SELECT id, nombre, descripcion
         FROM dbo.COTI_tbl_permisos
         WHERE aplicacion_id = :aplicacion_id
         ORDER BY nombre`,
        { replacements: { aplicacion_id: idAplicacion }, type: QueryTypes.SELECT, transaction: transaccion }
    );
}

// Cuántos usuarios activos tienen el rol
async function contarUsuariosDelRol(idRol, transaccion) {
    const filas = await baseDatos.query(
        `SELECT COUNT(*) AS total
         FROM dbo.COTI_tbl_usuario_rol ur
         JOIN dbo.COTI_tbl_usuarios u ON u.id = ur.usuario_id
         WHERE ur.rol_id = :rol_id AND u.activo = 1`,
        { replacements: { rol_id: idRol }, type: QueryTypes.SELECT, transaction: transaccion }
    );
    return filas[0].total;
}

module.exports = {
    listarRolesDeAplicacion,
    listarPermisosDeAplicacion,
    crearRol,
    editarRol,
    cambiarEstadoRol,
    cambiarPermisosDeRol,
    cambiarDescripcionPermiso
};
