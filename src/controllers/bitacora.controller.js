const { listar } = require('../services/bitacora.service');
const { validarFiltrosBitacora } = require('../validators/bitacora.validator');
const { responderError } = require('../helpers/errores.helper');

// GET /api/bitacora?desde=&hasta=&aplicacion=&accion=&tipo=&objeto=&usuario=&pagina=&tamano=
async function obtenerBitacora(req, res) {
    try {
        const { errores, datos } = validarFiltrosBitacora(req.query);
        if (errores.length > 0) {
            return res.status(400).json({ mensaje: 'Filtros no válidos', errores: errores });
        }

        const resultado = await listar(datos);
        res.json(resultado);
    } catch (error) {
        responderError(res, error, 'Error al obtener la bitácora');
    }
}

module.exports = { obtenerBitacora };
