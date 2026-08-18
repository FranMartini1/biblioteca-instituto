const db = require("../config/database");

/* =========================
   FUNCIONES AUXILIARES
========================= */

const ejecutar = (sql, parametros = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, parametros, function (error) {
      if (error) {
        reject(error);
        return;
      }

      resolve({
        id: this.lastID,
        cambios: this.changes,
      });
    });
  });
};

const consultarUno = (sql, parametros = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, parametros, (error, resultado) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(resultado);
    });
  });
};

const consultarTodos = (sql, parametros = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, parametros, (error, resultados) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(resultados);
    });
  });
};

const actualizarPrestamosVencidos = async () => {
  await ejecutar(`
    UPDATE prestamos
    SET estado = 'vencido'
    WHERE estado = 'activo'
      AND fecha_devolucion IS NULL
      AND DATE(fecha_vencimiento) <
          DATE('now', 'localtime')
  `);
};

/* =========================
   ESTADÍSTICAS GENERALES
========================= */

const obtenerEstadisticas = async (req, res) => {
  try {
    await actualizarPrestamosVencidos();

    const [
      resumen,
      librosMasPrestados,
      librosMasSolicitados,
      prestamosPorMes,
    ] = await Promise.all([
      consultarUno(`
        SELECT
          (
            SELECT COUNT(*)
            FROM libros
            WHERE activo = 1
          ) AS libros_activos,

          (
            SELECT COUNT(*)
            FROM ejemplares
            WHERE estado = 'disponible'
          ) AS ejemplares_disponibles,

          (
            SELECT COUNT(*)
            FROM usuarios
            WHERE activo = 1
              AND rol = 'usuario'
          ) AS usuarios_activos,

          (
            SELECT COUNT(*)
            FROM prestamos
          ) AS prestamos_totales,

          (
            SELECT COUNT(*)
            FROM prestamos
            WHERE estado = 'activo'
          ) AS prestamos_activos,

          (
            SELECT COUNT(*)
            FROM prestamos
            WHERE estado = 'vencido'
          ) AS prestamos_vencidos,

          (
            SELECT COUNT(*)
            FROM prestamos
            WHERE estado = 'devuelto'
          ) AS prestamos_devueltos,

          (
            SELECT COUNT(*)
            FROM solicitudes_prestamo
            WHERE estado = 'pendiente'
          ) AS solicitudes_pendientes
      `),

      consultarTodos(`
        SELECT
          l.id,
          l.titulo,
          l.isbn,

          GROUP_CONCAT(
            DISTINCT a.apellido || ', ' || a.nombre
          ) AS autores,

          COUNT(
            DISTINCT p.id
          ) AS total_prestamos,

          COUNT(
            DISTINCT CASE
              WHEN p.estado = 'activo'
              THEN p.id
            END
          ) AS prestamos_activos,

          COUNT(
            DISTINCT CASE
              WHEN p.estado = 'vencido'
              THEN p.id
            END
          ) AS prestamos_vencidos,

          COUNT(
            DISTINCT CASE
              WHEN p.estado = 'devuelto'
              THEN p.id
            END
          ) AS prestamos_devueltos

        FROM libros l

        INNER JOIN ejemplares ej
          ON ej.libro_id = l.id

        INNER JOIN prestamos p
          ON p.ejemplar_id = ej.id

        LEFT JOIN libro_autor la
          ON la.libro_id = l.id

        LEFT JOIN autores a
          ON a.id = la.autor_id

        GROUP BY
          l.id,
          l.titulo,
          l.isbn

        HAVING COUNT(DISTINCT p.id) > 0

        ORDER BY
          total_prestamos DESC,
          l.titulo ASC

        LIMIT 10
      `),

      consultarTodos(`
        SELECT
          l.id,
          l.titulo,
          l.isbn,

          GROUP_CONCAT(
            DISTINCT a.apellido || ', ' || a.nombre
          ) AS autores,

          COUNT(
            DISTINCT sp.id
          ) AS total_solicitudes,

          COUNT(
            DISTINCT CASE
              WHEN sp.estado = 'pendiente'
              THEN sp.id
            END
          ) AS solicitudes_pendientes,

          COUNT(
            DISTINCT CASE
              WHEN sp.estado = 'aprobada'
              THEN sp.id
            END
          ) AS solicitudes_aprobadas,

          COUNT(
            DISTINCT CASE
              WHEN sp.estado = 'rechazada'
              THEN sp.id
            END
          ) AS solicitudes_rechazadas,

          COUNT(
            DISTINCT CASE
              WHEN sp.estado = 'cancelada'
              THEN sp.id
            END
          ) AS solicitudes_canceladas

        FROM libros l

        INNER JOIN solicitudes_prestamo sp
          ON sp.libro_id = l.id

        LEFT JOIN libro_autor la
          ON la.libro_id = l.id

        LEFT JOIN autores a
          ON a.id = la.autor_id

        GROUP BY
          l.id,
          l.titulo,
          l.isbn

        HAVING COUNT(DISTINCT sp.id) > 0

        ORDER BY
          total_solicitudes DESC,
          l.titulo ASC

        LIMIT 10
      `),

      consultarTodos(`
        SELECT
          STRFTIME(
            '%Y-%m',
            fecha_prestamo
          ) AS periodo,

          COUNT(*) AS cantidad

        FROM prestamos

        WHERE DATE(fecha_prestamo) >= DATE(
          'now',
          'localtime',
          'start of month',
          '-11 months'
        )

        GROUP BY
          STRFTIME('%Y-%m', fecha_prestamo)

        ORDER BY periodo ASC
      `),
    ]);

    return res.json({
      resumen,
      libros_mas_prestados: librosMasPrestados,
      libros_mas_solicitados: librosMasSolicitados,
      prestamos_por_mes: prestamosPorMes,
    });
  } catch (error) {
    console.error(
      "Error al obtener estadísticas:",
      error.message
    );

    return res.status(500).json({
      mensaje:
        "No se pudieron obtener las estadísticas.",
    });
  }
};

module.exports = {
  obtenerEstadisticas,
};