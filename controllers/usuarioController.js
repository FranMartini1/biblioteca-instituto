const bcrypt = require("bcrypt");
const db = require("../config/database");

const listarUsuarios = (req, res) => {
  const buscar = (req.query.buscar || "").trim();
  const estado = req.query.estado || "todos";

  let consulta = `
    SELECT
      id,
      nombre,
      apellido,
      email,
      rol,
      activo,
      fecha_registro
    FROM usuarios
    WHERE 1 = 1
  `;

  const parametros = [];

  if (buscar) {
    consulta += `
      AND (
        nombre LIKE ?
        OR apellido LIKE ?
        OR email LIKE ?
      )
    `;

    const textoBusqueda = `%${buscar}%`;

    parametros.push(
      textoBusqueda,
      textoBusqueda,
      textoBusqueda
    );
  }

  if (estado === "activos") {
    consulta += " AND activo = 1";
  }

  if (estado === "inactivos") {
    consulta += " AND activo = 0";
  }

  consulta += " ORDER BY apellido, nombre";

  db.all(consulta, parametros, (error, usuarios) => {
    if (error) {
      console.error(
        "Error al consultar usuarios:",
        error.message
      );

      return res.status(500).json({
        mensaje: "No se pudieron consultar los usuarios.",
      });
    }

    return res.json(usuarios);
  });
};

const crearUsuario = async (req, res) => {
  const {
    nombre,
    apellido,
    email,
    password,
    rol,
  } = req.body;

  if (
    !nombre?.trim() ||
    !apellido?.trim() ||
    !email?.trim() ||
    !password
  ) {
    return res.status(400).json({
      mensaje: "Completá todos los campos obligatorios.",
    });
  }

  if (password.length < 6) {
    return res.status(400).json({
      mensaje: "La contraseña debe tener al menos 6 caracteres.",
    });
  }

  const rolesValidos = ["bibliotecario", "usuario"];

  if (!rolesValidos.includes(rol)) {
    return res.status(400).json({
      mensaje: "El rol seleccionado no es válido.",
    });
  }

  const emailNormalizado = email.trim().toLowerCase();

  db.get(
    "SELECT id FROM usuarios WHERE email = ?",
    [emailNormalizado],
    async (error, usuarioExistente) => {
      if (error) {
        console.error(
          "Error al verificar el correo:",
          error.message
        );

        return res.status(500).json({
          mensaje: "No se pudo crear el usuario.",
        });
      }

      if (usuarioExistente) {
        return res.status(409).json({
          mensaje: "Ya existe un usuario con ese correo.",
        });
      }

      try {
        const passwordEncriptada = await bcrypt.hash(
          password,
          10
        );

        const consulta = `
          INSERT INTO usuarios (
            nombre,
            apellido,
            email,
            password,
            rol,
            activo
          )
          VALUES (?, ?, ?, ?, ?, 1)
        `;

        db.run(
          consulta,
          [
            nombre.trim(),
            apellido.trim(),
            emailNormalizado,
            passwordEncriptada,
            rol,
          ],
          function (errorInsercion) {
            if (errorInsercion) {
              console.error(
                "Error al crear usuario:",
                errorInsercion.message
              );

              return res.status(500).json({
                mensaje: "No se pudo crear el usuario.",
              });
            }

            return res.status(201).json({
              mensaje: "Usuario creado correctamente.",
              id: this.lastID,
            });
          }
        );
      } catch (errorHash) {
        console.error(
          "Error al encriptar la contraseña:",
          errorHash.message
        );

        return res.status(500).json({
          mensaje: "No se pudo crear el usuario.",
        });
      }
    }
  );
};

