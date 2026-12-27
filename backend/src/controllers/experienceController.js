const mongoose = require("mongoose");
const { FarmerProfile } = require("../models/FarmerProfile");
const { Farm } = require("../models/Farm");
const { Stay } = require("../models/Stay");
const { RuralExperience } = require("../models/RuralExperience");
const {
  FOLDERS,
  uploadPublicImage,
  deletePublicUrls,
} = require("../services/cloudinaryService");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

async function requireFarmerProfile(userId) {
  const profile = await FarmerProfile.findOne({ userId });
  if (!profile) {
    throw new ApiError(
      400,
      "Please complete your farmer profile before managing rural experiences."
    );
  }
  return profile;
}

function isExperienceComplete(exp) {
  return Boolean(
    exp.experienceName &&
      exp.experienceName.trim().length >= 2 &&
      exp.category &&
      exp.shortDescription &&
      exp.shortDescription.trim().length >= 10 &&
      exp.detailedDescription &&
      exp.detailedDescription.trim().length >= 20 &&
      exp.duration &&
      exp.duration.trim().length >= 2 &&
      exp.location &&
      exp.location.trim().length >= 2 &&
      exp.whatVisitorsWillDo &&
      exp.whatVisitorsWillDo.trim().length >= 5 &&
      (exp.isFree || Number(exp.pricePerPerson) > 0)
  );
}

// GET /api/experiences/my-experiences
const getMyExperiences = asyncHandler(async (req, res) => {
  const profile = await requireFarmerProfile(req.user._id);

  const [experiences, stays] = await Promise.all([
    RuralExperience.find({ farmerId: profile._id })
      .populate("farmId", "farmName location")
      .sort({ createdAt: -1 })
      .lean(),
    Stay.find({ farmerId: profile._id })
      .select("stayName verificationStatus experiences")
      .lean(),
  ]);

  const staysByExpId = {};
  for (const s of stays) {
    for (const expId of s.experiences || []) {
      const key = expId.toString();
      if (!staysByExpId[key]) staysByExpId[key] = [];
      staysByExpId[key].push({
        _id: s._id,
        stayName: s.stayName,
        verificationStatus: s.verificationStatus || "Pending",
      });
    }
  }

  const enriched = experiences.map((exp) => ({
    ...exp,
    usedInStays: staysByExpId[exp._id.toString()] || [],
  }));

  const completeCount = enriched.filter((e) => e.isComplete !== false).length;

  res.status(200).json({
    success: true,
    experiences: enriched,
    totalCount: enriched.length,
    completeCount,
    minimumRequired: 2,
    canRegisterStay: completeCount >= 2,
  });
});

// POST /api/experiences
const createExperience = asyncHandler(async (req, res) => {
  const profile = await requireFarmerProfile(req.user._id);
  const data = req.validatedBody;

  const escaped = data.experienceName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const duplicate = await RuralExperience.findOne({
    farmerId: profile._id,
    experienceName: new RegExp(`^${escaped}$`, "i"),
  }).lean();
  if (duplicate) {
    throw new ApiError(
      409,
      `You have already created an experience named "${data.experienceName}". Duplicate experiences are not allowed.`
    );
  }

  let linkedFarmId = null;
  if (data.farmId && mongoose.Types.ObjectId.isValid(data.farmId)) {
    const farm = await Farm.findById(data.farmId).lean();
    if (!farm || farm.farmerId.toString() !== profile._id.toString()) {
      throw new ApiError(403, "Selected farm does not belong to your account.");
    }
    linkedFarmId = farm._id;
  }

  const images = Array.isArray(req.files)
    ? await Promise.all(
        req.files.map((file) =>
          uploadPublicImage(file, FOLDERS.FARM_IMAGES).then((r) => r.url)
        )
      )
    : [];

  const price = data.isFree ? 0 : Number(data.pricePerPerson || 0);
  const payload = {
    farmerId: profile._id,
    userId: req.user._id,
    farmId: linkedFarmId,
    experienceName: data.experienceName,
    category: data.category,
    shortDescription: data.shortDescription,
    detailedDescription: data.detailedDescription,
    images,
    duration: data.duration,
    suitableAgeGroup: data.suitableAgeGroup || "All Ages",
    difficultyLevel: data.difficultyLevel || "Easy",
    seasonalAvailability: data.seasonalAvailability || "Year-round",
    bestTimeToExperience: data.bestTimeToExperience || "Morning",
    maxParticipants: data.maxParticipants || 10,
    isFree: Boolean(data.isFree),
    pricePerPerson: price,
    additionalCharges: data.additionalCharges || "",
    location: data.location,
    whatVisitorsWillDo: data.whatVisitorsWillDo,
    whatIsIncluded: data.whatIsIncluded || "",
    whatVisitorsShouldBring: data.whatVisitorsShouldBring || "",
    safetyInstructions: data.safetyInstructions || "",
  };
  payload.isComplete = isExperienceComplete(payload);

  const experience = await RuralExperience.create(payload);

  res.status(201).json({
    success: true,
    message: "Rural experience created successfully.",
    experience: experience.toJSON(),
  });
});

