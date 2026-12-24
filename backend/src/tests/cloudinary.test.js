const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");
const { connectDB, disconnectDB } = require("../config/db");
const app = require("../app");
const { User } = require("../models/User");
const { FarmerProfile } = require("../models/FarmerProfile");
const { PrivateDocument } = require("../models/PrivateDocument");
const { signAuthToken } = require("../utils/jwt");
const env = require("../config/env");

let mongod;
let farmerAgent;
let otherFarmerAgent;
let touristAgent;
let adminAgent;
let farmerProfileId;

const VALID_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64"
);
const VALID_PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF", "utf8");

async function createVerifiedCookie(userData) {
  const user = await User.create({
    ...userData,
    isVerified: true,
    accountStatus: "active",
  });
  const token = signAuthToken(user);
  return { user, cookie: `${env.cookieName}=${token}` };
}

describe("Cloudinary Storage & Private Document Access API", () => {
  before(async () => {
    process.env.NODE_ENV = "test";
    mongod = await MongoMemoryServer.create();
    await connectDB(mongod.getUri());

    const farmer = await createVerifiedCookie({
      name: "Cloud Farmer",
      email: "cloudfarmer@test.in",
      phone: "9876543210",
      password: "Password@123",
      role: "farmer",
    });
    const otherFarmer = await createVerifiedCookie({
      name: "Other Farmer",
      email: "otherfarmer@test.in",
      phone: "9876543211",
      password: "Password@123",
      role: "farmer",
    });
    const tourist = await createVerifiedCookie({
      name: "Cloud Tourist",
      email: "cloudtourist@test.in",
      phone: "9876543212",
      password: "Password@123",
      role: "tourist",
    });
    const admin = await createVerifiedCookie({
      name: "Cloud Admin",
      email: "cloudadmin@test.in",
      phone: "9876543213",
      password: "Password@123",
      role: "admin",
    });

    farmerAgent = request.agent(app);
    farmerAgent.set("Cookie", farmer.cookie);
    otherFarmerAgent = request.agent(app);
    otherFarmerAgent.set("Cookie", otherFarmer.cookie);
    touristAgent = request.agent(app);
    touristAgent.set("Cookie", tourist.cookie);
    adminAgent = request.agent(app);
    adminAgent.set("Cookie", admin.cookie);
  });

  after(async () => {
    await disconnectDB();
    if (mongod) await mongod.stop();
  });

  it("uploads public profile and farm images to Cloudinary URLs and supports replacement/deletion", async () => {
    const profileRes = await farmerAgent
      .post("/api/farmers/profile")
      .field("fullName", "Cloud Farmer")
      .field("state", "Uttar Pradesh")
      .field("district", "Varanasi")
      .field("village", "Kashi")
      .field("address", "12 River Lane")
      .field("pincode", "221001")
      .attach("profileImage", VALID_PNG, "avatar.png");

    assert.equal(profileRes.status, 201);
    assert.match(
      profileRes.body.profile.profileImage,
      /^https:\/\/res\.cloudinary\.com\/.*\/ruralroots\/profile-images\//
    );
    farmerProfileId = profileRes.body.profile._id;

    // Upload multiple farm images
    const farmRes = await farmerAgent
      .post("/api/farms")
      .field("farmName", "Cloudinary Organic Farm")
      .field("landArea", "5")
      .field("landAreaUnit", "Acre")
      .field("state", "Uttar Pradesh")
      .field("district", "Varanasi")
      .field("village", "Kashi")
      .field("address", "Plot 44")
      .field("soilType", "Alluvial")
      .field("irrigationType", "Drip Irrigation")
      .field("waterSources", "Well")
      .field("cultivatedCrops", "Wheat, Mustard")
      .attach("farmImages", VALID_PNG, "farm1.png")
      .attach("farmImages", VALID_PNG, "farm2.png");

    assert.equal(farmRes.status, 201);
    assert.equal(farmRes.body.farm.farmImages.length, 2);
    assert.match(
      farmRes.body.farm.farmImages[0],
      /^https:\/\/res\.cloudinary\.com\/.*\/ruralroots\/farm-images\//
    );

    // Replace/remove one farm image
    const farmId = farmRes.body.farm._id;
    const retained = [farmRes.body.farm.farmImages[0]];
    const updateRes = await farmerAgent
      .put(`/api/farms/${farmId}`)
      .field("farmName", "Cloudinary Organic Farm Updated")
      .field("retainedImages", JSON.stringify(retained))
      .attach("farmImages", VALID_PNG, "farm3.png");

    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.farm.farmImages.length, 2);

    // Delete farm
    const delRes = await farmerAgent.delete(`/api/farms/${farmId}`);
    assert.equal(delRes.status, 200);
  });

  it("uploads private PDF/image documents, enforces owner/admin authorization, and generates signed URLs", async () => {
    const uploadRes = await farmerAgent
      .post("/api/farmers/documents")
      .field("docType", "Land Deed")
      .attach("documents", VALID_PDF, "deed.pdf");

    assert.equal(uploadRes.status, 200);
    const subdoc = uploadRes.body.profile.identityDocuments[0];
    assert.ok(subdoc.documentId);
    assert.equal(subdoc.deliveryType, "authenticated");
    assert.equal(subdoc.resourceType, "raw");
    assert.match(
      subdoc.publicId,
      /^ruralroots\/private-documents\/identity-documents\//
    );

    const docRecord = await PrivateDocument.findById(subdoc.documentId);
    assert.ok(docRecord);

    // Unauthenticated access denied
    const unauthRes = await request(app).get(`/api/documents/${subdoc.documentId}`);
    assert.equal(unauthRes.status, 401);

    // Tourist denied
    const touristRes = await touristAgent.get(`/api/documents/${subdoc.documentId}`);
    assert.equal(touristRes.status, 403);

    // Other farmer denied
    const otherFarmerRes = await otherFarmerAgent.get(
      `/api/documents/${subdoc.documentId}`
    );
    assert.equal(otherFarmerRes.status, 403);

    // Owner gets short-lived signed URL
    const ownerRes = await farmerAgent.get(`/api/documents/${subdoc.documentId}`);
    assert.equal(ownerRes.status, 200);
    assert.ok(ownerRes.body.signedUrl);
    assert.ok(ownerRes.body.expiresAt > Math.floor(Date.now() / 1000));
    assert.match(ownerRes.body.signedUrl, /\/authenticated\//);

    // Admin gets short-lived signed URL
    const adminRes = await adminAgent.get(`/api/documents/${subdoc.documentId}`);
    assert.equal(adminRes.status, 200);
    assert.ok(adminRes.body.signedUrl);

    // Admin preview endpoint works
    const previewRes = await adminAgent.get(
      `/api/admin/farmers/${farmerProfileId}/documents/${subdoc._id}`
    );
    assert.equal(previewRes.status, 200);

    // Unauthorized user cannot delete
    const badDel = await otherFarmerAgent.delete(
      `/api/documents/${subdoc.documentId}`
    );
    assert.equal(badDel.status, 403);

    // Owner can delete private document
    const delRes = await farmerAgent.delete(
      `/api/documents/${subdoc.documentId}`
    );
    assert.equal(delRes.status, 200);

    const deletedDoc = await PrivateDocument.findById(subdoc.documentId);
    assert.equal(deletedDoc, null);
    const updatedProfile = await FarmerProfile.findById(farmerProfileId);
    assert.equal(updatedProfile.identityDocuments.length, 0);
  });

  it("rejects spoofed file signatures (magic bytes validation)", async () => {
    const fakePng = Buffer.from("not-really-a-png-file", "utf8");
    const res = await farmerAgent
      .post("/api/farmers/documents")
      .field("docType", "Fake Doc")
      .attach("documents", fakePng, "spoofed.png");

    assert.equal(res.status, 400);
  });
});
