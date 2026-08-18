const express = require("express");

const {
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
} = require("../controllers/libroController");

const router = express.Router();

/* Autores */

router.get("/autores", listarAutores);
router.post("/autores", crearAutor);
router.put("/autores/:id", actualizarAutor);

router.patch(
  "/autores/:id/estado",
  cambiarEstadoAutor
);

/* Editoriales */

router.get("/editoriales", listarEditoriales);
router.post("/editoriales", crearEditorial);

router.put(
  "/editoriales/:id",
  actualizarEditorial
);

router.patch(
  "/editoriales/:id/estado",
  cambiarEstadoEditorial
);

/* Libros */

router.get("/libros", listarLibros);
router.post("/libros", crearLibro);
router.put("/libros/:id", actualizarLibro);

router.patch(
  "/libros/:id/estado",
  cambiarEstadoLibro
);

router.post(
  "/libros/:id/ejemplares",
  agregarEjemplares
);

module.exports = router;