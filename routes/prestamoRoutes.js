const express = require("express");

const {
  listarUsuariosDisponibles,
  listarEjemplaresDisponibles,
  listarPrestamos,
  registrarPrestamo,
  registrarDevolucion,

  listarSolicitudesBibliotecario,
  aprobarSolicitud,
  rechazarSolicitud,
} = require("../controllers/prestamoController");

const router = express.Router();

/* Datos para el formulario */

router.get(
  "/datos/usuarios",
  listarUsuariosDisponibles
);

router.get(
  "/datos/ejemplares",
  listarEjemplaresDisponibles
);

/* Préstamos y devoluciones */

/* Solicitudes de los usuarios */

router.get(
  "/solicitudes",
  listarSolicitudesBibliotecario
);

router.post(
  "/solicitudes/:id/aprobar",
  aprobarSolicitud
);

router.patch(
  "/solicitudes/:id/rechazar",
  rechazarSolicitud
);

router.get("/", listarPrestamos);

router.post("/", registrarPrestamo);

router.patch(
  "/:id/devolucion",
  registrarDevolucion
);

module.exports = router;