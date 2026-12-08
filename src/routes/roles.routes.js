const { Router } = require('express');
const { autenticar } = require('../middlewares/autenticacion.middleware');
const { requierePermiso } = require('../middlewares/permisos.middleware');
const { editarUnRol, editarEstadoRol, editarPermisosDeRol } = require('../controllers/roles.controller');

const router = Router();

// (Las rutas para ver y crear roles están en aplicaciones.routes.js: /api/aplicaciones/:id/roles)

// PUT /api/roles/:id           → cambiar el nombre o la descripción
router.put('/:id', autenticar, requierePermiso('roles.editar'), editarUnRol);

// PUT /api/roles/:id/estado    → activar o desactivar
router.put('/:id/estado', autenticar, requierePermiso('roles.editar'), editarEstadoRol);

// PUT /api/roles/:id/permisos  → dejar el rol con exactamente esos permisos
router.put('/:id/permisos', autenticar, requierePermiso('roles.editar_permisos'), editarPermisosDeRol);

module.exports = router;
