const bcrypt = require("bcrypt");
const db = require("../config/database");

const iniciarSesion = (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.redirect("/?error=campos");
  }

  const consulta = `
    SELECT *
    FROM usuarios
    WHERE email = ?
      AND activo = 1
  `;

  db.get(consulta, [email], async (error, usuario) => {
    if (error) {
      console.error("Error al iniciar sesión:", error.message);
      return res.redirect("/?error=servidor");
    }

    if (!usuario) {
      return res.redirect("/?error=credenciales");
    }

    try {
      const passwordCorrecta = await bcrypt.compare(
        password,
        usuario.password
      );

      if (!passwordCorrecta) {
        return res.redirect("/?error=credenciales");
      }

      req.session.usuario = {
        id: usuario.id,
        nombre: usuario.nombre,
        apellido: usuario.apellido,
        email: usuario.email,
        rol: usuario.rol,
      };

      req.session.save((errorSesion) => {
        if (errorSesion) {
          console.error(
            "Error al guardar la sesión:",
            errorSesion.message
          );

          return res.redirect("/?error=servidor");
        }

        const destino =
  usuario.rol === "bibliotecario"
    ? "/inicio"
    : "/mi-biblioteca";

return res.redirect(destino);
      });
    } catch (errorComparacion) {
      console.error(
        "Error al comparar la contraseña:",
        errorComparacion.message
      );

      return res.redirect("/?error=servidor");
    }
  });
};

const obtenerSesion = (req, res) => {
  if (!req.session.usuario) {
    return res.status(401).json({
      mensaje: "No hay una sesión iniciada.",
    });
  }

  return res.json(req.session.usuario);
};

const cerrarSesion = (req, res) => {
  req.session.destroy((error) => {
    if (error) {
      console.error("Error al cerrar sesión:", error.message);

      return res.status(500).send(
        "No se pudo cerrar la sesión."
      );
    }

    res.clearCookie("connect.sid");
    return res.redirect("/");
  });
};

module.exports = {
  iniciarSesion,
  obtenerSesion,
  cerrarSesion,
};