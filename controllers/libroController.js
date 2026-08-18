const db = require("../config/database");

/* =========================
   AUTORES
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

const listarAutores = (req, res) => {
  db.all(
    `
      SELECT id, nombre, apellido, activo
      FROM autores
      ORDER BY apellido, nombre
    `,
    [],
    (error, autores) => {
      if (error) {
        console.error(
          "Error al consultar autores:",
          error.message
        );

        return res.status(500).json({
          mensaje: "No se pudieron consultar los autores.",
        });
      }

      return res.json(autores);
    }
  );
};

const crearAutor = (req, res) => {
  const nombre = req.body.nombre?.trim();
  const apellido = req.body.apellido?.trim();

  if (!nombre || !apellido) {
    return res.status(400).json({
      mensaje: "Completá el nombre y el apellido.",
    });
  }

  db.get(
    `
      SELECT id
      FROM autores
      WHERE nombre = ? COLLATE NOCASE
        AND apellido = ? COLLATE NOCASE
    `,
    [nombre, apellido],
    (error, autorExistente) => {
      if (error) {
        console.error(
          "Error al verificar autor:",
          error.message
        );

        return res.status(500).json({
          mensaje: "No se pudo registrar el autor.",
        });
      }

      if (autorExistente) {
        return res.status(409).json({
          mensaje: "Ese autor ya se encuentra registrado.",
        });
      }

      db.run(
        `
          INSERT INTO autores (
            nombre,
            apellido,
            activo
          )
          VALUES (?, ?, 1)
        `,
        [nombre, apellido],
        function (errorInsercion) {
          if (errorInsercion) {
            console.error(
              "Error al registrar autor:",
              errorInsercion.message
            );

            return res.status(500).json({
              mensaje: "No se pudo registrar el autor.",
            });
          }

          return res.status(201).json({
            mensaje: "Autor registrado correctamente.",
            id: this.lastID,
          });
        }
      );
    }
  );
};

const actualizarAutor = (req, res) => {
  const id = Number(req.params.id);
  const nombre = req.body.nombre?.trim();
  const apellido = req.body.apellido?.trim();

  if (!Number.isInteger(id) || !nombre || !apellido) {
    return res.status(400).json({
      mensaje: "Los datos enviados no son válidos.",
    });
  }

  db.get(
    `
      SELECT id
      FROM autores
      WHERE nombre = ? COLLATE NOCASE
        AND apellido = ? COLLATE NOCASE
        AND id != ?
    `,
    [nombre, apellido, id],
    (error, autorExistente) => {
      if (error) {
        console.error(
          "Error al verificar autor:",
          error.message
        );

        return res.status(500).json({
          mensaje: "No se pudo modificar el autor.",
        });
      }

      if (autorExistente) {
        return res.status(409).json({
          mensaje: "Ya existe otro autor con esos datos.",
        });
      }

      db.run(
        `
          UPDATE autores
          SET nombre = ?, apellido = ?
          WHERE id = ?
        `,
        [nombre, apellido, id],
        function (errorActualizacion) {
          if (errorActualizacion) {
            console.error(
              "Error al modificar autor:",
              errorActualizacion.message
            );

            return res.status(500).json({
              mensaje: "No se pudo modificar el autor.",
            });
          }

          if (this.changes === 0) {
            return res.status(404).json({
              mensaje: "El autor no existe.",
            });
          }

          return res.json({
            mensaje: "Autor modificado correctamente.",
          });
        }
      );
    }
  );
};

const cambiarEstadoAutor = (req, res) => {
  const id = Number(req.params.id);
  const activo = Number(req.body.activo);

  if (
    !Number.isInteger(id) ||
    ![0, 1].includes(activo)
  ) {
    return res.status(400).json({
      mensaje: "El estado enviado no es válido.",
    });
  }

  db.run(
    `
      UPDATE autores
      SET activo = ?
      WHERE id = ?
    `,
    [activo, id],
    function (error) {
      if (error) {
        console.error(
          "Error al cambiar estado del autor:",
          error.message
        );

        return res.status(500).json({
          mensaje: "No se pudo cambiar el estado.",
        });
      }

      if (this.changes === 0) {
        return res.status(404).json({
          mensaje: "El autor no existe.",
        });
      }

      return res.json({
        mensaje:
          activo === 1
            ? "Autor reactivado correctamente."
            : "Autor dado de baja correctamente.",
      });
    }
  );
};

/* =========================
   EDITORIALES
========================= */