const actualizarUsuario = (req, res) => {
  const id = Number(req.params.id);

  const {
    nombre,
    apellido,
    email,
    password,
    rol,
  } = req.body;

  if (
    !Number.isInteger(id) ||
    !nombre?.trim() ||
    !apellido?.trim() ||
    !email?.trim()
  ) {
    return res.status(400).json({
      mensaje: "Los datos enviados no son válidos.",
    });
  }

  const rolesValidos = ["bibliotecario", "usuario"];

  if (!rolesValidos.includes(rol)) {
    return res.status(400).json({
      mensaje: "El rol seleccionado no es válido.",
    });
  }

  if (
    id === req.session.usuario.id &&
    rol !== "bibliotecario"
  ) {
    return res.status(400).json({
      mensaje:
        "No podés quitarte tu propio rol de bibliotecario.",
    });
  }

  if (password && password.length < 6) {
    return res.status(400).json({
      mensaje: "La contraseña debe tener al menos 6 caracteres.",
    });
  }

  const emailNormalizado = email.trim().toLowerCase();

  db.get(
    `
      SELECT id
      FROM usuarios
      WHERE email = ?
        AND id != ?
    `,
    [emailNormalizado, id],
    async (error, usuarioExistente) => {
      if (error) {
        console.error(
          "Error al verificar el correo:",
          error.message
        );

        return res.status(500).json({
          mensaje: "No se pudo modificar el usuario.",
        });
      }

      if (usuarioExistente) {
        return res.status(409).json({
          mensaje: "Ya existe otro usuario con ese correo.",
        });
      }

      try {
        let consulta;
        let parametros;

        if (password) {
          const passwordEncriptada = await bcrypt.hash(
            password,
            10
          );

          consulta = `
            UPDATE usuarios
            SET
              nombre = ?,
              apellido = ?,
              email = ?,
              password = ?,
              rol = ?
            WHERE id = ?
          `;

          parametros = [
            nombre.trim(),
            apellido.trim(),
            emailNormalizado,
            passwordEncriptada,
            rol,
            id,
          ];
        } else {
          consulta = `
            UPDATE usuarios
            SET
              nombre = ?,
              apellido = ?,
              email = ?,
              rol = ?
            WHERE id = ?
          `;

          parametros = [
            nombre.trim(),
            apellido.trim(),
            emailNormalizado,
            rol,
            id,
          ];
        }

        db.run(
          consulta,
          parametros,
          function (errorActualizacion) {
            if (errorActualizacion) {
              console.error(
                "Error al modificar usuario:",
                errorActualizacion.message
              );

              return res.status(500).json({
                mensaje: "No se pudo modificar el usuario.",
              });
            }

            if (this.changes === 0) {
              return res.status(404).json({
                mensaje: "El usuario no existe.",
              });
            }

            return res.json({
              mensaje: "Usuario modificado correctamente.",
            });
          }
        );
      } catch (errorHash) {
        console.error(
          "Error al encriptar la contraseña:",
          errorHash.message
        );

        return res.status(500).json({
          mensaje: "No se pudo modificar el usuario.",
        });
      }
    }
  );
};

const cambiarEstadoUsuario = (req, res) => {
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

  if (
    id === req.session.usuario.id &&
    activo === 0
  ) {
    return res.status(400).json({
      mensaje:
        "No podés dar de baja tu propio usuario.",
    });
  }

  db.run(
    `
      UPDATE usuarios
      SET activo = ?
      WHERE id = ?
    `,
    [activo, id],
    function (error) {
      if (error) {
        console.error(
          "Error al cambiar el estado:",
          error.message
        );

        return res.status(500).json({
          mensaje: "No se pudo cambiar el estado.",
        });
      }

      if (this.changes === 0) {
        return res.status(404).json({
          mensaje: "El usuario no existe.",
        });
      }

      return res.json({
        mensaje:
          activo === 1
            ? "Usuario reactivado correctamente."
            : "Usuario dado de baja correctamente.",
      });
    }
  );
};

module.exports = {
  listarUsuarios,
  crearUsuario,
  actualizarUsuario,
  cambiarEstadoUsuario,
};