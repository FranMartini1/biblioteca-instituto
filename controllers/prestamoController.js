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

/*
  Cambia automáticamente a "vencido" todo préstamo
  cuya fecha límite ya haya pasado.
*/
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
   DATOS PARA EL FORMULARIO
========================= */

const listarUsuariosDisponibles = async (req, res) => {
  try {
    const usuarios = await consultarTodos(`
      SELECT
        id,
        nombre,
        apellido,
        email
      FROM usuarios
      WHERE activo = 1
        AND rol = 'usuario'
      ORDER BY apellido, nombre
    `);

    return res.json(usuarios);
  } catch (error) {
    console.error(
      "Error al consultar usuarios:",
      error.message
    );

    return res.status(500).json({
      mensaje:
        "No se pudieron consultar los usuarios.",
    });
  }
};

const listarEjemplaresDisponibles = async (
  req,
  res
) => {
  try {
    const ejemplares = await consultarTodos(`
      SELECT
        ej.id,
        ej.codigo,
        ej.libro_id,
        l.titulo,
        l.isbn,

        GROUP_CONCAT(
          DISTINCT a.apellido || ', ' || a.nombre
        ) AS autores

      FROM ejemplares ej

      INNER JOIN libros l
        ON l.id = ej.libro_id

      LEFT JOIN libro_autor la
        ON la.libro_id = l.id

      LEFT JOIN autores a
        ON a.id = la.autor_id

      WHERE ej.estado = 'disponible'
        AND l.activo = 1

      GROUP BY
        ej.id,
        ej.codigo,
        ej.libro_id,
        l.titulo,
        l.isbn

      ORDER BY l.titulo, ej.codigo
    `);

    return res.json(ejemplares);
  } catch (error) {
    console.error(
      "Error al consultar ejemplares:",
      error.message
    );

    return res.status(500).json({
      mensaje:
        "No se pudieron consultar los ejemplares.",
    });
  }
};

/* =========================
   LISTADO DE PRÉSTAMOS
========================= */

const listarPrestamos = async (req, res) => {
  const buscar = (req.query.buscar || "").trim();
  const estado = req.query.estado || "todos";

  const estadosValidos = [
    "todos",
    "activos",
    "vencidos",
    "devueltos",
  ];

  if (!estadosValidos.includes(estado)) {
    return res.status(400).json({
      mensaje: "El filtro de estado no es válido.",
    });
  }

  try {
    await actualizarPrestamosVencidos();

    let consulta = `
      SELECT
        p.id,
        p.usuario_id,
        p.ejemplar_id,
        p.fecha_prestamo,
        p.fecha_vencimiento,
        p.fecha_devolucion,
        p.estado,

        u.nombre AS usuario_nombre,
        u.apellido AS usuario_apellido,
        u.email AS usuario_email,

        ej.codigo AS ejemplar_codigo,

        l.id AS libro_id,
        l.titulo AS libro_titulo,
        l.isbn AS libro_isbn

      FROM prestamos p

      INNER JOIN usuarios u
        ON u.id = p.usuario_id

      INNER JOIN ejemplares ej
        ON ej.id = p.ejemplar_id

      INNER JOIN libros l
        ON l.id = ej.libro_id

      WHERE 1 = 1
    `;

    const parametros = [];

    if (buscar) {
      consulta += `
        AND (
          u.nombre LIKE ?
          OR u.apellido LIKE ?
          OR u.email LIKE ?
          OR l.titulo LIKE ?
          OR COALESCE(l.isbn, '') LIKE ?
          OR ej.codigo LIKE ?
        )
      `;

      const textoBusqueda = `%${buscar}%`;

      parametros.push(
        textoBusqueda,
        textoBusqueda,
        textoBusqueda,
        textoBusqueda,
        textoBusqueda,
        textoBusqueda
      );
    }

    if (estado === "activos") {
      consulta += " AND p.estado = 'activo'";
    }

    if (estado === "vencidos") {
      consulta += " AND p.estado = 'vencido'";
    }

    if (estado === "devueltos") {
      consulta += " AND p.estado = 'devuelto'";
    }

    consulta += `
      ORDER BY
        CASE p.estado
          WHEN 'vencido' THEN 1
          WHEN 'activo' THEN 2
          WHEN 'devuelto' THEN 3
        END,
        p.fecha_prestamo DESC
    `;

    const prestamos = await consultarTodos(
      consulta,
      parametros
    );

    return res.json(prestamos);
  } catch (error) {
    console.error(
      "Error al consultar préstamos:",
      error.message
    );

    return res.status(500).json({
      mensaje:
        "No se pudieron consultar los préstamos.",
    });
  }
};