const listarEditoriales = (req, res) => {
  db.all(
    `
      SELECT id, nombre, activo
      FROM editoriales
      ORDER BY nombre
    `,
    [],
    (error, editoriales) => {
      if (error) {
        console.error(
          "Error al consultar editoriales:",
          error.message
        );

        return res.status(500).json({
          mensaje:
            "No se pudieron consultar las editoriales.",
        });
      }

      return res.json(editoriales);
    }
  );
};

const crearEditorial = (req, res) => {
  const nombre = req.body.nombre?.trim();

  if (!nombre) {
    return res.status(400).json({
      mensaje: "Ingresá el nombre de la editorial.",
    });
  }

  db.get(
    `
      SELECT id
      FROM editoriales
      WHERE nombre = ? COLLATE NOCASE
    `,
    [nombre],
    (error, editorialExistente) => {
      if (error) {
        console.error(
          "Error al verificar editorial:",
          error.message
        );

        return res.status(500).json({
          mensaje: "No se pudo registrar la editorial.",
        });
      }

      if (editorialExistente) {
        return res.status(409).json({
          mensaje:
            "Esa editorial ya se encuentra registrada.",
        });
      }

      db.run(
        `
          INSERT INTO editoriales (
            nombre,
            activo
          )
          VALUES (?, 1)
        `,
        [nombre],
        function (errorInsercion) {
          if (errorInsercion) {
            console.error(
              "Error al registrar editorial:",
              errorInsercion.message
            );

            return res.status(500).json({
              mensaje:
                "No se pudo registrar la editorial.",
            });
          }

          return res.status(201).json({
            mensaje:
              "Editorial registrada correctamente.",
            id: this.lastID,
          });
        }
      );
    }
  );
};

const actualizarEditorial = (req, res) => {
  const id = Number(req.params.id);
  const nombre = req.body.nombre?.trim();

  if (!Number.isInteger(id) || !nombre) {
    return res.status(400).json({
      mensaje: "Los datos enviados no son válidos.",
    });
  }

  db.get(
    `
      SELECT id
      FROM editoriales
      WHERE nombre = ? COLLATE NOCASE
        AND id != ?
    `,
    [nombre, id],
    (error, editorialExistente) => {
      if (error) {
        console.error(
          "Error al verificar editorial:",
          error.message
        );

        return res.status(500).json({
          mensaje: "No se pudo modificar la editorial.",
        });
      }

      if (editorialExistente) {
        return res.status(409).json({
          mensaje:
            "Ya existe otra editorial con ese nombre.",
        });
      }

      db.run(
        `
          UPDATE editoriales
          SET nombre = ?
          WHERE id = ?
        `,
        [nombre, id],
        function (errorActualizacion) {
          if (errorActualizacion) {
            console.error(
              "Error al modificar editorial:",
              errorActualizacion.message
            );

            return res.status(500).json({
              mensaje:
                "No se pudo modificar la editorial.",
            });
          }

          if (this.changes === 0) {
            return res.status(404).json({
              mensaje: "La editorial no existe.",
            });
          }

          return res.json({
            mensaje:
              "Editorial modificada correctamente.",
          });
        }
      );
    }
  );
};

