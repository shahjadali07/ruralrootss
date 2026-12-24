const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const documentController = require("../controllers/documentController");

const router = express.Router();

router.use(protect);

router.get("/:documentId", documentController.getPrivateDocument);
router.delete("/:documentId", documentController.deletePrivateDocument);

module.exports = router;
