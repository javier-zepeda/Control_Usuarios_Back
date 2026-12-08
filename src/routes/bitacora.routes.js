const { Router } = require('express');
const { autenticar } = require('../middlewares/autenticacion.middleware');
const { requierePermiso } = require('../middlewares/permisos.middleware');
const { obtenerBitacora } = require('../controllers/bitacora.controller');

const router = Router();

// GET /api/bitacora?desde=&hasta=&aplicacion=&accion=&tipo=&objeto=&usuario=&pagina=&tamano=
//   → cambios hechos en el Control de Usuarios, de lo más nuevo a lo más viejo
router.get('/', autenticar, requierePermiso('bitacora.ver'), obtenerBitacora);

module.exports = router;
