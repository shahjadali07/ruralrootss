const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");
const { connectDB, disconnectDB } = require("../config/db");
const app = require("../app");
const { User } = require("../models/User");
const { signAuthToken } = require("../utils/jwt");
const env = require("../config/env");

let mongod;
let providerAgent;
let otherProviderAgent;
let touristAgent;
let adminAgent;
let providerId;
let serviceId;
let bookingId;

const VALID_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64"
);

async function createVerifiedAgent(data) {
  const user = await User.create({
    ...data,
    isVerified: true,
    accountStatus: "active",
  });
  const token = signAuthToken(user);
  const agent = request.agent(app);
  agent.set("Cookie", `${env.cookieName}=${token}`);
  return { user, agent };
}

describe("Service Provider Management Module — E2E", () => {
  before(async () => {
    process.env.NODE_ENV = "test";
    mongod = await MongoMemoryServer.create();
    await connectDB(mongod.getUri());

    const other = await createVerifiedAgent({
      name: "Other Provider",
      email: "otherprovider@test.in",
      phone: "9876500001",
      password: "Password@123",
      role: "service_provider",
    });
    otherProviderAgent = other.agent;

    const tourist = await createVerifiedAgent({
      name: "Service Tourist",
      email: "servicetourist@test.in",
      phone: "9876500002",
      password: "Password@123",
      role: "tourist",
    });
    touristAgent = tourist.agent;

    const admin = await createVerifiedAgent({
      name: "Admin Shajju",
      email: "serviceadmin@test.in",
      phone: "9876500003",
      password: "Password@123",
      role: "admin",
    });
    adminAgent = admin.agent;
  });

  after(async () => {
    await disconnectDB();
    if (mongod) await mongod.stop();
  });

  it("registers a Service Provider, verifies email OTP, and restricts unverified publishing", async () => {
    const regRes = await request(app)
      .post("/api/service-providers/register")
      .field("fullName", "Ramesh Verma")
      .field("email", "ramesh.sp@test.in")
      .field("phoneNumber", "9876543210")
      .field("password", "Password@123")
      .field("businessName", "Kashi Jeep & Guide")
      .field("businessType", "Registered Business")
      .field("serviceDescription", "Guided village tours and 4x4 transport")
      .field("operatingLocation", "Varanasi, Uttar Pradesh")
      .field("completeAddress", "Plot 10, Dashashwamedh")
      .attach("profileImage", VALID_PNG, "avatar.png");

    assert.equal(regRes.status, 201, JSON.stringify(regRes.body));
    assert.equal(regRes.body.user.role, "service_provider");
    assert.equal(regRes.body.provider.verificationStatus, "Pending");
    assert.ok(regRes.body.devOtp);
    providerId = regRes.body.provider._id;

    // Verify OTP
    const verifyRes = await request(app).post("/api/auth/verify-email").send({
      email: "ramesh.sp@test.in",
      otp: regRes.body.devOtp,
    });
    assert.equal(verifyRes.status, 200);
    const cookie = verifyRes.headers["set-cookie"][0].split(";")[0];
    providerAgent = request.agent(app);
    providerAgent.set("Cookie", cookie);

    // Unverified provider cannot submit for approval (403)
    const blockedSubmit = await providerAgent
      .post("/api/services")
      .field("serviceName", "Varanasi 4x4 Village Tour")
      .field("category", "Transportation")
      .field("description", "Scenic ride to organic farms")
      .field("price", "1200")
      .field("operatingLocation", "Varanasi")
      .field("maxCapacity", "6")
      .field("status", "Pending");
    assert.equal(blockedSubmit.status, 403);

    // Can save Draft while pending verification
    const draftRes = await providerAgent
      .post("/api/services")
      .field("serviceName", "Varanasi 4x4 Village Tour")
      .field("category", "Transportation")
      .field("description", "Scenic ride to organic farms")
      .field("price", "1200")
      .field("pricingUnit", "per trip")
      .field("operatingLocation", "Varanasi")
      .field("maxCapacity", "6")
      .field("status", "Draft")
      .field(
        "categoryDetails",
        JSON.stringify({ vehicleType: "4x4 Jeep", passengerCapacity: "6" })
      )
      .attach("images", VALID_PNG, "jeep.png");
    assert.equal(draftRes.status, 201);
    assert.equal(draftRes.body.service.status, "Draft");
    serviceId = draftRes.body.service._id;
  });

  it("verifies provider and approves service via Admin before public visibility", async () => {
    // Public search must not show draft/unapproved service
    const publicBefore = await request(app).get("/api/services");
    assert.equal(publicBefore.status, 200);
    assert.equal(publicBefore.body.services.length, 0);

    // Non-admin blocked from verifying
    const badVerify = await touristAgent.patch(
      `/api/admin/service-providers/${providerId}/verify`
    );
    assert.equal(badVerify.status, 403);

    // Admin verifies provider
    const verifySp = await adminAgent.patch(
      `/api/admin/service-providers/${providerId}/verify`
    );
    assert.equal(verifySp.status, 200);
    assert.equal(verifySp.body.provider.verificationStatus, "Verified");

    // Provider submits service for approval
    const submitRes = await providerAgent.patch(`/api/services/${serviceId}/submit`);
    assert.equal(submitRes.status, 200);
    assert.equal(submitRes.body.service.status, "Pending");

    // Admin approves service
    const approveRes = await adminAgent.patch(
      `/api/admin/services/${serviceId}/approve`
    );
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.service.status, "Approved");

    // Now visible publicly
    const publicAfter = await request(app).get("/api/services?category=Transportation");
    assert.equal(publicAfter.status, 200);
    assert.equal(publicAfter.body.services.length, 1);

    // Cross-provider edit blocked
    const crossEdit = await otherProviderAgent
      .put(`/api/services/${serviceId}`)
      .send({ serviceName: "Hijacked" });
    assert.equal(crossEdit.status, 403);
  });

  it("handles availability, service booking, capacity checks, completion, reviews, complaints, and earnings", async () => {
    // Configure availability
    const availRes = await providerAgent
      .put(`/api/service-availability/${serviceId}`)
      .send({
        maxDailyCapacity: 6,
        maxBookingsPerSlot: 6,
        timeSlots: ["09:00 AM", "03:00 PM"],
        unavailableDates: ["2027-01-15"],
      });
    assert.equal(availRes.status, 200);

    // Blocked date rejected
    const blockedBook = await touristAgent.post("/api/service-bookings").send({
      serviceId,
      bookingDate: "2027-01-15",
      timeSlot: "09:00 AM",
      guestsOrQuantity: 2,
    });
    assert.equal(blockedBook.status, 400);

    // Valid booking
    const bookRes = await touristAgent.post("/api/service-bookings").send({
      serviceId,
      bookingDate: "2027-01-20",
      timeSlot: "09:00 AM",
      guestsOrQuantity: 3,
    });
    assert.equal(bookRes.status, 201);
    assert.equal(bookRes.body.booking.totalAmount, 3600);
    bookingId = bookRes.body.booking._id;

    // Duplicate booking prevented
    const dupBook = await touristAgent.post("/api/service-bookings").send({
      serviceId,
      bookingDate: "2027-01-20",
      timeSlot: "09:00 AM",
      guestsOrQuantity: 1,
    });
    assert.equal(dupBook.status, 400);

    // Provider confirms and completes booking
    const confirmRes = await providerAgent
      .patch(`/api/service-bookings/${bookingId}/status`)
      .send({ status: "Confirmed" });
    assert.equal(confirmRes.status, 200);

    const completeRes = await providerAgent
      .patch(`/api/service-bookings/${bookingId}/status`)
      .send({ status: "Completed" });
    assert.equal(completeRes.status, 200);

    // Tourist simulates demo payment & submits review
    const payRes = await touristAgent.post(
      `/api/service-bookings/${bookingId}/simulate-payment`
    );
    assert.equal(payRes.status, 200);
    assert.equal(payRes.body.booking.paymentStatus, "PAID");

    const revRes = await touristAgent.post("/api/service-reviews").send({
      bookingId,
      rating: 5,
      comment: "Wonderful village jeep tour!",
    });
    assert.equal(revRes.status, 201);

    // Duplicate review rejected
    const dupRev = await touristAgent.post("/api/service-reviews").send({
      bookingId,
      rating: 4,
      comment: "Again",
    });
    assert.equal(dupRev.status, 400);

    // Complaint workflow
    const cmpRes = await touristAgent.post("/api/service-complaints").send({
      providerId,
      serviceId,
      bookingId,
      subject: "Pickup delay",
      description: "Driver arrived 15 minutes late.",
    });
    assert.equal(cmpRes.status, 201);
    const complaintId = cmpRes.body.complaint._id;

    const respRes = await providerAgent
      .patch(`/api/service-complaints/${complaintId}/respond`)
      .send({ response: "Apologies for the traffic delay." });
    assert.equal(respRes.status, 200);

    const resolveRes = await adminAgent
      .patch(`/api/service-complaints/${complaintId}/resolve`)
      .send({ status: "Resolved", adminNote: "Provider apologized and resolved." });
    assert.equal(resolveRes.status, 200);
    assert.equal(resolveRes.body.complaint.status, "Resolved");

    // Provider dashboard & earnings reflect real data
    const dashRes = await providerAgent.get("/api/service-providers/dashboard");
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.body.stats.completedBookings, 1);
    assert.equal(dashRes.body.stats.totalEarnings, 3600);
  });

  it("supports Car Driver / Taxi Service with private docs, filters, fare calculation, and overlap prevention", async () => {
    const carRes = await providerAgent
      .post("/api/services")
      .field("serviceName", "Innova Crysta Farm Taxi")
      .field("category", "Transportation")
      .field("description", "Comfortable AC SUV for farm transfers")
      .field("price", "1500")
      .field("pricingUnit", "per trip")
      .field("operatingLocation", "Varanasi")
      .field("maxCapacity", "6")
      .field("status", "Pending")
      .field("drivingLicenceNumber", "UP65-SECRET-DL-999")
      .field(
        "categoryDetails",
        JSON.stringify({
          serviceType: "Taxi Service",
          driverName: "Ramesh Yadav",
          vehicleType: "SUV",
          vehicleModel: "Toyota Innova Crysta",
          acType: "AC",
          pricingModels: { perKm: 18, driverAllowance: 200 },
        })
      )
      .attach("images", VALID_PNG, "innova.png")
      .attach("drivingLicenceDoc", VALID_PNG, "dl.png")
      .attach("vehicleRcDoc", VALID_PNG, "rc.png");

    assert.equal(carRes.status, 201, JSON.stringify(carRes.body));
    const carId = carRes.body.service._id;

    // Admin sees privateVerification
    const adminList = await adminAgent.get("/api/admin/services?status=Pending");
    assert.equal(adminList.status, 200);
    const pendingCar = adminList.body.services.find((s) => s._id === carId);
    assert.equal(
      pendingCar.privateVerification.drivingLicenceNumber,
      "UP65-SECRET-DL-999"
    );
    assert.equal(pendingCar.privateVerification.documents.length, 2);

    // Approve service
    const appRes = await adminAgent.patch(`/api/admin/services/${carId}/approve`);
    assert.equal(appRes.status, 200);

    // Public search filters by vehicleType & acType and hides privateVerification
    const pubList = await request(app).get(
      "/api/services?category=Transportation&vehicleType=SUV&acType=AC&minCapacity=4"
    );
    assert.equal(pubList.status, 200);
    assert.equal(pubList.body.services.length, 1);
    assert.equal(pubList.body.services[0].privateVerification, undefined);

    const pubDetail = await request(app).get(`/api/services/${carId}`);
    assert.equal(pubDetail.status, 200);
    assert.equal(pubDetail.body.service.privateVerification, undefined);

    // Tourist books with tripDetails -> fare = 30 * 18 + 200 = 740
    const tripRes = await touristAgent.post("/api/service-bookings").send({
      serviceId: carId,
      bookingDate: "2027-02-10",
      timeSlot: "09:00 AM",
      guestsOrQuantity: 4,
      tripDetails: {
        pickupLocation: "Varanasi Junction",
        dropLocation: "Bhadohi Farm",
        pickupTime: "09:00 AM",
        tripType: "One-Way",
        estimatedDistanceKm: 30,
      },
    });
    assert.equal(tripRes.status, 201);
    assert.equal(tripRes.body.booking.totalAmount, 740);

    // Provider confirms trip
    const confRes = await providerAgent
      .patch(`/api/service-bookings/${tripRes.body.booking._id}/status`)
      .send({ status: "Confirmed" });
    assert.equal(confRes.status, 200);

    // Overlapping confirmed trip blocked
    const overlapRes = await touristAgent.post("/api/service-bookings").send({
      serviceId: carId,
      bookingDate: "2027-02-10",
      timeSlot: "09:00 AM",
      guestsOrQuantity: 2,
      tripDetails: {
        pickupLocation: "Airport",
        dropLocation: "Farm",
        pickupTime: "09:00 AM",
        tripType: "One-Way",
        estimatedDistanceKm: 20,
      },
    });
    assert.equal(overlapRes.status, 400);
  });

  it("manages Service Provider profile, completion %, documents, preferences, and password", async () => {
    // Get profile & completion
    const getRes = await providerAgent.get("/api/service-providers/profile");
    assert.equal(getRes.status, 200);
    assert.equal(getRes.body.profileCompletion.percentage, 70); // personal 20 + business 20 + address 20 + pic 10

    // Update personal info
    const persRes = await providerAgent
      .put("/api/service-providers/profile/personal")
      .send({
        fullName: "Ramesh K. Verma",
        shortBio: "Experienced rural tour operator",
        preferredLanguage: "Hindi",
      });
    assert.equal(persRes.status, 200);
    assert.equal(persRes.body.provider.fullName, "Ramesh K. Verma");

    // Update business & address info
    const bizRes = await providerAgent
      .put("/api/service-providers/profile/business")
      .send({
        businessWebsite: "https://kashijeeps.in",
        yearOfEstablishment: "2019",
      });
    assert.equal(bizRes.status, 200);

    const addrRes = await providerAgent
      .put("/api/service-providers/profile/address")
      .send({
        state: "Uttar Pradesh",
        district: "Varanasi",
        pincode: "221001",
      });
    assert.equal(addrRes.status, 200);

    // Upload, replace, and delete verification document
    const upDocRes = await providerAgent
      .post("/api/service-providers/profile/documents")
      .field("docLabel", "Identity Proof")
      .attach("supportingDocuments", VALID_PNG, "id.png");
    assert.equal(upDocRes.status, 200);
    assert.equal(upDocRes.body.profileCompletion.percentage, 100);
    const docSubId = upDocRes.body.provider.supportingDocuments[0]._id;

    const repRes = await providerAgent
      .put(`/api/service-providers/profile/documents/${docSubId}`)
      .field("docLabel", "Identity Proof Updated")
      .attach("document", VALID_PNG, "id2.png");
    assert.equal(repRes.status, 200);
    assert.equal(
      repRes.body.provider.supportingDocuments[0].docLabel,
      "Identity Proof Updated"
    );

    const verRes = await providerAgent.get("/api/service-providers/verification");
    assert.equal(verRes.status, 200);
    assert.ok(verRes.body.verification.verificationStatus);

    const delDocRes = await providerAgent.delete(
      `/api/service-providers/profile/documents/${docSubId}`
    );
    assert.equal(delDocRes.status, 200);
    assert.equal(delDocRes.body.profileCompletion.percentage, 70);

    // Notification preferences & deactivation request
    const prefRes = await providerAgent
      .put("/api/service-providers/account/preferences")
      .send({ emailAlerts: true, bookingAlerts: false, smsAlerts: true });
    assert.equal(prefRes.status, 200);

    const deactRes = await providerAgent
      .post("/api/service-providers/account/deactivate-request")
      .send({ type: "deactivate", reason: "Seasonal break" });
    assert.equal(deactRes.status, 200);

    // Tourist blocked from provider profile endpoints
    const badAccess = await touristAgent.get("/api/service-providers/profile");
    assert.equal(badAccess.status, 403);
  });
});