/* =========================
   REGISTRAR PRÉSTAMO
========================= */

const registrarPrestamo = async (req, res) => {
  const usuarioId = Number(req.body.usuario_id);
  const ejemplarId = Number(req.body.ejemplar_id);

  const fechaVencimiento =
    req.body.fecha_vencimiento?.trim();

  if (
    !Number.isInteger(usuarioId) ||
    usuarioId <= 0
  ) {
    return res.status(400).json({
      mensaje: "Seleccioná un usuario válido.",
    });
  }

  if (
    !Number.isInteger(ejemplarId) ||
    ejemplarId <= 0
  ) {
    return res.status(400).json({
      mensaje: "Seleccioná un ejemplar válido.",
    });
  }

  if (
    !fechaVencimiento ||
    !/^\d{4}-\d{2}-\d{2}$/.test(fechaVencimiento)
  ) {
    return res.status(400).json({
      mensaje:
        "Seleccioná una fecha de vencimiento válida.",
    });
  }

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  const fechaSeleccionada = new Date(
    `${fechaVencimiento}T00:00:00`
  );

  if (
    Number.isNaN(fechaSeleccionada.getTime()) ||
    fechaSeleccionada < hoy
  ) {
    return res.status(400).json({
      mensaje:
        "La fecha de vencimiento no puede ser anterior a hoy.",
    });
  }

  try {
    const usuario = await consultarUno(
      `
        SELECT id
        FROM usuarios
        WHERE id = ?
          AND rol = 'usuario'
          AND activo = 1
      `,
      [usuarioId]
    );

    if (!usuario) {
      return res.status(400).json({
        mensaje:
          "El usuario no existe o se encuentra inactivo.",
      });
    }

    const ejemplar = await consultarUno(
      `
        SELECT
          ej.id,
          ej.estado,
          l.activo AS libro_activo
        FROM ejemplares ej

        INNER JOIN libros l
          ON l.id = ej.libro_id

        WHERE ej.id = ?
      `,
      [ejemplarId]
    );

    if (!ejemplar) {
      return res.status(404).json({
        mensaje: "El ejemplar no existe.",
      });
    }

    if (
      ejemplar.estado !== "disponible" ||
      ejemplar.libro_activo !== 1
    ) {
      return res.status(400).json({
        mensaje:
          "El ejemplar seleccionado no está disponible.",
      });
    }

    await ejecutar("BEGIN TRANSACTION");

    const cambioEjemplar = await ejecutar(
      `
        UPDATE ejemplares
        SET estado = 'prestado'
        WHERE id = ?
          AND estado = 'disponible'
      `,
      [ejemplarId]
    );

    if (cambioEjemplar.cambios !== 1) {
      throw new Error(
        "El ejemplar dejó de estar disponible."
      );
    }

    const fechaCompleta =
      `${fechaVencimiento} 23:59:59`;

    const resultadoPrestamo = await ejecutar(
      `
        INSERT INTO prestamos (
          usuario_id,
          ejemplar_id,
          fecha_prestamo,
          fecha_vencimiento,
          fecha_devolucion,
          estado
        )
        VALUES (
          ?,
          ?,
          CURRENT_TIMESTAMP,
          ?,
          NULL,
          'activo'
        )
      `,
      [
        usuarioId,
        ejemplarId,
        fechaCompleta,
      ]
    );

    await ejecutar("COMMIT");

    return res.status(201).json({
      mensaje: "Préstamo registrado correctamente.",
      id: resultadoPrestamo.id,
    });
  } catch (error) {
    try {
      await ejecutar("ROLLBACK");
    } catch {
      // Puede que la transacción no haya comenzado.
    }

    console.error(
      "Error al registrar préstamo:",
      error.message
    );

    return res.status(500).json({
      mensaje:
        error.message ===
        "El ejemplar dejó de estar disponible."
          ? error.message
          : "No se pudo registrar el préstamo.",
    });
  }
};

