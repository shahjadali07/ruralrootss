const express = require("express");
const experienceController = require("../controllers/experienceController");
const { protect, optionalProtect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const { validate } = require("../middleware/validateMiddleware");
const { uploadStayImages } = require("../middleware/uploadMiddleware");
const {
  createExperienceSchema,
  updateExperienceSchema,
} = require("../validators/experienceValidators");

const router = express.Router();

router.get(
  "/my-experiences",
  protect,
  authorizeRoles("farmer"),
  experienceController.getMyExperiences
);

router.post(
  "/",
  protect,
  authorizeRoles("farmer"),
  uploadStayImages,
  validate(createExperienceSchema),
  experienceController.createExperience
);

router.get("/:id", optionalProtect, experienceController.getExperienceById);

router.put(
  "/:id",
  protect,
  authorizeRoles("farmer"),
  uploadStayImages,
  validate(updateExperienceSchema),
  experienceController.updateExperience
);

router.delete(
  "/:id",
  protect,
  authorizeRoles("farmer"),
  experienceController.deleteExperience
);

module.exports = router;
