const express = require("express");

const {
  iniciarSesion,
  obtenerSesion,
  cerrarSesion,
} = require("../controllers/authController");

const router = express.Router();

router.post("/login", iniciarSesion);
router.get("/sesion", obtenerSesion);
router.get("/logout", cerrarSesion);

module.exports = router;