const mongoose = require("mongoose");
const { FarmerProfile } = require("../models/FarmerProfile");
const { Farm } = require("../models/Farm");
const { Stay } = require("../models/Stay");
const { RuralExperience } = require("../models/RuralExperience");
const { Availability } = require("../models/Availability");
const { Booking } = require("../models/Booking");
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
      "Please complete your farmer profile before managing farm stays."
    );
  }
  return profile;
}

async function validateHostExperiences(profileId, rawExperienceIds) {
  const completeCount = await RuralExperience.countDocuments({
    farmerId: profileId,
    isComplete: true,
  });

  if (completeCount < 2) {
    throw new ApiError(
      403,
      "To register a Farm Stay, you must first create at least two rural experiences. These experiences help tourists understand what they can explore and enjoy during their stay."
    );
  }

  const uniqueIds = Array.from(
    new Set(
      (Array.isArray(rawExperienceIds) ? rawExperienceIds : [])
        .map((id) => String(id).trim())
        .filter(Boolean)
    )
  );

  if (uniqueIds.length < 2) {
    throw new ApiError(
      400,
      "Please select at least two distinct rural experiences for this Farm Stay."
    );
  }

  for (const id of uniqueIds) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new ApiError(400, `Invalid experience identifier: ${id}`);
    }
  }

  const ownedExperiences = await RuralExperience.find({
    _id: { $in: uniqueIds },
    farmerId: profileId,
    isComplete: true,
  })
    .select("_id")
    .lean();

  if (ownedExperiences.length !== uniqueIds.length) {
    throw new ApiError(
      403,
      "All selected rural experiences must be complete and belong to your host account."
    );
  }

  return uniqueIds;
}

const createStay = asyncHandler(async (req, res) => {
  const profile = await requireFarmerProfile(req.user._id);
  const data = req.validatedBody;

  if (!mongoose.Types.ObjectId.isValid(data.farmId)) {
    throw new ApiError(400, "Invalid farm identifier.");
  }

  const farm = await Farm.findById(data.farmId);
  if (!farm) {
    throw new ApiError(404, "Registered farm not found.");
  }

  if (farm.farmerId.toString() !== profile._id.toString()) {
    throw new ApiError(
      403,
      "You can only add stays to farms that you own."
    );
  }

  const validExperienceIds = await validateHostExperiences(
    profile._id,
    data.experiences || []
  );

  const images = Array.isArray(req.files)
    ? await Promise.all(
        req.files.map((file) =>
          uploadPublicImage(file, FOLDERS.FARM_IMAGES).then((r) => r.url)
        )
      )
    : [];

  const stay = await Stay.create({
    farmerId: profile._id,
    farmId: farm._id,
    stayName: data.stayName,
    stayType: data.stayType,
    description: data.description,
    totalRooms: data.totalRooms,
    maxGuests: data.maxGuests,
    pricePerNight: data.pricePerNight,
    amenities: data.amenities || [],
    checkInTime: data.checkInTime || "12:00 PM",
    checkOutTime: data.checkOutTime || "11:00 AM",
    images,
    experiences: validExperienceIds,
    isAvailable: data.isAvailable !== undefined ? data.isAvailable : true,
    verificationStatus: "Pending",
    rejectionReason: "",
    reviewedBy: null,
    reviewedAt: null,
  });

  // Automatically open default 14-day availability if the farm has no upcoming dates yet
  const today = new Date();
  const todayYmd = today.toISOString().slice(0, 10);
  const existingUpcoming = await Availability.countDocuments({
    farm: farm._id,
    date: { $gte: todayYmd },
  });
  if (existingUpcoming === 0) {
    const slotLabel = `Stay Check-in (${data.checkInTime || "12:00 PM"})`;
    const docs = [];
    for (let i = 0; i < 14; i += 1) {
      const dt = new Date(today.getTime() + i * 86400000);
      const ymd = dt.toISOString().slice(0, 10);
      docs.push({
        farm: farm._id,
        farmer: profile._id,
        date: ymd,
        timeSlots: [
          {
            slotLabel,
            maxCapacity: data.maxGuests,
            bookedVisitors: 0,
            isSlotAvailable: true,
          },
        ],
        maximumCapacity: data.maxGuests,
        bookedVisitors: 0,
        pricePerVisitor: data.pricePerNight,
        isAvailable: true,
      });
    }
    await Availability.insertMany(docs, { ordered: false }).catch(() => {});
  }

  const populated = await Stay.findById(stay._id)
    .populate("farmId", "farmName location verificationStatus")
    .populate("experiences");

  res.status(201).json({
    success: true,
    message: "Farm stay submitted for admin verification.",
    stay: populated.toJSON(),
  });
});

