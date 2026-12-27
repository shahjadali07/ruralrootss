const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

process.env.JWT_SECRET =
  process.env.JWT_SECRET || "ruralroots_farmer_gate_secret_1234567890";
process.env.NODE_ENV = "test";

const app = require("../app");
const { User } = require("../models/User");
const { FarmerProfile } = require("../models/FarmerProfile");
const { Farm } = require("../models/Farm");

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

const VALID_FARM_PAYLOAD = {
  farmName: "Green Heritage Homestead",
  businessCategory: "Agricultural Farm",
  landArea: 5,
  landAreaUnit: "Acre",
  state: "Karnataka",
  district: "Kodagu",
  village: "Madikeri",
  address: "Plot 12, Coffee Estate Road",
  soilType: "Loamy Soil",
  farmingType: "Organic",
  irrigationType: "Drip Irrigation",
  waterSources: ["Borewell", "Rainwater"],
  cultivatedCrops: ["Coffee", "Cardamom"],
};

const VALID_PROFILE_PAYLOAD = {
  fullName: "Raghavendra Gowda",
  email: "farmer.gate@ruralroots.in",
  state: "Karnataka",
  district: "Kodagu",
  village: "Madikeri",
  address: "Estate House 4, Madikeri",
  pincode: "571201",
};

describe("Mandatory Farmer/Host Profile Verification Gate", () => {
  let adminCookie;
  let farmerUser;
  let farmerCookie;
  let touristCookie;

  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());

    const admin = await createLoggedInUser({
      name: "Admin User",
      email: "admin.gate@ruralroots.in",
      phone: "+919000000001",
      password: "Password123!",
      role: "admin",
    });
    adminCookie = admin.cookie;

    const farmer = await createLoggedInUser({
      name: "Farmer Gate",
      email: "farmer.gate@ruralroots.in",
      phone: "+919000000002",
      password: "Password123!",
      role: "farmer",
    });
    farmerUser = farmer.user;
    farmerCookie = farmer.cookie;

    const tourist = await createLoggedInUser({
      name: "Tourist Gate",
      email: "tourist.gate@ruralroots.in",
      phone: "+919000000003",
      password: "Password123!",
      role: "tourist",
    });
    touristCookie = tourist.cookie;
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  });

  it("1. Tourist cannot access farmer-only farm creation API (HTTP 403)", async () => {
    const res = await request(app)
      .post("/api/farms")
      .set("Cookie", touristCookie)
      .send(VALID_FARM_PAYLOAD);

    assert.equal(res.status, 403);
  });

  it("2. Newly registered farmer without profile cannot create a farm (HTTP 403)", async () => {
    const res = await request(app)
      .post("/api/farms")
      .set("Cookie", farmerCookie)
      .send(VALID_FARM_PAYLOAD);

    assert.equal(res.status, 403);
  });

  it("3. Completed farmer profile defaults to Pending and blocks farm creation (HTTP 403)", async () => {
    const profRes = await request(app)
      .post("/api/farmers/profile")
      .set("Cookie", farmerCookie)
      .send(VALID_PROFILE_PAYLOAD);

    assert.equal(profRes.status, 201);
    assert.equal(profRes.body.profile.profileCompleted, true);
    assert.equal(profRes.body.profile.verificationStatus, "Pending");

    const farmRes = await request(app)
      .post("/api/farms")
      .set("Cookie", farmerCookie)
      .send(VALID_FARM_PAYLOAD);

    assert.equal(farmRes.status, 403);
    assert.match(farmRes.body.message, /awaiting admin verification/i);
  });

  it("4. Admin rejects profile with reason; farmer sees rejection and cannot create farm (HTTP 403)", async () => {
    const profile = await FarmerProfile.findOne({ userId: farmerUser._id });
    assert.ok(profile);

    const rejectRes = await request(app)
      .patch(`/api/admin/farmers/${profile._id}/reject`)
      .set("Cookie", adminCookie)
      .send({ rejectionReason: "Address proof details are incomplete." });

    assert.equal(rejectRes.status, 200);
    assert.equal(rejectRes.body.farmer.verificationStatus, "Rejected");

    const getProf = await request(app)
      .get("/api/farmers/profile")
      .set("Cookie", farmerCookie);

    assert.equal(getProf.status, 200);
    assert.equal(getProf.body.profile.verificationStatus, "Rejected");
    assert.equal(
      getProf.body.profile.rejectionReason,
      "Address proof details are incomplete."
    );

    const farmRes = await request(app)
      .post("/api/farms")
      .set("Cookie", farmerCookie)
      .send(VALID_FARM_PAYLOAD);

    assert.equal(farmRes.status, 403);
  });

  it("5. Resubmitting a rejected profile returns status to Pending and still blocks farm creation", async () => {
    const updateRes = await request(app)
      .put("/api/farmers/profile")
      .set("Cookie", farmerCookie)
      .send({
        ...VALID_PROFILE_PAYLOAD,
        address: "Estate House 4, Near River Bridge, Madikeri",
      });

    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.profile.verificationStatus, "Pending");
    assert.equal(updateRes.body.profile.rejectionReason, "");

    const farmRes = await request(app)
      .post("/api/farms")
      .set("Cookie", farmerCookie)
      .send(VALID_FARM_PAYLOAD);

    assert.equal(farmRes.status, 403);
  });

  it("6. Admin approves profile; verified farmer can create farm and access existing farms", async () => {
    const profile = await FarmerProfile.findOne({ userId: farmerUser._id });
    const verifyRes = await request(app)
      .patch(`/api/admin/farmers/${profile._id}/verify`)
      .set("Cookie", adminCookie);

    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.farmer.verificationStatus, "Verified");

    const farmRes = await request(app)
      .post("/api/farms")
      .set("Cookie", farmerCookie)
      .send(VALID_FARM_PAYLOAD);

    assert.equal(farmRes.status, 201);
    assert.equal(farmRes.body.farm.farmName, VALID_FARM_PAYLOAD.farmName);

    const myFarmsRes = await request(app)
      .get("/api/farms/my-farms")
      .set("Cookie", farmerCookie);

    assert.equal(myFarmsRes.status, 200);
    assert.equal(myFarmsRes.body.farms.length, 1);

    const count = await Farm.countDocuments({ farmerId: profile._id });
    assert.equal(count, 1);
  });
});
