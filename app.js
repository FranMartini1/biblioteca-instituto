const express = require("express");
const path = require("path");
const session = require("express-session");

require("./config/database");
const usuarioRoutes = require("./routes/usuarioRoutes");
const authRoutes = require("./routes/authRoutes");
const libroRoutes = require("./routes/libroRoutes");
const prestamoRoutes = require(
  "./routes/prestamoRoutes"
);
const portalUsuarioRoutes = require(
  "./routes/portalUsuarioRoutes"
);
const estadisticaRoutes = require(
  "./routes/estadisticaRoutes"
);

const {
  verificarSesion,
  verificarBibliotecario,
  verificarUsuario,
} = require("./middleware/authMiddleware");

const app = express();
const PUERTO = 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret: "clave-secreta-biblioteca",
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 1000 * 60 * 60,
    },
  })
);

app.use(express.static(path.join(__dirname, "public")));

app.use("/auth", authRoutes);

app.use(
  "/api/usuarios",
  verificarBibliotecario,
  usuarioRoutes
);

app.use(
  "/api/catalogo",
  verificarBibliotecario,
  libroRoutes
);

app.use(
  "/api/prestamos",
  verificarBibliotecario,
  prestamoRoutes
);

app.use(
  "/api/estadisticas",
  verificarBibliotecario,
  estadisticaRoutes
);

app.use(
  "/api/mi-biblioteca",
  verificarUsuario,
  portalUsuarioRoutes
);

app.get("/", (req, res) => {
  if (req.session.usuario) {
    const destino =
      req.session.usuario.rol === "bibliotecario"
        ? "/inicio"
        : "/mi-biblioteca";

    return res.redirect(destino);
  }

  return res.sendFile(
    path.join(__dirname, "views", "login.html")
  );
});

app.get("/inicio", verificarSesion, (req, res) => {
  return res.sendFile(
    path.join(__dirname, "views", "inicio.html")
  );
});

app.get(
  "/usuarios",
  verificarBibliotecario,
  (req, res) => {
    return res.sendFile(
      path.join(__dirname, "views", "usuarios.html")
    );
  }
);

app.get(
  "/libros",
  verificarBibliotecario,
  (req, res) => {
    return res.sendFile(
      path.join(__dirname, "views", "libros.html")
    );
  }
);

app.get(
  "/gestion-libros",
  verificarBibliotecario,
  (req, res) => {
    return res.sendFile(
      path.join(
        __dirname,
        "views",
        "gestionLibros.html"
      )
    );
  }
);

app.get(
  "/prestamos",
  verificarBibliotecario,
  (req, res) => {
    return res.sendFile(
      path.join(
        __dirname,
        "views",
        "prestamos.html"
      )
    );
  }
);

app.get(
  "/mi-biblioteca",
  verificarUsuario,
  (req, res) => {
    return res.sendFile(
      path.join(
        __dirname,
        "views",
        "portalUsuario.html"
      )
    );
  }
);

app.get(
  "/solicitudes",
  verificarBibliotecario,
  (req, res) => {
    return res.sendFile(
      path.join(
        __dirname,
        "views",
        "solicitudes.html"
      )
    );
  }
);

app.get(
  "/estadisticas",
  verificarBibliotecario,
  (req, res) => {
    return res.sendFile(
      path.join(
        __dirname,
        "views",
        "estadisticas.html"
      )
    );
  }
);

app.use((req, res) => {
  res.status(404).send("Página no encontrada.");
});

app.listen(PUERTO, () => {
  console.log(
    `Servidor iniciado en http://localhost:${PUERTO}`
  );
});