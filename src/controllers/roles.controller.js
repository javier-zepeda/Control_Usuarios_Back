const {
    listarRolesDeAplicacion,
    listarPermisosDeAplicacion,
    crearRol,
    editarRol,
    cambiarEstadoRol,
    cambiarPermisosDeRol,
    cambiarDescripcionPermiso
} = require('../services/roles.service');
const { validarRol, validarPermisosDeRol, validarDescripcionPermiso } = require('../validators/roles.validator');
const { validarEstado } = require('../validators/usuarios.validator');
const { leerId } = require('../validators/comunes.validator');
const { responderError } = require('../helpers/errores.helper');

// Cada función: 1) lee y valida lo que manda el front, 2) llama al servicio, 3) responde.

// GET /api/aplicaciones/:id/roles
async function obtenerRolesDeAplicacion(req, res) {
    try {
        const idAplicacion = leerId(req.params.id);
        if (idAplicacion === null) {
            return res.status(400).json({ mensaje: 'El número de aplicación no es válido' });
        }

        const resultado = await listarRolesDeAplicacion(idAplicacion);
        res.json(resultado);
    } catch (error) {
        responderError(res, error, 'Error al obtener los roles');
    }
}

// GET /api/aplicaciones/:id/permisos
async function obtenerPermisosDeAplicacion(req, res) {
    try {
        const idAplicacion = leerId(req.params.id);
        if (idAplicacion === null) {
            return res.status(400).json({ mensaje: 'El número de aplicación no es válido' });
        }

        const permisos = await listarPermisosDeAplicacion(idAplicacion);
        res.json(permisos);
    } catch (error) {
        responderError(res, error, 'Error al obtener los permisos');
    }
}

// POST /api/aplicaciones/:id/roles   { nombre, descripcion }
async function agregarRol(req, res) {
    try {
        const idAplicacion = leerId(req.params.id);
        if (idAplicacion === null) {
            return res.status(400).json({ mensaje: 'El número de aplicación no es válido' });
        }

        const { errores, datos } = validarRol(req.body);
        if (errores.length > 0) {
            return res.status(400).json({ mensaje: 'Revise los datos del rol', errores: errores });
        }

        const idRol = await crearRol(idAplicacion, datos, req.usuario);
        res.status(201).json({ mensaje: 'Rol creado', id: idRol });
    } catch (error) {
        responderError(res, error, 'Error al crear el rol');
    }
}

// PUT /api/roles/:id   { nombre, descripcion }
async function editarUnRol(req, res) {
    try {
        const idRol = leerId(req.params.id);
        if (idRol === null) {
            return res.status(400).json({ mensaje: 'El número de rol no es válido' });
        }

        const { errores, datos } = validarRol(req.body);
        if (errores.length > 0) {
            return res.status(400).json({ mensaje: 'Revise los datos del rol', errores: errores });
        }

        const huboCambio = await editarRol(idRol, datos, req.usuario);
        res.json({ mensaje: huboCambio ? 'Rol actualizado' : 'Sin cambios' });
    } catch (error) {
        responderError(res, error, 'Error al editar el rol');
    }
}

// PUT /api/roles/:id/estado   { activo: true | false }
async function editarEstadoRol(req, res) {
    try {
        const idRol = leerId(req.params.id);
        if (idRol === null) {
            return res.status(400).json({ mensaje: 'El número de rol no es válido' });
        }

        const { errores, datos } = validarEstado(req.body);
        if (errores.length > 0) {
            return res.status(400).json({ mensaje: 'Revise los datos', errores: errores });
        }

        const usuarios = await cambiarEstadoRol(idRol, datos.activo, req.usuario);
        res.json({
            mensaje: datos.activo ? 'Rol activado' : 'Rol desactivado',
            usuarios: usuarios
        });
    } catch (error) {
        responderError(res, error, 'Error al cambiar el estado del rol');
    }
}

// PUT /api/roles/:id/permisos   { permisos: [1, 2, 3] }
async function editarPermisosDeRol(req, res) {
    try {
        const idRol = leerId(req.params.id);
        if (idRol === null) {
            return res.status(400).json({ mensaje: 'El número de rol no es válido' });
        }

        const { errores, datos } = validarPermisosDeRol(req.body);
        if (errores.length > 0) {
            return res.status(400).json({ mensaje: 'Revise los permisos', errores: errores });
        }

        const resultado = await cambiarPermisosDeRol(idRol, datos.permisos, req.usuario);
        res.json({
            mensaje: resultado.huboCambio ? 'Permisos actualizados' : 'Sin cambios',
            usuarios: resultado.usuarios
        });
    } catch (error) {
        responderError(res, error, 'Error al cambiar los permisos del rol');
    }
}

// PUT /api/permisos/:id   { descripcion }
async function editarDescripcionPermiso(req, res) {
    try {
        const idPermiso = leerId(req.params.id);
        if (idPermiso === null) {
            return res.status(400).json({ mensaje: 'El número de permiso no es válido' });
        }

        const { errores, datos } = validarDescripcionPermiso(req.body);
        if (errores.length > 0) {
            return res.status(400).json({ mensaje: 'Revise la descripción', errores: errores });
        }

        const huboCambio = await cambiarDescripcionPermiso(idPermiso, datos.descripcion, req.usuario);
        res.json({ mensaje: huboCambio ? 'Descripción actualizada' : 'Sin cambios' });
    } catch (error) {
        responderError(res, error, 'Error al cambiar la descripción del permiso');
    }
}

module.exports = {
    obtenerRolesDeAplicacion,
    obtenerPermisosDeAplicacion,
    agregarRol,
    editarUnRol,
    editarEstadoRol,
    editarPermisosDeRol,
    editarDescripcionPermiso
};