const cambiarEstadoEditorial = (req, res) => {
  const id = Number(req.params.id);
  const activo = Number(req.body.activo);

  if (
    !Number.isInteger(id) ||
    ![0, 1].includes(activo)
  ) {
    return res.status(400).json({
      mensaje: "El estado enviado no es válido.",
    });
  }

  db.run(
    `
      UPDATE editoriales
      SET activo = ?
      WHERE id = ?
    `,
    [activo, id],
    function (error) {
      if (error) {
        console.error(
          "Error al cambiar estado de editorial:",
          error.message
        );

        return res.status(500).json({
          mensaje: "No se pudo cambiar el estado.",
        });
      }

      if (this.changes === 0) {
        return res.status(404).json({
          mensaje: "La editorial no existe.",
        });
      }

      return res.json({
        mensaje:
          activo === 1
            ? "Editorial reactivada correctamente."
            : "Editorial dada de baja correctamente.",
      });
    }
  );
};

/* =========================
   LIBROS Y EJEMPLARES
========================= */

const obtenerAutoresValidos = (autoresRecibidos) => {
  const lista = Array.isArray(autoresRecibidos)
    ? autoresRecibidos
    : [autoresRecibidos];

  return [
    ...new Set(
      lista
        .map(Number)
        .filter(id => Number.isInteger(id) && id > 0)
    ),
  ];
};

const listarLibros = async (req, res) => {
  const buscar = (req.query.buscar || "").trim();
  const estado = req.query.estado || "todos";

  const disponibilidad =
    req.query.disponibilidad || "todos";

  let consulta = `
    SELECT
      l.id,
      l.titulo,
      l.isbn,
      l.editorial_id,
      l.anio_publicacion,
      l.categoria,
      l.descripcion,
      l.activo,
      e.nombre AS editorial,

      GROUP_CONCAT(
        DISTINCT a.apellido || ', ' || a.nombre
      ) AS autores,

      GROUP_CONCAT(
        DISTINCT a.id
      ) AS autor_ids,

      COUNT(DISTINCT ej.id) AS ejemplares_total,

      COUNT(
        DISTINCT CASE
          WHEN ej.estado = 'disponible'
          THEN ej.id
        END
      ) AS ejemplares_disponibles,

      COUNT(
        DISTINCT CASE
          WHEN ej.estado = 'prestado'
          THEN ej.id
        END
      ) AS ejemplares_prestados

    FROM libros l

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
        l.titulo LIKE ?
        OR COALESCE(l.isbn, '') LIKE ?
        OR COALESCE(l.categoria, '') LIKE ?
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
      texto
    );
  }

  if (estado === "activos") {
    consulta += " AND l.activo = 1";
  }

  if (estado === "inactivos") {
    consulta += " AND l.activo = 0";
  }

  consulta += `
    GROUP BY
      l.id,
      l.titulo,
      l.isbn,
      l.editorial_id,
      l.anio_publicacion,
      l.categoria,
      l.descripcion,
      l.activo,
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
      "Error al consultar libros:",
      error.message
    );

    return res.status(500).json({
      mensaje: "No se pudieron consultar los libros.",
    });
  }
};

