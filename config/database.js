const bcrypt = require("bcrypt");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");

// Ruta donde se guardará el archivo de la base de datos
const rutaBaseDatos = path.join(
  __dirname,
  "..",
  "database",
  "biblioteca.db"
);

// Crear o abrir la base de datos
const db = new sqlite3.Database(rutaBaseDatos, (error) => {
  if (error) {
    console.error("Error al conectar con la base de datos:", error.message);
    return;
  }

  console.log("Base de datos conectada correctamente.");
});

// Crear las tablas
db.serialize(() => {
  // Activar las claves foráneas
  db.run("PRAGMA foreign_keys = ON");

  db.run(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      apellido TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      rol TEXT NOT NULL DEFAULT 'usuario'
        CHECK (rol IN ('bibliotecario', 'usuario')),
      activo INTEGER NOT NULL DEFAULT 1
        CHECK (activo IN (0, 1)),
      fecha_registro DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS autores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      apellido TEXT NOT NULL,
      activo INTEGER NOT NULL DEFAULT 1
        CHECK (activo IN (0, 1))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS editoriales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL UNIQUE,
      activo INTEGER NOT NULL DEFAULT 1
        CHECK (activo IN (0, 1))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS libros (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      titulo TEXT NOT NULL,
      isbn TEXT UNIQUE,
      editorial_id INTEGER,
      anio_publicacion INTEGER,
      categoria TEXT,
      descripcion TEXT,
      activo INTEGER NOT NULL DEFAULT 1
        CHECK (activo IN (0, 1)),
      FOREIGN KEY (editorial_id)
        REFERENCES editoriales(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS libro_autor (
      libro_id INTEGER NOT NULL,
      autor_id INTEGER NOT NULL,
      PRIMARY KEY (libro_id, autor_id),
      FOREIGN KEY (libro_id)
        REFERENCES libros(id),
      FOREIGN KEY (autor_id)
        REFERENCES autores(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS ejemplares (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      libro_id INTEGER NOT NULL,
      codigo TEXT NOT NULL UNIQUE,
      estado TEXT NOT NULL DEFAULT 'disponible'
        CHECK (estado IN ('disponible', 'prestado', 'baja')),
      FOREIGN KEY (libro_id)
        REFERENCES libros(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS prestamos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id INTEGER NOT NULL,
      ejemplar_id INTEGER NOT NULL,
      fecha_prestamo DATETIME DEFAULT CURRENT_TIMESTAMP,
      fecha_vencimiento DATETIME NOT NULL,
      fecha_devolucion DATETIME,
      estado TEXT NOT NULL DEFAULT 'activo'
        CHECK (estado IN ('activo', 'devuelto', 'vencido')),
      FOREIGN KEY (usuario_id)
        REFERENCES usuarios(id),
      FOREIGN KEY (ejemplar_id)
        REFERENCES ejemplares(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS solicitudes_prestamo (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id INTEGER NOT NULL,
      libro_id INTEGER NOT NULL,
      fecha_solicitud DATETIME DEFAULT CURRENT_TIMESTAMP,
      estado TEXT NOT NULL DEFAULT 'pendiente'
        CHECK (
          estado IN (
            'pendiente',
            'aprobada',
            'rechazada',
            'cancelada'
          )
        ),
      FOREIGN KEY (usuario_id)
        REFERENCES usuarios(id),
      FOREIGN KEY (libro_id)
        REFERENCES libros(id)
    )
  `);
// Crear un bibliotecario inicial
db.get(
  "SELECT id FROM usuarios WHERE email = ?",
  ["bibliotecario@instituto.edu"],
  async (error, usuarioExistente) => {
    if (error) {
      console.error(
        "Error al buscar el bibliotecario inicial:",
        error.message
      );
      return;
    }

    if (!usuarioExistente) {
      try {
        const passwordEncriptada = await bcrypt.hash("Admin123", 10);

        db.run(
          `
            INSERT INTO usuarios (
              nombre,
              apellido,
              email,
              password,
              rol,
              activo
            )
            VALUES (?, ?, ?, ?, ?, ?)
          `,
          [
            "Administrador",
            "Biblioteca",
            "bibliotecario@instituto.edu",
            passwordEncriptada,
            "bibliotecario",
            1,
          ],
          (errorInsercion) => {
            if (errorInsercion) {
              console.error(
                "Error al crear el bibliotecario:",
                errorInsercion.message
              );
              return;
            }

            console.log("Bibliotecario inicial creado correctamente.");
          }
        );
      } catch (errorHash) {
        console.error(
          "Error al encriptar la contraseña:",
          errorHash.message
        );
      }
    }
  }
);
  console.log("Tablas creadas correctamente.");
});

module.exports = db;