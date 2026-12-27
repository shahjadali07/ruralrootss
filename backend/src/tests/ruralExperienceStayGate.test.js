const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

process.env.JWT_SECRET =
  process.env.JWT_SECRET || "ruralroots_exp_gate_secret_1234567890";
process.env.NODE_ENV = "test";

const app = require("../app");
const { User } = require("../models/User");
const { FarmerProfile } = require("../models/FarmerProfile");
const { Farm } = require("../models/Farm");
const { RuralExperience } = require("../models/RuralExperience");

let mongoServer;

function extractCookies(res) {
  const raw = res.headers["set-cookie"] || [];
  return raw.map((c) => c.split(";")[0]).join("; ");
}

async function createLoggedInUser({ name, email, phone, password, role }) {
  const user = await User.create({
    name,
    email,
    phone,
    password,
    role,
    isVerified: true,
    accountStatus: "active",
  });
  const loginRes = await request(app)
    .post("/api/auth/login")
    .send({ email, password });
  assert.equal(loginRes.status, 200);
  return { user, cookie: extractCookies(loginRes) };
}

function makeExpPayload(name, overrides = {}) {
  return {
    experienceName: name,
    category: "Agricultural Activities",
    shortDescription: "Guided morning walk through organic spice and coffee plots.",
    detailedDescription:
      "Join our farming family for an immersive guided walk covering composting, native shade canopy, and seasonal harvesting.",
    duration: "2 Hours",
    suitableAgeGroup: "All Ages",
    difficultyLevel: "Easy",
    seasonalAvailability: "Year-round",
    bestTimeToExperience: "Morning",
    maxParticipants: 8,
    isFree: false,
    pricePerPerson: 600,
    location: "Madikeri, Kodagu",
    whatVisitorsWillDo: "Walk the orchard, learn pruning, and taste fresh spices.",
    ...overrides,
  };
}

