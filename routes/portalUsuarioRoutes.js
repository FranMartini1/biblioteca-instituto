const express = require("express");

const {
  buscarLibros,
  obtenerHistorial,
  listarSolicitudes,
  crearSolicitud,
  cancelarSolicitud,
} = require(
  "../controllers/portalUsuarioController"
);

const router = express.Router();

router.get("/libros", buscarLibros);

router.get("/historial", obtenerHistorial);

router.get("/solicitudes", listarSolicitudes);

router.post("/solicitudes", crearSolicitud);

router.patch(
  "/solicitudes/:id/cancelar",
  cancelarSolicitud
);

module.exports = router;