const crearLibro = async (req, res) => {
  const titulo = req.body.titulo?.trim();
  const isbn = req.body.isbn?.trim() || null;

  const editorialId = Number(
    req.body.editorial_id
  );

  const anioPublicacion = req.body.anio_publicacion
    ? Number(req.body.anio_publicacion)
    : null;

  const categoria =
    req.body.categoria?.trim() || null;

  const descripcion =
    req.body.descripcion?.trim() || null;

  const autores = obtenerAutoresValidos(
    req.body.autores
  );

  const cantidadEjemplares = Number(
    req.body.cantidad_ejemplares
  );

  if (!titulo) {
    return res.status(400).json({
      mensaje: "Ingresá el título del libro.",
    });
  }

  if (
    !Number.isInteger(editorialId) ||
    editorialId <= 0
  ) {
    return res.status(400).json({
      mensaje: "Seleccioná una editorial.",
    });
  }

  if (autores.length === 0) {
    return res.status(400).json({
      mensaje: "Seleccioná al menos un autor.",
    });
  }

  if (
    !Number.isInteger(cantidadEjemplares) ||
    cantidadEjemplares < 1 ||
    cantidadEjemplares > 50
  ) {
    return res.status(400).json({
      mensaje:
        "La cantidad de ejemplares debe estar entre 1 y 50.",
    });
  }

  const anioActual = new Date().getFullYear();

  if (
    anioPublicacion !== null &&
    (
      !Number.isInteger(anioPublicacion) ||
      anioPublicacion < 1000 ||
      anioPublicacion > anioActual + 1
    )
  ) {
    return res.status(400).json({
      mensaje:
        "El año de publicación no es válido.",
    });
  }

  try {
    if (isbn) {
      const libroConIsbn = await consultarUno(
        "SELECT id FROM libros WHERE isbn = ?",
        [isbn]
      );

      if (libroConIsbn) {
        return res.status(409).json({
          mensaje:
            "Ya existe un libro con ese ISBN.",
        });
      }
    }

    const editorial = await consultarUno(
      `
        SELECT id
        FROM editoriales
        WHERE id = ?
          AND activo = 1
      `,
      [editorialId]
    );

    if (!editorial) {
      return res.status(400).json({
        mensaje:
          "La editorial seleccionada no existe o está inactiva.",
      });
    }

    const marcadoresAutores = autores
      .map(() => "?")
      .join(",");

    const resultadoAutores = await consultarUno(
      `
        SELECT COUNT(*) AS cantidad
        FROM autores
        WHERE id IN (${marcadoresAutores})
          AND activo = 1
      `,
      autores
    );

    if (
      Number(resultadoAutores.cantidad) !==
      autores.length
    ) {
      return res.status(400).json({
        mensaje:
          "Uno o más autores no existen o están inactivos.",
      });
    }

    await ejecutar("BEGIN TRANSACTION");

    const resultadoLibro = await ejecutar(
      `
        INSERT INTO libros (
          titulo,
          isbn,
          editorial_id,
          anio_publicacion,
          categoria,
          descripcion,
          activo
        )
        VALUES (?, ?, ?, ?, ?, ?, 1)
      `,
      [
        titulo,
        isbn,
        editorialId,
        anioPublicacion,
        categoria,
        descripcion,
      ]
    );

    const libroId = resultadoLibro.id;

    for (const autorId of autores) {
      await ejecutar(
        `
          INSERT INTO libro_autor (
            libro_id,
            autor_id
          )
          VALUES (?, ?)
        `,
        [libroId, autorId]
      );
    }

    for (
      let numero = 1;
      numero <= cantidadEjemplares;
      numero++
    ) {
      const codigo = `LIB-${libroId}-${String(
        numero
      ).padStart(3, "0")}`;

      await ejecutar(
        `
          INSERT INTO ejemplares (
            libro_id,
            codigo,
            estado
          )
          VALUES (?, ?, 'disponible')
        `,
        [libroId, codigo]
      );
    }

    await ejecutar("COMMIT");

    return res.status(201).json({
      mensaje: "Libro registrado correctamente.",
      id: libroId,
    });
  } catch (error) {
    try {
      await ejecutar("ROLLBACK");
    } catch {
      // La transacción podría no haberse iniciado.
    }

    console.error(
      "Error al crear libro:",
      error.message
    );

    return res.status(500).json({
      mensaje: "No se pudo registrar el libro.",
    });
  }
};

