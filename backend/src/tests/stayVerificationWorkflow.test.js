const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

process.env.JWT_SECRET =
  process.env.JWT_SECRET || "ruralroots_stay_verify_secret_1234567890";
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

describe("Farm Stay Verification & Approval Workflow", () => {
  let adminCookie;
  let farmerCookie;
  let touristCookie;
  let approvedFarm;
  let stayId;
  let expIds = [];

  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());

    const admin = await createLoggedInUser({
      name: "Admin Stay",
      email: "admin.stay@ruralroots.in",
      phone: "+919100000001",
      password: "Password123!",
      role: "admin",
    });
    adminCookie = admin.cookie;

    const farmer = await createLoggedInUser({
      name: "Farmer Stay",
      email: "farmer.stay@ruralroots.in",
      phone: "+919100000002",
      password: "Password123!",
      role: "farmer",
    });
    farmerCookie = farmer.cookie;

    const tourist = await createLoggedInUser({
      name: "Tourist Stay",
      email: "tourist.stay@ruralroots.in",
      phone: "+919100000003",
      password: "Password123!",
      role: "tourist",
    });
    touristCookie = tourist.cookie;

    const profile = await FarmerProfile.create({
      userId: farmer.user._id,
      fullName: "Farmer Stay",
      mobileNumber: "+919100000002",
      email: "farmer.stay@ruralroots.in",
      state: "Karnataka",
      district: "Kodagu",
      village: "Madikeri",
      address: "Estate 10, Madikeri",
      pincode: "571201",
      profileCompleted: true,
      verificationStatus: "Verified",
    });

    approvedFarm = await Farm.create({
      farmerId: profile._id,
      farmName: "Approved Coffee Estate",
      landArea: 6,
      landAreaUnit: "Acre",
      location: {
        state: "Karnataka",
        district: "Kodagu",
        village: "Madikeri",
        address: "Estate 10, Madikeri",
      },
      soilType: "Loamy Soil",
      irrigationType: "Drip Irrigation",
      waterSources: ["Borewell"],
      cultivatedCrops: ["Coffee"],
      verificationStatus: "Approved",
    });

    const exp1 = await RuralExperience.create({
      farmerId: profile._id,
      userId: farmer.user._id,
      farmId: approvedFarm._id,
      experienceName: "Coffee Estate Walk",
      category: "Agricultural Activities",
      shortDescription: "Morning guided walk through shade-grown Arabica coffee.",
      detailedDescription:
        "Learn about shade-grown Arabica coffee, pepper vines, and organic composting.",
      duration: "2 Hours",
      isFree: false,
      pricePerPerson: 500,
      location: "Madikeri, Kodagu",
      whatVisitorsWillDo: "Tour the estate and taste fresh coffee.",
      isComplete: true,
    });
    const exp2 = await RuralExperience.create({
      farmerId: profile._id,
      userId: farmer.user._id,
      farmId: approvedFarm._id,
      experienceName: "Kodava Hearth Cooking",
      category: "Culinary & Village Cooking",
      shortDescription: "Cook traditional dishes over a woodfire clay hearth.",
      detailedDescription:
        "Prepare authentic Kodava rice rotis and garden curries with farm-grown spices.",
      duration: "2 Hours",
      isFree: false,
      pricePerPerson: 750,
      location: "Madikeri, Kodagu",
      whatVisitorsWillDo: "Harvest herbs and cook over a clay hearth.",
      isComplete: true,
    });
    expIds = [exp1._id.toString(), exp2._id.toString()];
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  });

  it("1. New Farm Stay defaults to Pending and is hidden from public APIs", async () => {
    const createRes = await request(app)
      .post("/api/stays")
      .set("Cookie", farmerCookie)
      .send({
        farmId: approvedFarm._id.toString(),
        stayName: "Cardamom Mist Cottage",
        stayType: "Cottage",
        description: "Cozy timber cottage overlooking organic coffee hills.",
        totalRooms: 2,
        maxGuests: 4,
        pricePerNight: 3200,
        amenities: ["Wi-Fi", "Organic Meals"],
        experiences: expIds,
      });

    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.stay.verificationStatus, "Pending");
    stayId = createRes.body.stay._id;

    // Visible in farmer dashboard
    const myRes = await request(app)
      .get("/api/stays/my-stays")
      .set("Cookie", farmerCookie);
    assert.equal(myRes.status, 200);
    assert.equal(myRes.body.stays.length, 1);
    assert.equal(myRes.body.stays[0].verificationStatus, "Pending");

    // Hidden from public farm stays list
    const pubList = await request(app).get(
      `/api/farms/${approvedFarm._id}/stays`
    );
    assert.equal(pubList.status, 200);
    assert.equal(pubList.body.stays.length, 0);

    // Direct detail URL restricted for tourist
    const directRes = await request(app)
      .get(`/api/stays/${stayId}`)
      .set("Cookie", touristCookie);
    assert.equal(directRes.status, 403);
  });

  it("2. Admin rejects Farm Stay with reason; farmer edits & resubmits to Pending", async () => {
    const rejectRes = await request(app)
      .patch(`/api/admin/stays/${stayId}/reject`)
      .set("Cookie", adminCookie)
      .send({ rejectionReason: "Please clarify room amenities and photos." });

    assert.equal(rejectRes.status, 200);
    assert.equal(rejectRes.body.stay.verificationStatus, "Rejected");

    // Still hidden from public
    const pubList = await request(app).get(
      `/api/farms/${approvedFarm._id}/stays`
    );
    assert.equal(pubList.body.stays.length, 0);

    // Farmer edits and resubmits -> returns to Pending
    const editRes = await request(app)
      .put(`/api/stays/${stayId}`)
      .set("Cookie", farmerCookie)
      .send({
        description:
          "Updated cozy timber cottage with private veranda and organic meals.",
      });

    assert.equal(editRes.status, 200);
    assert.equal(editRes.body.stay.verificationStatus, "Pending");
    assert.equal(editRes.body.stay.rejectionReason, "");
  });

  it("3. Admin approves Farm Stay; stay becomes publicly visible", async () => {
    const approveRes = await request(app)
      .patch(`/api/admin/stays/${stayId}/approve`)
      .set("Cookie", adminCookie);

    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.stay.verificationStatus, "Approved");

    // Visible on public farm stays endpoint
    const pubList = await request(app).get(
      `/api/farms/${approvedFarm._id}/stays`
    );
    assert.equal(pubList.status, 200);
    assert.equal(pubList.body.stays.length, 1);
    assert.equal(pubList.body.stays[0]._id, stayId);

    // Direct detail URL accessible to tourist
    const directRes = await request(app)
      .get(`/api/stays/${stayId}`)
      .set("Cookie", touristCookie);
    assert.equal(directRes.status, 200);
    assert.equal(directRes.body.stay.stayName, "Cardamom Mist Cottage");

    // Public stays list (/api/stays/public) returns the approved stay
    const publicRes = await request(app).get("/api/stays/public");
    assert.equal(publicRes.status, 200);
    assert.equal(publicRes.body.stays.length, 1);
    assert.equal(publicRes.body.stays[0]._id, stayId);
  });

  it("4. Admin suspends Farm Stay (removed from public) and reactivates it (restored to public)", async () => {
    const suspendRes = await request(app)
      .patch(`/api/admin/stays/${stayId}/suspend`)
      .set("Cookie", adminCookie);

    assert.equal(suspendRes.status, 200);
    assert.equal(suspendRes.body.stay.verificationStatus, "Suspended");

    const publicAfterSuspend = await request(app).get("/api/stays/public");
    assert.equal(publicAfterSuspend.status, 200);
    assert.equal(publicAfterSuspend.body.stays.length, 0);

    const farmStaysAfterSuspend = await request(app).get(
      `/api/farms/${approvedFarm._id}/stays`
    );
    assert.equal(farmStaysAfterSuspend.body.stays.length, 0);

    const directAfterSuspend = await request(app)
      .get(`/api/stays/${stayId}`)
      .set("Cookie", touristCookie);
    assert.equal(directAfterSuspend.status, 403);

    // Reactivate
    const reactivateRes = await request(app)
      .patch(`/api/admin/stays/${stayId}/reactivate`)
      .set("Cookie", adminCookie);

    assert.equal(reactivateRes.status, 200);
    assert.equal(reactivateRes.body.stay.verificationStatus, "Approved");

    const publicAfterReactivate = await request(app).get("/api/stays/public");
    assert.equal(publicAfterReactivate.status, 200);
    assert.equal(publicAfterReactivate.body.stays.length, 1);
    assert.equal(publicAfterReactivate.body.stays[0]._id, stayId);
  });
});
