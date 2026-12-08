const { Router } = require('express');
const { autenticar } = require('../middlewares/autenticacion.middleware');
const { requierePermiso, requiereAlgunPermiso } = require('../middlewares/permisos.middleware');
const { obtenerAplicaciones } = require('../controllers/aplicaciones.controller');
const { obtenerRolesDeAplicacion, obtenerPermisosDeAplicacion, agregarRol } = require('../controllers/roles.controller');

const router = Router();

// GET /api/aplicaciones → todas las aplicaciones con sus roles
// (la usan Usuarios, Roles y Bitácora: basta con poder ver cualquiera de las tres)
router.get('/', autenticar, requiereAlgunPermiso('usuarios.ver', 'roles.ver', 'bitacora.ver'), obtenerAplicaciones);

// GET /api/aplicaciones/:id/roles    → roles con sus permisos y cuántos usuarios los tienen
router.get('/:id/roles', autenticar, requierePermiso('roles.ver'), obtenerRolesDeAplicacion);

// GET /api/aplicaciones/:id/permisos → permisos de la aplicación, con su grupo
router.get('/:id/permisos', autenticar, requierePermiso('roles.ver'), obtenerPermisosDeAplicacion);

// POST /api/aplicaciones/:id/roles   → crear un rol (activo y sin permisos)
router.post('/:id/roles', autenticar, requierePermiso('roles.editar'), agregarRol);

module.exports = router;