/* =========================
   REGISTRAR DEVOLUCIÓN
========================= */

const registrarDevolucion = async (req, res) => {
  const prestamoId = Number(req.params.id);

  if (
    !Number.isInteger(prestamoId) ||
    prestamoId <= 0
  ) {
    return res.status(400).json({
      mensaje: "El préstamo indicado no es válido.",
    });
  }

  try {
    await actualizarPrestamosVencidos();

    const prestamo = await consultarUno(
      `
        SELECT
          p.id,
          p.ejemplar_id,
          p.estado,
          p.fecha_devolucion
        FROM prestamos p
        WHERE p.id = ?
      `,
      [prestamoId]
    );

    if (!prestamo) {
      return res.status(404).json({
        mensaje: "El préstamo no existe.",
      });
    }

    if (
      prestamo.estado === "devuelto" ||
      prestamo.fecha_devolucion
    ) {
      return res.status(400).json({
        mensaje:
          "La devolución de este préstamo ya fue registrada.",
      });
    }

    await ejecutar("BEGIN TRANSACTION");

    const resultadoPrestamo = await ejecutar(
      `
        UPDATE prestamos
        SET
          fecha_devolucion = CURRENT_TIMESTAMP,
          estado = 'devuelto'
        WHERE id = ?
          AND fecha_devolucion IS NULL
          AND estado IN ('activo', 'vencido')
      `,
      [prestamoId]
    );

    if (resultadoPrestamo.cambios !== 1) {
      throw new Error(
        "No se pudo actualizar el préstamo."
      );
    }

    await ejecutar(
      `
        UPDATE ejemplares
        SET estado =
          CASE
            WHEN (
              SELECT activo
              FROM libros
              WHERE libros.id = ejemplares.libro_id
            ) = 1
            THEN 'disponible'
            ELSE 'baja'
          END
        WHERE id = ?
      `,
      [prestamo.ejemplar_id]
    );

    await ejecutar("COMMIT");

    return res.json({
      mensaje: "Devolución registrada correctamente.",
    });
  } catch (error) {
    try {
      await ejecutar("ROLLBACK");
    } catch {
      // Puede que la transacción no haya comenzado.
    }

    console.error(
      "Error al registrar devolución:",
      error.message
    );

    return res.status(500).json({
      mensaje: "No se pudo registrar la devolución.",
    });
  }
};

/* =========================
   SOLICITUDES DE PRÉSTAMO
   PARA EL BIBLIOTECARIO
========================= */

