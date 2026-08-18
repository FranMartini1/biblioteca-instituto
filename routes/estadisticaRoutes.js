const express = require("express");

const {
  obtenerEstadisticas,
} = require(
  "../controllers/estadisticaController"
);

const router = express.Router();

router.get("/", obtenerEstadisticas);

module.exports = router;