// GET /api/experiences/:id
const getExperienceById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, "Invalid experience identifier.");
  }

  const exp = await RuralExperience.findById(id)
    .populate("farmId", "farmName location")
    .populate("farmerId", "fullName state district village");

  if (!exp) {
    throw new ApiError(404, "Rural experience not found.");
  }

  res.status(200).json({
    success: true,
    experience: exp.toJSON(),
  });
});

// PUT /api/experiences/:id
const updateExperience = asyncHandler(async (req, res) => {
  const profile = await requireFarmerProfile(req.user._id);
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, "Invalid experience identifier.");
  }

  const exp = await RuralExperience.findById(id);
  if (!exp) {
    throw new ApiError(404, "Rural experience not found.");
  }
  if (exp.farmerId.toString() !== profile._id.toString()) {
    throw new ApiError(403, "You can only edit your own rural experiences.");
  }

  const data = req.validatedBody;
  if (
    data.experienceName &&
    data.experienceName.toLowerCase() !== exp.experienceName.toLowerCase()
  ) {
    const escaped = data.experienceName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const dup = await RuralExperience.findOne({
      _id: { $ne: exp._id },
      farmerId: profile._id,
      experienceName: new RegExp(`^${escaped}$`, "i"),
    }).lean();
    if (dup) {
      throw new ApiError(
        409,
        `Another experience named "${data.experienceName}" already exists.`
      );
    }
  }

  const fields = [
    "experienceName",
    "category",
    "shortDescription",
    "detailedDescription",
    "duration",
    "suitableAgeGroup",
    "difficultyLevel",
    "seasonalAvailability",
    "bestTimeToExperience",
    "maxParticipants",
    "isFree",
    "pricePerPerson",
    "additionalCharges",
    "location",
    "whatVisitorsWillDo",
    "whatIsIncluded",
    "whatVisitorsShouldBring",
    "safetyInstructions",
  ];
  for (const key of fields) {
    if (data[key] !== undefined) exp[key] = data[key];
  }
  if (exp.isFree) exp.pricePerPerson = 0;

  if (data.farmId !== undefined) {
    if (!data.farmId) {
      exp.farmId = null;
    } else if (mongoose.Types.ObjectId.isValid(data.farmId)) {
      const farm = await Farm.findById(data.farmId).lean();
      if (!farm || farm.farmerId.toString() !== profile._id.toString()) {
        throw new ApiError(403, "Selected farm does not belong to your account.");
      }
      exp.farmId = farm._id;
    }
  }

  let removedImages = [];
  if (data.retainedImages !== undefined) {
    const retainedSet = new Set(data.retainedImages);
    removedImages = exp.images.filter((url) => !retainedSet.has(url));
    exp.images = exp.images.filter((url) => retainedSet.has(url));
  }

  if (Array.isArray(req.files) && req.files.length > 0) {
    const newImages = await Promise.all(
      req.files.map((file) =>
        uploadPublicImage(file, FOLDERS.FARM_IMAGES).then((r) => r.url)
      )
    );
    exp.images = [...exp.images, ...newImages].slice(0, 6);
  }

  exp.isComplete = isExperienceComplete(exp);
  await exp.save();

  if (removedImages.length > 0) {
    await deletePublicUrls(removedImages);
  }

  res.status(200).json({
    success: true,
    message: "Rural experience updated successfully.",
    experience: exp.toJSON(),
  });
});

// DELETE /api/experiences/:id
const deleteExperience = asyncHandler(async (req, res) => {
  const profile = await requireFarmerProfile(req.user._id);
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, "Invalid experience identifier.");
  }

  const exp = await RuralExperience.findById(id);
  if (!exp) {
    throw new ApiError(404, "Rural experience not found.");
  }
  if (exp.farmerId.toString() !== profile._id.toString()) {
    throw new ApiError(403, "You can only delete your own rural experiences.");
  }

  // Prevent breaking a Farm Stay that would fall below the 2-experience minimum
  const dependentStays = await Stay.find({
    farmerId: profile._id,
    experiences: exp._id,
  })
    .select("stayName experiences")
    .lean();

  const wouldBreakStay = dependentStays.find(
    (s) => (s.experiences || []).length <= 2
  );
  if (wouldBreakStay) {
    throw new ApiError(
      400,
      `Cannot delete "${exp.experienceName}" because Farm Stay "${wouldBreakStay.stayName}" requires at least 2 associated experiences. Add another experience to that Farm Stay first.`
    );
  }

  await Stay.updateMany(
    { farmerId: profile._id, experiences: exp._id },
    { $pull: { experiences: exp._id } }
  );

  const imagesToDelete = [...(exp.images || [])];
  await exp.deleteOne();
  if (imagesToDelete.length > 0) {
    await deletePublicUrls(imagesToDelete);
  }

  res.status(200).json({
    success: true,
    message: "Rural experience deleted successfully.",
  });
});

module.exports = {
  getMyExperiences,
  createExperience,
  getExperienceById,
  updateExperience,
  deleteExperience,
};