const getMyStays = asyncHandler(async (req, res) => {
  const profile = await requireFarmerProfile(req.user._id);

  const [stays, bookings] = await Promise.all([
    Stay.find({ farmerId: profile._id })
      .populate("farmId", "farmName location verificationStatus")
      .populate("experiences")
      .sort({ createdAt: -1 })
      .lean(),
    Booking.find({ farmer: profile._id })
      .select("farm status totalAmount")
      .lean(),
  ]);

  const bookingsByFarm = new Map();
  for (const b of bookings) {
    const key = b.farm?.toString();
    if (!key) continue;
    if (!bookingsByFarm.has(key)) {
      bookingsByFarm.set(key, { total: 0, confirmed: 0, pending: 0 });
    }
    const entry = bookingsByFarm.get(key);
    entry.total += 1;
    if (b.status === "confirmed" || b.status === "completed") entry.confirmed += 1;
    if (b.status === "pending" || b.status === "pending_payment") entry.pending += 1;
  }

  const enrichedStays = stays.map((stay) => {
    const farmKey = stay.farmId?._id?.toString() || stay.farmId?.toString();
    const farmBookings = bookingsByFarm.get(farmKey) || {
      total: 0,
      confirmed: 0,
      pending: 0,
    };
    return {
      ...stay,
      farmBookingStats: farmBookings,
    };
  });

  const totalRooms = stays.reduce((sum, s) => sum + (s.totalRooms || 0), 0);
  const availableStays = stays.filter((s) => s.isAvailable).length;
  const averagePrice =
    stays.length > 0
      ? Math.round(
          stays.reduce((sum, s) => sum + (s.pricePerNight || 0), 0) /
            stays.length
        )
      : 0;

  res.status(200).json({
    success: true,
    stays: enrichedStays,
    stats: {
      totalStays: stays.length,
      availableStays,
      totalRooms,
      averagePrice,
      totalFarmBookings: bookings.length,
      confirmedBookings: bookings.filter(
        (b) => b.status === "confirmed" || b.status === "completed"
      ).length,
      pendingBookings: bookings.filter(
        (b) => b.status === "pending" || b.status === "pending_payment"
      ).length,
    },
  });
});

const getStayById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, "Invalid stay identifier.");
  }

  const stay = await Stay.findById(id)
    .populate(
      "farmId",
      "farmName location verificationStatus farmingType cultivatedCrops experiences farmImages"
    )
    .populate("farmerId", "fullName state district village")
    .populate("experiences");

  if (!stay) {
    throw new ApiError(404, "Farm stay not found.");
  }

  const stayApproved =
    !stay.verificationStatus || stay.verificationStatus === "Approved";
  const isPubliclyVisible =
    stay.isAvailable === true &&
    stayApproved &&
    stay.farmId?.verificationStatus === "Approved";

  if (!isPubliclyVisible) {
    if (!req.user) {
      throw new ApiError(403, "This farm stay is not publicly available.");
    }
    if (req.user.role === "admin") {
      return res.status(200).json({ success: true, stay: stay.toJSON() });
    }
    if (req.user.role === "farmer") {
      const profile = await FarmerProfile.findOne({ userId: req.user._id });
      if (profile && stay.farmerId._id.toString() === profile._id.toString()) {
        return res.status(200).json({ success: true, stay: stay.toJSON() });
      }
    }
    throw new ApiError(403, "You are not authorized to view this farm stay.");
  }

  return res.status(200).json({
    success: true,
    stay: stay.toJSON(),
  });
});

