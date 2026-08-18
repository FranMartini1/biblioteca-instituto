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
   BÚSQUEDA DE LIBROS
========================= */

const buscarLibros = async (req, res) => {
  const buscar = (req.query.buscar || "").trim();

  const disponibilidad =
    req.query.disponibilidad || "todos";

  const filtrosValidos = [
    "todos",
    "disponibles",
    "no_disponibles",
  ];

  if (!filtrosValidos.includes(disponibilidad)) {
    return res.status(400).json({
      mensaje:
        "El filtro de disponibilidad no es válido.",
    });
  }

  let consulta = `
    SELECT
      l.id,
      l.titulo,
      l.isbn,
      l.anio_publicacion,
      l.categoria,
      l.descripcion,

      e.nombre AS editorial,

      GROUP_CONCAT(
        DISTINCT a.apellido || ', ' || a.nombre
      ) AS autores,

      COUNT(DISTINCT ej.id) AS ejemplares_total,

      COUNT(
        DISTINCT CASE
          WHEN ej.estado = 'disponible'
          THEN ej.id
        END
      ) AS ejemplares_disponibles

    FROM libros l

    LEFT JOIN editoriales e
      ON e.id = l.editorial_id

    LEFT JOIN libro_autor la
      ON la.libro_id = l.id

    LEFT JOIN autores a
      ON a.id = la.autor_id

    LEFT JOIN ejemplares ej
      ON ej.libro_id = l.id

    WHERE l.activo = 1
  `;

  const parametros = [];

  if (buscar) {
    consulta += `
      AND (
        l.titulo LIKE ?
        OR COALESCE(l.isbn, '') LIKE ?
        OR COALESCE(l.categoria, '') LIKE ?
        OR COALESCE(e.nombre, '') LIKE ?
        OR EXISTS (
          SELECT 1
          FROM libro_autor la_busqueda

          INNER JOIN autores a_busqueda
            ON a_busqueda.id = la_busqueda.autor_id

          WHERE la_busqueda.libro_id = l.id
            AND (
              a_busqueda.nombre LIKE ?
              OR a_busqueda.apellido LIKE ?
            )
        )
      )
    `;

    const texto = `%${buscar}%`;

    parametros.push(
      texto,
      texto,
      texto,
      texto,
      texto,
      texto
    );
  }

  consulta += `
    GROUP BY
      l.id,
      l.titulo,
      l.isbn,
      l.anio_publicacion,
      l.categoria,
      l.descripcion,
      e.nombre
  `;

  if (disponibilidad === "disponibles") {
    consulta += `
      HAVING COUNT(
        DISTINCT CASE
          WHEN ej.estado = 'disponible'
          THEN ej.id
        END
      ) > 0
    `;
  }

  if (disponibilidad === "no_disponibles") {
    consulta += `
      HAVING COUNT(
        DISTINCT CASE
          WHEN ej.estado = 'disponible'
          THEN ej.id
        END
      ) = 0
    `;
  }

  consulta += " ORDER BY l.titulo";

  try {
    const libros = await consultarTodos(
      consulta,
      parametros
    );

    return res.json(libros);
  } catch (error) {
    console.error(
      "Error al buscar libros:",
      error.message
    );

    return res.status(500).json({
      mensaje: "No se pudieron consultar los libros.",
    });
  }
};

/* =========================
   HISTORIAL DEL USUARIO
========================= */

const obtenerHistorial = async (req, res) => {
  const usuarioId = req.session.usuario.id;

  try {
    await actualizarPrestamosVencidos();

    const historial = await consultarTodos(
      `
        SELECT
          p.id,
          p.fecha_prestamo,
          p.fecha_vencimiento,
          p.fecha_devolucion,
          p.estado,

          ej.codigo AS ejemplar_codigo,

          l.id AS libro_id,
          l.titulo,
          l.isbn,

          GROUP_CONCAT(
            DISTINCT a.apellido || ', ' || a.nombre
          ) AS autores

        FROM prestamos p

        INNER JOIN ejemplares ej
          ON ej.id = p.ejemplar_id

        INNER JOIN libros l
          ON l.id = ej.libro_id

        LEFT JOIN libro_autor la
          ON la.libro_id = l.id

        LEFT JOIN autores a
          ON a.id = la.autor_id

        WHERE p.usuario_id = ?

        GROUP BY
          p.id,
          p.fecha_prestamo,
          p.fecha_vencimiento,
          p.fecha_devolucion,
          p.estado,
          ej.codigo,
          l.id,
          l.titulo,
          l.isbn

        ORDER BY p.fecha_prestamo DESC
      `,
      [usuarioId]
    );

    return res.json(historial);
  } catch (error) {
    console.error(
      "Error al consultar historial:",
      error.message
    );

    return res.status(500).json({
      mensaje:
        "No se pudo consultar el historial de préstamos.",
    });
  }
};

/* =========================
   SOLICITUDES DE PRÉSTAMO
========================= */