const actualizarLibro = async (req, res) => {
  const id = Number(req.params.id);
  const titulo = req.body.titulo?.trim();
  const isbn = req.body.isbn?.trim() || null;

  const editorialId = Number(
    req.body.editorial_id
  );

  const anioPublicacion = req.body.anio_publicacion
    ? Number(req.body.anio_publicacion)
    : null;

  const categoria =
    req.body.categoria?.trim() || null;

  const descripcion =
    req.body.descripcion?.trim() || null;

  const autores = obtenerAutoresValidos(
    req.body.autores
  );

  if (
    !Number.isInteger(id) ||
    id <= 0 ||
    !titulo
  ) {
    return res.status(400).json({
      mensaje: "Los datos enviados no son válidos.",
    });
  }

  if (
    !Number.isInteger(editorialId) ||
    editorialId <= 0
  ) {
    return res.status(400).json({
      mensaje: "Seleccioná una editorial.",
    });
  }

  if (autores.length === 0) {
    return res.status(400).json({
      mensaje: "Seleccioná al menos un autor.",
    });
  }

  const anioActual = new Date().getFullYear();

  if (
    anioPublicacion !== null &&
    (
      !Number.isInteger(anioPublicacion) ||
      anioPublicacion < 1000 ||
      anioPublicacion > anioActual + 1
    )
  ) {
    return res.status(400).json({
      mensaje:
        "El año de publicación no es válido.",
    });
  }

  try {
    const libroExistente = await consultarUno(
      "SELECT id FROM libros WHERE id = ?",
      [id]
    );

    if (!libroExistente) {
      return res.status(404).json({
        mensaje: "El libro no existe.",
      });
    }

    if (isbn) {
      const libroConIsbn = await consultarUno(
        `
          SELECT id
          FROM libros
          WHERE isbn = ?
            AND id != ?
        `,
        [isbn, id]
      );

      if (libroConIsbn) {
        return res.status(409).json({
          mensaje:
            "Ya existe otro libro con ese ISBN.",
        });
      }
    }

    const editorial = await consultarUno(
      `
        SELECT id
        FROM editoriales
        WHERE id = ?
          AND activo = 1
      `,
      [editorialId]
    );

    if (!editorial) {
      return res.status(400).json({
        mensaje:
          "La editorial seleccionada no existe o está inactiva.",
      });
    }

    const marcadoresAutores = autores
      .map(() => "?")
      .join(",");

    const resultadoAutores = await consultarUno(
      `
        SELECT COUNT(*) AS cantidad
        FROM autores
        WHERE id IN (${marcadoresAutores})
          AND activo = 1
      `,
      autores
    );

    if (
      Number(resultadoAutores.cantidad) !==
      autores.length
    ) {
      return res.status(400).json({
        mensaje:
          "Uno o más autores no existen o están inactivos.",
      });
    }

    await ejecutar("BEGIN TRANSACTION");

    await ejecutar(
      `
        UPDATE libros
        SET
          titulo = ?,
          isbn = ?,
          editorial_id = ?,
          anio_publicacion = ?,
          categoria = ?,
          descripcion = ?
        WHERE id = ?
      `,
      [
        titulo,
        isbn,
        editorialId,
        anioPublicacion,
        categoria,
        descripcion,
        id,
      ]
    );

    await ejecutar(
      "DELETE FROM libro_autor WHERE libro_id = ?",
      [id]
    );

    for (const autorId of autores) {
      await ejecutar(
        `
          INSERT INTO libro_autor (
            libro_id,
            autor_id
          )
          VALUES (?, ?)
        `,
        [id, autorId]
      );
    }

    await ejecutar("COMMIT");

    return res.json({
      mensaje: "Libro modificado correctamente.",
    });
  } catch (error) {
    try {
      await ejecutar("ROLLBACK");
    } catch {
      // La transacción podría no haberse iniciado.
    }

    console.error(
      "Error al modificar libro:",
      error.message
    );

    return res.status(500).json({
      mensaje: "No se pudo modificar el libro.",
    });
  }
};