const updateStay = asyncHandler(async (req, res) => {
  const profile = await requireFarmerProfile(req.user._id);
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, "Invalid stay identifier.");
  }

  const stay = await Stay.findById(id);
  if (!stay) {
    throw new ApiError(404, "Farm stay not found.");
  }

  if (stay.farmerId.toString() !== profile._id.toString()) {
    throw new ApiError(403, "You can only update your own farm stays.");
  }

  const data = req.validatedBody;

  if (data.farmId !== undefined) {
    if (!mongoose.Types.ObjectId.isValid(data.farmId)) {
      throw new ApiError(400, "Invalid farm identifier.");
    }
    const targetFarm = await Farm.findById(data.farmId);
    if (!targetFarm) {
      throw new ApiError(404, "Registered farm not found.");
    }
    if (targetFarm.farmerId.toString() !== profile._id.toString()) {
      throw new ApiError(
        403,
        "You can only associate stays with farms that you own."
      );
    }
    stay.farmId = targetFarm._id;
  }

  if (data.stayName !== undefined) stay.stayName = data.stayName;
  if (data.stayType !== undefined) stay.stayType = data.stayType;
  if (data.description !== undefined) stay.description = data.description;
  if (data.totalRooms !== undefined) stay.totalRooms = data.totalRooms;
  if (data.maxGuests !== undefined) stay.maxGuests = data.maxGuests;
  if (data.pricePerNight !== undefined) stay.pricePerNight = data.pricePerNight;
  if (data.amenities !== undefined) stay.amenities = data.amenities;
  if (data.checkInTime !== undefined) stay.checkInTime = data.checkInTime;
  if (data.checkOutTime !== undefined) stay.checkOutTime = data.checkOutTime;
  if (data.isAvailable !== undefined) stay.isAvailable = data.isAvailable;
  if (data.experiences !== undefined) {
    stay.experiences = await validateHostExperiences(
      profile._id,
      data.experiences
    );
  }

  let removedImages = [];
  if (data.retainedImages !== undefined) {
    const retainedSet = new Set(data.retainedImages);
    removedImages = stay.images.filter((url) => !retainedSet.has(url));
    stay.images = stay.images.filter((url) => retainedSet.has(url));
  }

  if (Array.isArray(req.files) && req.files.length > 0) {
    const newImages = await Promise.all(
      req.files.map((file) =>
        uploadPublicImage(file, FOLDERS.FARM_IMAGES).then((r) => r.url)
      )
    );
    stay.images = [...stay.images, ...newImages].slice(0, 6);
  }

  // Resubmitting a rejected Farm Stay returns it to Pending verification
  if (stay.verificationStatus === "Rejected") {
    stay.verificationStatus = "Pending";
    stay.rejectionReason = "";
    stay.reviewedBy = null;
    stay.reviewedAt = null;
  }

  await stay.save();
  if (removedImages.length > 0) {
    await deletePublicUrls(removedImages);
  }

  const populated = await Stay.findById(stay._id)
    .populate("farmId", "farmName location verificationStatus")
    .populate("experiences");

  res.status(200).json({
    success: true,
    message: "Farm stay updated successfully.",
    stay: populated.toJSON(),
  });
});

