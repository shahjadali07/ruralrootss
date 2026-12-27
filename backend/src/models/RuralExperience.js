const mongoose = require("mongoose");

const EXPERIENCE_CATEGORIES = [
  "Agricultural Activities",
  "Culinary & Village Cooking",
  "Arts, Pottery & Crafts",
  "Nature & Wildlife Walks",
  "Cultural & Heritage",
  "Dairy & Livestock",
  "Wellness & Slow Living",
  "Adventure & Trails",
];

const DIFFICULTY_LEVELS = ["Easy", "Moderate", "Challenging", "All Levels"];

const ruralExperienceSchema = new mongoose.Schema(
  {
    farmerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FarmerProfile",
      required: [true, "Farmer profile reference is required"],
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User reference is required"],
      index: true,
    },
    farmId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Farm",
      default: null,
      index: true,
    },
    experienceName: {
      type: String,
      required: [true, "Experience name is required"],
      trim: true,
      minlength: [2, "Experience name must be at least 2 characters"],
      maxlength: [140, "Experience name cannot exceed 140 characters"],
    },
    category: {
      type: String,
      enum: {
        values: EXPERIENCE_CATEGORIES,
        message: "Please select a valid experience category",
      },
      required: [true, "Experience category is required"],
      index: true,
    },
    shortDescription: {
      type: String,
      required: [true, "Short description is required"],
      trim: true,
      minlength: [10, "Short description must be at least 10 characters"],
      maxlength: [300, "Short description cannot exceed 300 characters"],
    },
    detailedDescription: {
      type: String,
      required: [true, "Detailed description is required"],
      trim: true,
      minlength: [20, "Detailed description must be at least 20 characters"],
      maxlength: [3000, "Detailed description cannot exceed 3000 characters"],
    },
    images: {
      type: [String],
      default: [],
    },
    duration: {
      type: String,
      required: [true, "Duration is required"],
      trim: true,
      maxlength: [60, "Duration cannot exceed 60 characters"],
    },
    suitableAgeGroup: {
      type: String,
      trim: true,
      default: "All Ages",
      maxlength: [80, "Suitable age group cannot exceed 80 characters"],
    },
    difficultyLevel: {
      type: String,
      enum: DIFFICULTY_LEVELS,
      default: "Easy",
    },
    seasonalAvailability: {
      type: String,
      trim: true,
      default: "Year-round",
      maxlength: [120, "Seasonal availability cannot exceed 120 characters"],
    },
    bestTimeToExperience: {
      type: String,
      trim: true,
      default: "Morning",
      maxlength: [80, "Best time cannot exceed 80 characters"],
    },
    maxParticipants: {
      type: Number,
      min: [1, "Maximum participants must be at least 1"],
      default: 10,
    },
    isFree: {
      type: Boolean,
      default: false,
    },
    pricePerPerson: {
      type: Number,
      min: [0, "Price per person cannot be negative"],
      default: 0,
    },
    additionalCharges: {
      type: String,
      trim: true,
      default: "",
      maxlength: [200, "Additional charges note cannot exceed 200 characters"],
    },
    location: {
      type: String,
      required: [true, "Experience location is required"],
      trim: true,
      minlength: [2, "Experience location must be at least 2 characters"],
      maxlength: [200, "Experience location cannot exceed 200 characters"],
    },
    whatVisitorsWillDo: {
      type: String,
      required: [true, "What visitors will do is required"],
      trim: true,
      minlength: [5, "Please describe what visitors will do"],
      maxlength: [1500, "What visitors will do cannot exceed 1500 characters"],
    },
    whatIsIncluded: {
      type: String,
      trim: true,
      default: "",
      maxlength: [800, "What is included cannot exceed 800 characters"],
    },
    whatVisitorsShouldBring: {
      type: String,
      trim: true,
      default: "",
      maxlength: [600, "What visitors should bring cannot exceed 600 characters"],
    },
    safetyInstructions: {
      type: String,
      trim: true,
      default: "",
      maxlength: [800, "Safety instructions cannot exceed 800 characters"],
    },
    isComplete: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

ruralExperienceSchema.index({ farmerId: 1, experienceName: 1 }, { unique: true });

const RuralExperience =
  mongoose.models.RuralExperience ||
  mongoose.model("RuralExperience", ruralExperienceSchema);

module.exports = {
  RuralExperience,
  EXPERIENCE_CATEGORIES,
  DIFFICULTY_LEVELS,
};