const listarSolicitudesBibliotecario = async (
  req,
  res
) => {
  const buscar = (req.query.buscar || "").trim();
  const estado = req.query.estado || "todos";

  const estadosValidos = [
    "todos",
    "pendientes",
    "aprobadas",
    "rechazadas",
    "canceladas",
  ];

  if (!estadosValidos.includes(estado)) {
    return res.status(400).json({
      mensaje: "El filtro de estado no es válido.",
    });
  }

  let consulta = `
    SELECT
      sp.id,
      sp.usuario_id,
      sp.libro_id,
      sp.fecha_solicitud,
      sp.estado,

      u.nombre AS usuario_nombre,
      u.apellido AS usuario_apellido,
      u.email AS usuario_email,
      u.activo AS usuario_activo,

      l.titulo AS libro_titulo,
      l.isbn AS libro_isbn,
      l.activo AS libro_activo,

      e.nombre AS editorial,

      GROUP_CONCAT(
        DISTINCT a.apellido || ', ' || a.nombre
      ) AS autores,

      COUNT(
        DISTINCT CASE
          WHEN ej.estado = 'disponible'
          THEN ej.id
        END
      ) AS ejemplares_disponibles

    FROM solicitudes_prestamo sp

    INNER JOIN usuarios u
      ON u.id = sp.usuario_id

    INNER JOIN libros l
      ON l.id = sp.libro_id

    LEFT JOIN editoriales e
      ON e.id = l.editorial_id

    LEFT JOIN libro_autor la
      ON la.libro_id = l.id

    LEFT JOIN autores a
      ON a.id = la.autor_id

    LEFT JOIN ejemplares ej
      ON ej.libro_id = l.id

    WHERE 1 = 1
  `;

  const parametros = [];

  if (buscar) {
    consulta += `
      AND (
        u.nombre LIKE ?
        OR u.apellido LIKE ?
        OR u.email LIKE ?
        OR l.titulo LIKE ?
        OR COALESCE(l.isbn, '') LIKE ?
      )
    `;

    const texto = `%${buscar}%`;

    parametros.push(
      texto,
      texto,
      texto,
      texto,
      texto
    );
  }

  const correspondenciaEstados = {
    pendientes: "pendiente",
    aprobadas: "aprobada",
    rechazadas: "rechazada",
    canceladas: "cancelada",
  };

  if (estado !== "todos") {
    consulta += " AND sp.estado = ?";
    parametros.push(correspondenciaEstados[estado]);
  }

  consulta += `
    GROUP BY
      sp.id,
      sp.usuario_id,
      sp.libro_id,
      sp.fecha_solicitud,
      sp.estado,

      u.nombre,
      u.apellido,
      u.email,
      u.activo,

      l.titulo,
      l.isbn,
      l.activo,

      e.nombre

    ORDER BY
      CASE sp.estado
        WHEN 'pendiente' THEN 1
        WHEN 'aprobada' THEN 2
        WHEN 'rechazada' THEN 3
        WHEN 'cancelada' THEN 4
      END,
      sp.fecha_solicitud DESC
  `;

  try {
    const solicitudes = await consultarTodos(
      consulta,
      parametros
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

const aprobarSolicitud = async (req, res) => {
  const solicitudId = Number(req.params.id);

  const fechaVencimiento =
    req.body.fecha_vencimiento?.trim();

  if (
    !Number.isInteger(solicitudId) ||
    solicitudId <= 0
  ) {
    return res.status(400).json({
      mensaje: "La solicitud indicada no es válida.",
    });
  }

  if (
    !fechaVencimiento ||
    !/^\d{4}-\d{2}-\d{2}$/.test(fechaVencimiento)
  ) {
    return res.status(400).json({
      mensaje:
        "Seleccioná una fecha de vencimiento válida.",
    });
  }

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  const fechaSeleccionada = new Date(
    `${fechaVencimiento}T00:00:00`
  );

  if (
    Number.isNaN(fechaSeleccionada.getTime()) ||
    fechaSeleccionada < hoy
  ) {
    return res.status(400).json({
      mensaje:
        "La fecha de vencimiento no puede ser anterior a hoy.",
    });
  }

  try {
    const solicitud = await consultarUno(
      `
        SELECT
          sp.id,
          sp.usuario_id,
          sp.libro_id,
          sp.estado,

          u.activo AS usuario_activo,
          u.rol AS usuario_rol,

          l.activo AS libro_activo

        FROM solicitudes_prestamo sp

        INNER JOIN usuarios u
          ON u.id = sp.usuario_id

        INNER JOIN libros l
          ON l.id = sp.libro_id

        WHERE sp.id = ?
      `,
      [solicitudId]
    );

    if (!solicitud) {
      return res.status(404).json({
        mensaje: "La solicitud no existe.",
      });
    }

    if (solicitud.estado !== "pendiente") {
      return res.status(400).json({
        mensaje:
          "La solicitud ya fue procesada o cancelada.",
      });
    }

    if (
      solicitud.usuario_activo !== 1 ||
      solicitud.usuario_rol !== "usuario"
    ) {
      return res.status(400).json({
        mensaje:
          "El usuario de la solicitud no está habilitado.",
      });
    }

    if (solicitud.libro_activo !== 1) {
      return res.status(400).json({
        mensaje:
          "El libro de la solicitud está inactivo.",
      });
    }

    const prestamoExistente = await consultarUno(
      `
        SELECT p.id
        FROM prestamos p

        INNER JOIN ejemplares ej
          ON ej.id = p.ejemplar_id

        WHERE p.usuario_id = ?
          AND ej.libro_id = ?
          AND p.estado IN ('activo', 'vencido')
      `,
      [
        solicitud.usuario_id,
        solicitud.libro_id,
      ]
    );

    if (prestamoExistente) {
      return res.status(409).json({
        mensaje:
          "El usuario ya tiene este libro en préstamo.",
      });
    }

    const ejemplar = await consultarUno(
      `
        SELECT id
        FROM ejemplares
        WHERE libro_id = ?
          AND estado = 'disponible'
        ORDER BY id
        LIMIT 1
      `,
      [solicitud.libro_id]
    );

    if (!ejemplar) {
      return res.status(400).json({
        mensaje:
          "No hay ejemplares disponibles para aprobar la solicitud.",
      });
    }

    await ejecutar("BEGIN TRANSACTION");

    const resultadoEjemplar = await ejecutar(
      `
        UPDATE ejemplares
        SET estado = 'prestado'
        WHERE id = ?
          AND estado = 'disponible'
      `,
      [ejemplar.id]
    );

    if (resultadoEjemplar.cambios !== 1) {
      throw new Error(
        "El ejemplar dejó de estar disponible."
      );
    }

    const fechaCompleta =
      `${fechaVencimiento} 23:59:59`;

    const resultadoPrestamo = await ejecutar(
      `
        INSERT INTO prestamos (
          usuario_id,
          ejemplar_id,
          fecha_prestamo,
          fecha_vencimiento,
          fecha_devolucion,
          estado
        )
        VALUES (
          ?,
          ?,
          CURRENT_TIMESTAMP,
          ?,
          NULL,
          'activo'
        )
      `,
      [
        solicitud.usuario_id,
        ejemplar.id,
        fechaCompleta,
      ]
    );

    const resultadoSolicitud = await ejecutar(
      `
        UPDATE solicitudes_prestamo
        SET estado = 'aprobada'
        WHERE id = ?
          AND estado = 'pendiente'
      `,
      [solicitudId]
    );

    if (resultadoSolicitud.cambios !== 1) {
      throw new Error(
        "La solicitud ya fue procesada."
      );
    }

    await ejecutar("COMMIT");

    return res.json({
      mensaje:
        "Solicitud aprobada y préstamo registrado correctamente.",
      prestamo_id: resultadoPrestamo.id,
    });
  } catch (error) {
    try {
      await ejecutar("ROLLBACK");
    } catch {
      // Puede que la transacción no haya comenzado.
    }

    console.error(
      "Error al aprobar solicitud:",
      error.message
    );

    const erroresControlados = [
      "El ejemplar dejó de estar disponible.",
      "La solicitud ya fue procesada.",
    ];

    return res.status(500).json({
      mensaje: erroresControlados.includes(
        error.message
      )
        ? error.message
        : "No se pudo aprobar la solicitud.",
    });
  }
};

const rechazarSolicitud = async (req, res) => {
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
        SET estado = 'rechazada'
        WHERE id = ?
          AND estado = 'pendiente'
      `,
      [solicitudId]
    );

    if (resultado.cambios === 0) {
      return res.status(404).json({
        mensaje:
          "La solicitud no existe o ya fue procesada.",
      });
    }

    return res.json({
      mensaje: "Solicitud rechazada correctamente.",
    });
  } catch (error) {
    console.error(
      "Error al rechazar solicitud:",
      error.message
    );

    return res.status(500).json({
      mensaje:
        "No se pudo rechazar la solicitud.",
    });
  }
};

module.exports = {
  listarUsuariosDisponibles,
  listarEjemplaresDisponibles,
  listarPrestamos,
  registrarPrestamo,
  registrarDevolucion,

  listarSolicitudesBibliotecario,
  aprobarSolicitud,
  rechazarSolicitud,
};