const deleteStay = asyncHandler(async (req, res) => {
  const profile = await requireFarmerProfile(req.user._id);
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, "Invalid stay identifier.");
  }

  const stay = await Stay.findById(id);
  if (!stay) {
    throw new ApiError(404, "Farm stay not found.");
  }

  if (stay.farmerId.toString() !== profile._id.toString()) {
    throw new ApiError(403, "You can only delete your own farm stays.");
  }

  const imagesToDelete = [...(stay.images || [])];
  await stay.deleteOne();
  if (imagesToDelete.length > 0) {
    await deletePublicUrls(imagesToDelete);
  }

  res.status(200).json({
    success: true,
    message: "Farm stay deleted successfully.",
  });
});

const toggleStayAvailability = asyncHandler(async (req, res) => {
  const profile = await requireFarmerProfile(req.user._id);
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, "Invalid stay identifier.");
  }

  const stay = await Stay.findById(id);
  if (!stay) {
    throw new ApiError(404, "Farm stay not found.");
  }

  if (stay.farmerId.toString() !== profile._id.toString()) {
    throw new ApiError(
      403,
      "You can only update availability for your own farm stays."
    );
  }

  stay.isAvailable = req.validatedBody.isAvailable;
  await stay.save();

  res.status(200).json({
    success: true,
    message: `Farm stay marked as ${stay.isAvailable ? "available" : "unavailable"}.`,
    stay: stay.toJSON(),
  });
});

const getPublicStaysByFarm = asyncHandler(async (req, res) => {
  const { farmId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(farmId)) {
    throw new ApiError(400, "Invalid farm identifier.");
  }

  const farm = await Farm.findById(farmId).select("verificationStatus").lean();
  if (!farm) {
    throw new ApiError(404, "Farm not found.");
  }

  if (farm.verificationStatus !== "Approved") {
    return res.status(200).json({
      success: true,
      stays: [],
    });
  }

  const stays = await Stay.find({
    farmId,
    isAvailable: true,
    $or: [
      { verificationStatus: "Approved" },
      { verificationStatus: { $exists: false } },
    ],
  })
    .populate("experiences")
    .sort({ pricePerNight: 1, createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    stays,
  });
});

const getPublicStays = asyncHandler(async (req, res) => {
  const { search = "", state = "", maxPrice, guests } = req.query;

  const stayFilter = {
    isAvailable: true,
    $or: [
      { verificationStatus: "Approved" },
      { verificationStatus: { $exists: false } },
    ],
  };

  if (maxPrice !== undefined && maxPrice !== "" && !Number.isNaN(Number(maxPrice))) {
    stayFilter.pricePerNight = { $lte: Number(maxPrice) };
  }
  if (guests !== undefined && guests !== "" && !Number.isNaN(Number(guests)) && Number(guests) > 0) {
    stayFilter.maxGuests = { $gte: Number(guests) };
  }

  const stays = await Stay.find(stayFilter)
    .populate("farmId", "farmName location verificationStatus farmingType farmImages")
    .populate("farmerId", "fullName")
    .populate("experiences")
    .sort({ isFeatured: -1, createdAt: -1 })
    .lean();

  const searchLower = String(search).trim().toLowerCase();
  const stateLower = String(state).trim().toLowerCase();

  const approvedStays = stays.filter((s) => {
    if (!s.farmId || s.farmId.verificationStatus !== "Approved") return false;
    if (stateLower && stateLower !== "all") {
      const st = String(s.farmId.location?.state || "").toLowerCase();
      if (!st.includes(stateLower)) return false;
    }
    if (searchLower) {
      const hay = [
        s.stayName,
        s.stayType,
        s.description,
        s.farmId.farmName,
        s.farmId.location?.state,
        s.farmId.location?.district,
        s.farmId.location?.village,
        ...(s.amenities || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }
    return true;
  });

  res.status(200).json({
    success: true,
    stays: approvedStays,
  });
});

module.exports = {
  createStay,
  getMyStays,
  getStayById,
  updateStay,
  deleteStay,
  toggleStayAvailability,
  getPublicStaysByFarm,
  getPublicStays,
};