describe("Mandatory 2 Rural Experiences & Farm Stay Workflow", () => {
  let adminCookie;
  let farmer1Cookie;
  let farmer2Cookie;
  let farmer1Farm;
  let exp1Id;
  let exp2Id;
  let exp3Id;
  let otherHostExpId;
  let stayId;

  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());

    const admin = await createLoggedInUser({
      name: "Admin Exp",
      email: "admin.exp@ruralroots.in",
      phone: "+919200000001",
      password: "Password123!",
      role: "admin",
    });
    adminCookie = admin.cookie;

    const f1 = await createLoggedInUser({
      name: "Farmer One",
      email: "farmer1.exp@ruralroots.in",
      phone: "+919200000002",
      password: "Password123!",
      role: "farmer",
    });
    farmer1Cookie = f1.cookie;

    const f2 = await createLoggedInUser({
      name: "Farmer Two",
      email: "farmer2.exp@ruralroots.in",
      phone: "+919200000003",
      password: "Password123!",
      role: "farmer",
    });
    farmer2Cookie = f2.cookie;

    const prof1 = await FarmerProfile.create({
      userId: f1.user._id,
      fullName: "Farmer One",
      mobileNumber: "+919200000002",
      email: "farmer1.exp@ruralroots.in",
      state: "Karnataka",
      district: "Kodagu",
      village: "Madikeri",
      address: "Plot 1",
      pincode: "571201",
      profileCompleted: true,
      verificationStatus: "Verified",
    });

    await FarmerProfile.create({
      userId: f2.user._id,
      fullName: "Farmer Two",
      mobileNumber: "+919200000003",
      email: "farmer2.exp@ruralroots.in",
      state: "Kerala",
      district: "Wayanad",
      village: "Meppadi",
      address: "Plot 2",
      pincode: "673577",
      profileCompleted: true,
      verificationStatus: "Verified",
    });

    // Verified farmer can still register an Agricultural Farm with 0 experiences
    const farmRes = await request(app)
      .post("/api/farms")
      .set("Cookie", farmer1Cookie)
      .send({
        farmName: "Spice Canopy Farm",
        businessCategory: "Agricultural Farm",
        landArea: 5,
        landAreaUnit: "Acre",
        state: "Karnataka",
        district: "Kodagu",
        village: "Madikeri",
        address: "Plot 1, Madikeri",
        soilType: "Loamy Soil",
        farmingType: "Organic",
        irrigationType: "Drip Irrigation",
        waterSources: ["Borewell"],
        cultivatedCrops: ["Coffee"],
      });
    assert.equal(farmRes.status, 201);
    farmer1Farm = farmRes.body.farm;
    await request(app)
      .patch(`/api/admin/farms/${farmer1Farm._id}/approve`)
      .set("Cookie", adminCookie);

    const otherExp = await request(app)
      .post("/api/experiences")
      .set("Cookie", farmer2Cookie)
      .send(makeExpPayload("Other Host Tea Trail"));
    assert.equal(otherExp.status, 201);
    otherHostExpId = otherExp.body.experience._id;
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  });

  it("1. Host with 0 experiences cannot register a Farm Stay (HTTP 403)", async () => {
    const res = await request(app)
      .post("/api/stays")
      .set("Cookie", farmer1Cookie)
      .send({
        farmId: farmer1Farm._id,
        stayName: "Locked Cottage",
        stayType: "Cottage",
        description: "Cozy cottage with misty orchard views.",
        totalRooms: 2,
        maxGuests: 4,
        pricePerNight: 3000,
      });

    assert.equal(res.status, 403);
    assert.match(res.body.message, /at least two rural experiences/i);
  });

  it("2. Incomplete & duplicate experiences are rejected; 1 experience still blocks Farm Stay (HTTP 403)", async () => {
    const badRes = await request(app)
      .post("/api/experiences")
      .set("Cookie", farmer1Cookie)
      .send({ experienceName: "Bad", category: "Agricultural Activities" });
    assert.equal(badRes.status, 400);

    const e1 = await request(app)
      .post("/api/experiences")
      .set("Cookie", farmer1Cookie)
      .send(makeExpPayload("Mango Orchard Walk"));
    assert.equal(e1.status, 201);
    exp1Id = e1.body.experience._id;

    // Duplicate experience name rejected (409)
    const dupRes = await request(app)
      .post("/api/experiences")
      .set("Cookie", farmer1Cookie)
      .send(makeExpPayload("Mango Orchard Walk"));
    assert.equal(dupRes.status, 409);

    // 1 experience still blocked
    const stayRes = await request(app)
      .post("/api/stays")
      .set("Cookie", farmer1Cookie)
      .send({
        farmId: farmer1Farm._id,
        stayName: "Still Locked Cottage",
        stayType: "Cottage",
        description: "Cozy cottage with misty orchard views.",
        totalRooms: 2,
        maxGuests: 4,
        pricePerNight: 3000,
        experiences: [exp1Id],
      });
    assert.equal(stayRes.status, 403);
  });

  it("3. Host with 2 experiences cannot pass duplicate IDs or another host's experience, but succeeds with 2 valid owned experiences", async () => {
    const e2 = await request(app)
      .post("/api/experiences")
      .set("Cookie", farmer1Cookie)
      .send(
        makeExpPayload("Traditional Village Cooking", {
          category: "Culinary & Village Cooking",
        })
      );
    assert.equal(e2.status, 201);
    exp2Id = e2.body.experience._id;

    // Passing same experience twice fails (400)
    const dupIdRes = await request(app)
      .post("/api/stays")
      .set("Cookie", farmer1Cookie)
      .send({
        farmId: farmer1Farm._id,
        stayName: "Dup Exp Cottage",
        stayType: "Cottage",
        description: "Cozy cottage with misty orchard views.",
        totalRooms: 2,
        maxGuests: 4,
        pricePerNight: 3000,
        experiences: [exp1Id, exp1Id],
      });
    assert.equal(dupIdRes.status, 400);

    // Cross-host experience fails (403)
    const crossHostRes = await request(app)
      .post("/api/stays")
      .set("Cookie", farmer1Cookie)
      .send({
        farmId: farmer1Farm._id,
        stayName: "Cross Host Cottage",
        stayType: "Cottage",
        description: "Cozy cottage with misty orchard views.",
        totalRooms: 2,
        maxGuests: 4,
        pricePerNight: 3000,
        experiences: [exp1Id, otherHostExpId],
      });
    assert.equal(crossHostRes.status, 403);

    // Valid 2 owned experiences succeeds (201)
    const okRes = await request(app)
      .post("/api/stays")
      .set("Cookie", farmer1Cookie)
      .send({
        farmId: farmer1Farm._id,
        stayName: "Orchard Mist Cottage",
        stayType: "Cottage",
        description: "Cozy cottage surrounded by mango and coffee orchards.",
        totalRooms: 2,
        maxGuests: 4,
        pricePerNight: 3400,
        experiences: [exp1Id, exp2Id],
      });
    assert.equal(okRes.status, 201);
    assert.equal(okRes.body.stay.experiences.length, 2);
    stayId = okRes.body.stay._id;
  });

  it("4. Host can add a 3rd experience to an existing Farm Stay and unlink an experience without deleting it", async () => {
    const e3 = await request(app)
      .post("/api/experiences")
      .set("Cookie", farmer1Cookie)
      .send(
        makeExpPayload("Bullock Cart Ride", {
          category: "Cultural & Heritage",
        })
      );
    assert.equal(e3.status, 201);
    exp3Id = e3.body.experience._id;

    // Add 3rd experience to existing Farm Stay
    const addRes = await request(app)
      .put(`/api/stays/${stayId}`)
      .set("Cookie", farmer1Cookie)
      .send({ experiences: [exp1Id, exp2Id, exp3Id] });
    assert.equal(addRes.status, 200);
    assert.equal(addRes.body.stay.experiences.length, 3);

    // Remove exp1Id from Farm Stay association without deleting exp1Id
    const removeRes = await request(app)
      .put(`/api/stays/${stayId}`)
      .set("Cookie", farmer1Cookie)
      .send({ experiences: [exp2Id, exp3Id] });
    assert.equal(removeRes.status, 200);
    assert.equal(removeRes.body.stay.experiences.length, 2);

    const stillExists = await RuralExperience.findById(exp1Id);
    assert.ok(stillExists);

    // Approve stay and verify public GET /api/stays/:id returns populated experiences
    await request(app)
      .patch(`/api/admin/stays/${stayId}/approve`)
      .set("Cookie", adminCookie);

    const pubStay = await request(app).get(`/api/stays/${stayId}`);
    assert.equal(pubStay.status, 200);
    assert.equal(pubStay.body.stay.experiences.length, 2);
    assert.equal(
      pubStay.body.stay.experiences[0].experienceName,
      "Traditional Village Cooking"
    );
  });
});
