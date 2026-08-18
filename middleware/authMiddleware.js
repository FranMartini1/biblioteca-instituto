const verificarSesion = (req, res, next) => {
  if (!req.session.usuario) {
    return res.redirect("/");
  }

  next();
};

const verificarBibliotecario = (req, res, next) => {
  const esRutaApi = req.originalUrl.startsWith("/api/");

  if (!req.session.usuario) {
    if (esRutaApi) {
      return res.status(401).json({
        mensaje: "Debés iniciar sesión.",
      });
    }

    return res.redirect("/");
  }

  if (req.session.usuario.rol !== "bibliotecario") {
    if (esRutaApi) {
      return res.status(403).json({
        mensaje:
          "No tenés permiso para realizar esta acción.",
      });
    }

    return res.status(403).send(
      "No tenés permiso para acceder a esta sección."
    );
  }

  next();
};

const verificarUsuario = (req, res, next) => {
  const esRutaApi = req.originalUrl.startsWith("/api/");

  if (!req.session.usuario) {
    if (esRutaApi) {
      return res.status(401).json({
        mensaje: "Debés iniciar sesión.",
      });
    }

    return res.redirect("/");
  }

  if (req.session.usuario.rol !== "usuario") {
    if (esRutaApi) {
      return res.status(403).json({
        mensaje:
          "Esta sección pertenece al perfil Usuario.",
      });
    }

    return res.status(403).send(
      "Esta sección pertenece al perfil Usuario."
    );
  }

  next();
};

module.exports = {
  verificarSesion,
  verificarBibliotecario,
  verificarUsuario,
};