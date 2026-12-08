// middleware que solo deja pasar a quien tenga el permiso indicado.
// Uso en una ruta:  router.get('/', autenticar, requierePermiso('usuarios.ver'), listarUsuarios);
function requierePermiso(permiso) {
  return function verificarPermiso(req, res, next) {
    const permisosDelUsuario = req.usuario.permisos;

    if (!permisosDelUsuario.includes(permiso)) {
      return res.status(403).json({
        mensaje: 'No tiene permiso para realizar esta acción',
        permisoRequerido: permiso
      });
    }
 
    next();
  };
}

// Deja pasar a quien tenga AL MENOS UNO de los permisos indicados.
// Uso: requiereAlgunPermiso('usuarios.ver', 'roles.ver')
function requiereAlgunPermiso(...permisos) {
  return function verificarAlgunPermiso(req, res, next) {
    const permisosDelUsuario = req.usuario.permisos;
    const tieneAlguno = permisos.some(permiso => permisosDelUsuario.includes(permiso));

    if (!tieneAlguno) {
      return res.status(403).json({
        mensaje: 'No tiene permiso para realizar esta acción',
        permisoRequerido: permisos.join(' o ')
      });
    }

    next();
  };
}

module.exports = { requierePermiso, requiereAlgunPermiso };