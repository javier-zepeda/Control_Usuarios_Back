const { Router } = require('express');
const { autenticar } = require('../middlewares/autenticacion.middleware');
const { requierePermiso } = require('../middlewares/permisos.middleware');
const { editarDescripcionPermiso } = require('../controllers/roles.controller');

const router = Router();

// (Los permisos se ven en /api/aplicaciones/:id/permisos; aquí no se crean ni se borran)

// PUT /api/permisos/:id  → cambiar solo la descripción
router.put('/:id', autenticar, requierePermiso('roles.editar_permisos'), editarDescripcionPermiso);

module.exports = router;