const cambiarEstadoLibro = async (req, res) => {
  const id = Number(req.params.id);
  const activo = Number(req.body.activo);

  if (
    !Number.isInteger(id) ||
    ![0, 1].includes(activo)
  ) {
    return res.status(400).json({
      mensaje: "El estado enviado no es válido.",
    });
  }

  try {
    const libro = await consultarUno(
      "SELECT id FROM libros WHERE id = ?",
      [id]
    );

    if (!libro) {
      return res.status(404).json({
        mensaje: "El libro no existe.",
      });
    }

    if (activo === 0) {
      const prestamosActivos = await consultarUno(
        `
          SELECT COUNT(*) AS cantidad
          FROM prestamos p

          INNER JOIN ejemplares ej
            ON ej.id = p.ejemplar_id

          WHERE ej.libro_id = ?
            AND p.estado = 'activo'
        `,
        [id]
      );

      if (Number(prestamosActivos.cantidad) > 0) {
        return res.status(400).json({
          mensaje:
            "No se puede dar de baja un libro con préstamos activos.",
        });
      }
    }

    await ejecutar("BEGIN TRANSACTION");

    await ejecutar(
      `
        UPDATE libros
        SET activo = ?
        WHERE id = ?
      `,
      [activo, id]
    );

    if (activo === 0) {
      await ejecutar(
        `
          UPDATE ejemplares
          SET estado = 'baja'
          WHERE libro_id = ?
            AND estado = 'disponible'
        `,
        [id]
      );
    } else {
      await ejecutar(
        `
          UPDATE ejemplares
          SET estado = 'disponible'
          WHERE libro_id = ?
            AND estado = 'baja'
        `,
        [id]
      );
    }

    await ejecutar("COMMIT");

    return res.json({
      mensaje:
        activo === 1
          ? "Libro reactivado correctamente."
          : "Libro dado de baja correctamente.",
    });
  } catch (error) {
    try {
      await ejecutar("ROLLBACK");
    } catch {
      // La transacción podría no haberse iniciado.
    }

    console.error(
      "Error al cambiar estado del libro:",
      error.message
    );

    return res.status(500).json({
      mensaje:
        "No se pudo cambiar el estado del libro.",
    });
  }
};

const agregarEjemplares = async (req, res) => {
  const libroId = Number(req.params.id);
  const cantidad = Number(req.body.cantidad);

  if (
    !Number.isInteger(libroId) ||
    !Number.isInteger(cantidad) ||
    cantidad < 1 ||
    cantidad > 20
  ) {
    return res.status(400).json({
      mensaje:
        "La cantidad debe estar entre 1 y 20.",
    });
  }

  try {
    const libro = await consultarUno(
      `
        SELECT id
        FROM libros
        WHERE id = ?
          AND activo = 1
      `,
      [libroId]
    );

    if (!libro) {
      return res.status(404).json({
        mensaje:
          "El libro no existe o está inactivo.",
      });
    }

    const resultadoCantidad = await consultarUno(
      `
        SELECT COUNT(*) AS cantidad
        FROM ejemplares
        WHERE libro_id = ?
      `,
      [libroId]
    );

    const cantidadActual = Number(
      resultadoCantidad.cantidad
    );

    await ejecutar("BEGIN TRANSACTION");

    for (
      let numero = 1;
      numero <= cantidad;
      numero++
    ) {
      const siguienteNumero =
        cantidadActual + numero;

      const codigo = `LIB-${libroId}-${String(
        siguienteNumero
      ).padStart(3, "0")}`;

      await ejecutar(
        `
          INSERT INTO ejemplares (
            libro_id,
            codigo,
            estado
          )
          VALUES (?, ?, 'disponible')
        `,
        [libroId, codigo]
      );
    }

    await ejecutar("COMMIT");

    return res.status(201).json({
      mensaje:
        cantidad === 1
          ? "Ejemplar agregado correctamente."
          : "Ejemplares agregados correctamente.",
    });
  } catch (error) {
    try {
      await ejecutar("ROLLBACK");
    } catch {
      // La transacción podría no haberse iniciado.
    }

    console.error(
      "Error al agregar ejemplares:",
      error.message
    );

    return res.status(500).json({
      mensaje:
        "No se pudieron agregar los ejemplares.",
    });
  }
};

module.exports = {
  listarAutores,
  crearAutor,
  actualizarAutor,
  cambiarEstadoAutor,

  listarEditoriales,
  crearEditorial,
  actualizarEditorial,
  cambiarEstadoEditorial,

  listarLibros,
  crearLibro,
  actualizarLibro,
  cambiarEstadoLibro,
  agregarEjemplares,
};