const { QueryTypes } = require('sequelize');
const baseDatos = require('../config/baseDatos');

// Bitácora del Control de Usuarios (tabla Control_Usuarios.bitacora).

// Largo de la columna descripcion
const LARGO_DESCRIPCION = 500;

// Guarda un renglón en la bitácora.
//   transaccion → la transacción del cambio
//   operador    → quien hace el cambio (req.usuario)
//   datos       → {
//       accion:       'USUARIO_CREAR', 'ROLES_USUARIO_CAMBIAR', ...
//       aplicacionId: id de la aplicación, o null si el cambio no es de una aplicación
//       tipoObjeto:   'USUARIO', 'ROL' o 'PERMISO'
//       objetoId:     id del usuario, rol o permiso
//       descripcion:  texto que se lee fácil
//       antes:        cómo estaba (objeto), o null
//       despues:      cómo quedó (objeto), o null
//   }

async function registrar(transaccion, operador, datos) {
    await baseDatos.query(
        `INSERT INTO Control_Usuarios.bitacora
            (usuario_id, correo, accion, aplicacion_id, tipo_objeto, objeto_id, descripcion, antes, despues)
         VALUES
            (:usuario_id, :correo, :accion, :aplicacion_id, :tipo_objeto, :objeto_id, :descripcion, :antes, :despues)`,
        {
            replacements: {
                usuario_id: operador.id,
                correo: operador.correo,
                accion: datos.accion,
                aplicacion_id: datos.aplicacionId,
                tipo_objeto: datos.tipoObjeto,
                objeto_id: datos.objetoId,
                descripcion: datos.descripcion.slice(0, LARGO_DESCRIPCION),
                antes: aJson(datos.antes),
                despues: aJson(datos.despues)
            },
            transaction: transaccion
        }
    );
}

function aJson(valor) {
    if (valor === null || valor === undefined) {
        return null;
    }
    return JSON.stringify(valor);
}

// Consulta la bitácora con filtros, de lo más nuevo a lo más viejo y por páginas.
//   filtros → los datos de validarFiltrosBitacora (bitacora.validator.js)
// Devuelve { total, pagina, tamano, registros }.
async function listar(filtros) {
    const condiciones = [];
    const parametros = {};

    if (filtros.desde !== null) {
        condiciones.push('b.fecha >= :desde');
        parametros.desde = filtros.desde;
    }
    if (filtros.hasta !== null) {
        // "hasta" incluye todo ese día: menor que el día siguiente
        condiciones.push('b.fecha < DATEADD(DAY, 1, CAST(:hasta AS date))');
        parametros.hasta = filtros.hasta;
    }
    if (filtros.aplicacionId !== null) {
        condiciones.push('b.aplicacion_id = :aplicacion_id');
        parametros.aplicacion_id = filtros.aplicacionId;
    }
    if (filtros.accion !== null) {
        condiciones.push('b.accion = :accion');
        parametros.accion = filtros.accion;
    }
    if (filtros.tipo !== null) {
        condiciones.push('b.tipo_objeto = :tipo');
        parametros.tipo = filtros.tipo;
    }
    if (filtros.objetoId !== null) {
        condiciones.push('b.objeto_id = :objeto_id');
        parametros.objeto_id = filtros.objetoId;
    }
    if (filtros.usuarioId !== null) {
        condiciones.push('b.usuario_id = :usuario_id');
        parametros.usuario_id = filtros.usuarioId;
    }

    let donde = '';
    if (condiciones.length > 0) {
        donde = 'WHERE ' + condiciones.join(' AND ');
    }

    const conteo = await baseDatos.query(
        `SELECT COUNT(*) AS total FROM Control_Usuarios.bitacora b ${donde}`,
        { replacements: parametros, type: QueryTypes.SELECT }
    );

    const registros = await baseDatos.query(
        // fecha como texto (igual que en Pases): es la hora de Guatemala que guarda SQL Server,
        // y así el front no la corre 6 horas creyendo que es UTC
        `SELECT b.id_bitacora AS id, CONVERT(VARCHAR(19), b.fecha, 126) AS fecha, b.usuario_id, b.correo, u.nombre AS usuario_nombre,
                b.accion, b.aplicacion_id, a.nombre AS aplicacion_nombre,
                b.tipo_objeto, b.objeto_id, b.descripcion, b.antes, b.despues
         FROM Control_Usuarios.bitacora b
         LEFT JOIN dbo.COTI_tbl_usuarios u ON u.id = b.usuario_id
         LEFT JOIN dbo.tbl_aplicaciones a  ON a.id = b.aplicacion_id
         ${donde}
         ORDER BY b.fecha DESC, b.id_bitacora DESC
         OFFSET :saltar ROWS FETCH NEXT :tamano ROWS ONLY`,
        {
            replacements: {
                ...parametros,
                saltar: (filtros.pagina - 1) * filtros.tamano,
                tamano: filtros.tamano
            },
            type: QueryTypes.SELECT
        }
    );

    // antes y despues se guardan como texto JSON: se mandan al front como objetos
    for (const registro of registros) {
        registro.id = Number(registro.id);   // bigint llega como texto
        registro.antes = deJson(registro.antes);
        registro.despues = deJson(registro.despues);
    }

    return {
        total: conteo[0].total,
        pagina: filtros.pagina,
        tamano: filtros.tamano,
        registros: registros
    };
}

function deJson(texto) {
    if (texto === null) {
        return null;
    }
    return JSON.parse(texto);
}

module.exports = { registrar, listar };