const listarSolicitudes = async (req, res) => {
  const usuarioId = req.session.usuario.id;

  try {
    const solicitudes = await consultarTodos(
      `
        SELECT
          sp.id,
          sp.libro_id,
          sp.fecha_solicitud,
          sp.estado,

          l.titulo,
          l.isbn,

          GROUP_CONCAT(
            DISTINCT a.apellido || ', ' || a.nombre
          ) AS autores

        FROM solicitudes_prestamo sp

        INNER JOIN libros l
          ON l.id = sp.libro_id

        LEFT JOIN libro_autor la
          ON la.libro_id = l.id

        LEFT JOIN autores a
          ON a.id = la.autor_id

        WHERE sp.usuario_id = ?

        GROUP BY
          sp.id,
          sp.libro_id,
          sp.fecha_solicitud,
          sp.estado,
          l.titulo,
          l.isbn

        ORDER BY sp.fecha_solicitud DESC
      `,
      [usuarioId]
    );

    return res.json(solicitudes);
  } catch (error) {
    console.error(
      "Error al consultar solicitudes:",
      error.message
    );

    return res.status(500).json({
      mensaje:
        "No se pudieron consultar las solicitudes.",
    });
  }
};

const crearSolicitud = async (req, res) => {
  const usuarioId = req.session.usuario.id;
  const libroId = Number(req.body.libro_id);

  if (
    !Number.isInteger(libroId) ||
    libroId <= 0
  ) {
    return res.status(400).json({
      mensaje: "El libro indicado no es válido.",
    });
  }

  try {
    const libro = await consultarUno(
      `
        SELECT id, titulo
        FROM libros
        WHERE id = ?
          AND activo = 1
      `,
      [libroId]
    );

    if (!libro) {
      return res.status(404).json({
        mensaje:
          "El libro no existe o se encuentra inactivo.",
      });
    }

    const disponibilidad = await consultarUno(
      `
        SELECT COUNT(*) AS cantidad
        FROM ejemplares
        WHERE libro_id = ?
          AND estado = 'disponible'
      `,
      [libroId]
    );

    if (Number(disponibilidad.cantidad) === 0) {
      return res.status(400).json({
        mensaje:
          "Actualmente no hay ejemplares disponibles.",
      });
    }

    const solicitudPendiente = await consultarUno(
      `
        SELECT id
        FROM solicitudes_prestamo
        WHERE usuario_id = ?
          AND libro_id = ?
          AND estado = 'pendiente'
      `,
      [usuarioId, libroId]
    );

    if (solicitudPendiente) {
      return res.status(409).json({
        mensaje:
          "Ya tenés una solicitud pendiente para este libro.",
      });
    }

    const prestamoActual = await consultarUno(
      `
        SELECT p.id
        FROM prestamos p

        INNER JOIN ejemplares ej
          ON ej.id = p.ejemplar_id

        WHERE p.usuario_id = ?
          AND ej.libro_id = ?
          AND p.estado IN ('activo', 'vencido')
      `,
      [usuarioId, libroId]
    );

    if (prestamoActual) {
      return res.status(409).json({
        mensaje:
          "Ya tenés un ejemplar de este libro en préstamo.",
      });
    }

    const resultado = await ejecutar(
      `
        INSERT INTO solicitudes_prestamo (
          usuario_id,
          libro_id,
          fecha_solicitud,
          estado
        )
        VALUES (
          ?,
          ?,
          CURRENT_TIMESTAMP,
          'pendiente'
        )
      `,
      [usuarioId, libroId]
    );

    return res.status(201).json({
      mensaje:
        "Solicitud de préstamo enviada correctamente.",
      id: resultado.id,
    });
  } catch (error) {
    console.error(
      "Error al crear solicitud:",
      error.message
    );

    return res.status(500).json({
      mensaje:
        "No se pudo registrar la solicitud.",
    });
  }
};

const cancelarSolicitud = async (req, res) => {
  const usuarioId = req.session.usuario.id;
  const solicitudId = Number(req.params.id);

  if (
    !Number.isInteger(solicitudId) ||
    solicitudId <= 0
  ) {
    return res.status(400).json({
      mensaje: "La solicitud indicada no es válida.",
    });
  }

  try {
    const resultado = await ejecutar(
      `
        UPDATE solicitudes_prestamo
        SET estado = 'cancelada'
        WHERE id = ?
          AND usuario_id = ?
          AND estado = 'pendiente'
      `,
      [solicitudId, usuarioId]
    );

    if (resultado.cambios === 0) {
      return res.status(404).json({
        mensaje:
          "La solicitud no existe o ya no puede cancelarse.",
      });
    }

    return res.json({
      mensaje: "Solicitud cancelada correctamente.",
    });
  } catch (error) {
    console.error(
      "Error al cancelar solicitud:",
      error.message
    );

    return res.status(500).json({
      mensaje:
        "No se pudo cancelar la solicitud.",
    });
  }
};

module.exports = {
  buscarLibros,
  obtenerHistorial,
  listarSolicitudes,
  crearSolicitud,
  cancelarSolicitud,
};